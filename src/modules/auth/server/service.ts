import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { DomainError } from "@/lib/server/errors";
import { adminProfileSchema, changePasswordSchema, emailRequestSchema, loginSchema, resetSchema, signupSchema, statusSchema, studentProfileSchema, verifySchema, type Principal } from "../contracts";
import { hashPassword, verifyPassword } from "./password";
import { consumeLimit, tableIdentifier } from "./rate-limit";
import type { Mailer } from "./mail";

export const requestAcknowledgement = { message: "Request received. If your account is eligible, we’ll send instructions. Check your inbox and Spam folder; if nothing arrives, check the address and try again." };
type Options = { db: PrismaClient; mail: Mailer; secret: string; appUrl: string; registrationEnabled: boolean; schema?: string };
type Tx = Prisma.TransactionClient;
const publicUser = { id: true, name: true, email: true, role: true, status: true, authVersion: true, emailVerified: true } as const;
const invalidLink = () => new DomainError("INVALID_LINK", "This link is invalid, expired, or has already been used. Request a new link.", 400);
const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

export function createAuthService({ db, mail, secret, appUrl, registrationEnabled, schema = "public" }: Options) {
  const users = tableIdentifier(schema, "users");
  async function lockUser(tx: Tx, id: string) {
    await tx.$queryRaw`SELECT id FROM ${users} WHERE id=${id}::uuid FOR UPDATE`;
    return tx.user.findUnique({ where: { id }, select: publicUser });
  }
  function checkActor(user: Awaited<ReturnType<typeof lockUser>>, principal: Principal) {
    if (!user || user.status !== "ACTIVE" || !user.emailVerified || user.authVersion !== principal.authVersion || user.role !== principal.role)
      throw new DomainError("UNAUTHENTICATED", "Please sign in again.", 401);
  }
  async function limit(scope: string, identity: string, maximum = 5, seconds = 3600) {
    return consumeLimit(db, secret, schema, scope, identity, maximum, seconds);
  }
  function requireMail() {
    if (!mail.ready) throw new DomainError("EMAIL_UNAVAILABLE", "Email service is temporarily unavailable. Please try again later.", 503);
  }
  async function registrationOpen() {
    if (!registrationEnabled || !mail.ready) return false;
    const setting = await db.appSetting.findUnique({ where: { key: "registration.enabled" }, select: { value: true } });
    return !setting || setting.value === true;
  }
  async function audit(tx: Tx, actorId: string, action: string, entityId = actorId, outcome = "success") {
    await tx.auditLog.create({ data: { actorId, action, entityType: "user", entityId, outcome, requestId: randomUUID() } });
  }
  async function issueEmail(userId: string, email: string, purpose: "VERIFY_EMAIL" | "RESET_PASSWORD") {
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + (purpose === "VERIFY_EMAIL" ? 24 * 3600 : 30 * 60) * 1000);
    const record = await db.authToken.create({ data: { userId, tokenHash: tokenHash(token), purpose, expiresAt } });
    const path = purpose === "VERIFY_EMAIL" ? "/verify-email" : "/reset-password";
    try {
      // Fragments are not transmitted in HTTP requests/referrers; consumption is an explicit POST.
      await mail.send({ to: email, purpose, url: `${appUrl}${path}#token=${token}` });
    } catch (error) {
      const failure = error instanceof Error ? error as Error & { code?: unknown; responseCode?: unknown } : undefined;
      console.warn("Account email delivery failed", {
        purpose,
        errorName: failure?.name || "UnknownError",
        errorCode: typeof failure?.code === "string" && /^[A-Za-z0-9_-]{1,32}$/.test(failure.code) ? failure.code : undefined,
        responseCode: typeof failure?.responseCode === "number" ? failure.responseCode : undefined,
      });
      await db.$transaction(async tx => {
        await tx.authToken.updateMany({ where: { id: record.id, consumedAt: null }, data: { consumedAt: new Date() } });
        await audit(tx, userId, "auth.email_delivery", userId, "failed");
      });
      // Keep acknowledgment identical for existing/nonexistent addresses; never claim 'sent'.
    }
  }

  return {
    limit,
    async publicInfo() {
      const enabled = await registrationOpen();
      return { registrationEnabled: enabled, emailAvailable: mail.ready };
    },
    async signup(raw: unknown) {
      if (!await registrationOpen()) throw new DomainError("REGISTRATION_DISABLED", "Registration is temporarily unavailable. Please check back later.", 503);
      const data = signupSchema.parse(raw);
      await limit("signup", data.email);
      const passwordHash = await hashPassword(data.password);
      let user;
      try {
        user = await db.$transaction(async tx => {
          const existing = await tx.user.findUnique({ where: { email: data.email }, select: publicUser });
          if (existing) return existing;
          const created = await tx.user.create({ data: { name: data.name, email: data.email, passwordHash, role: "STUDENT" }, select: publicUser });
          await audit(tx, created.id, "auth.signup");
          return created;
        }, { timeout: 15000 });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return requestAcknowledgement;
        throw error;
      }
      if (!user.emailVerified && user.status === "ACTIVE") await issueEmail(user.id, user.email, "VERIFY_EMAIL");
      return requestAcknowledgement;
    },
    async requestEmail(raw: unknown, purpose: "VERIFY_EMAIL" | "RESET_PASSWORD") {
      requireMail();
      const { email } = emailRequestSchema.parse(raw);
      await limit("email:" + purpose, email);
      const user = await db.user.findUnique({ where: { email }, select: { ...publicUser, passwordHash: true } });
      if (user?.status === "ACTIVE" && ((purpose === "VERIFY_EMAIL" && !user.emailVerified) || (purpose === "RESET_PASSWORD" && user.emailVerified && user.passwordHash)))
        await issueEmail(user.id, user.email, purpose);
      return requestAcknowledgement;
    },
    async authenticate(raw: unknown) {
      const parsed = loginSchema.safeParse(raw);
      if (!parsed.success) return null;
      await limit("login", parsed.data.email, 8, 900);
      const user = await db.user.findUnique({ where: { email: parsed.data.email }, select: { ...publicUser, passwordHash: true } });
      const matches = await verifyPassword(parsed.data.password, user?.passwordHash);
      if (!user || !user.passwordHash || !matches || user.status !== "ACTIVE" || !user.emailVerified) return null;
      // Re-read after password work so a simultaneous revoke/change cannot mint a fresh session.
      const current = await db.user.findUnique({ where: { id: user.id }, select: publicUser });
      if (!current || current.status !== "ACTIVE" || current.authVersion !== user.authVersion) return null;
      return current;
    },
    async consumeToken(raw: unknown, purpose: "VERIFY_EMAIL" | "RESET_PASSWORD") {
      const reset = purpose === "RESET_PASSWORD" ? resetSchema.parse(raw) : undefined;
      const input = reset || verifySchema.parse(raw);
      const digest = tokenHash(input.token);
      await limit("consume-token", digest, 8, 900);
      const token = await db.authToken.findUnique({ where: { tokenHash: digest }, select: { id: true, userId: true, purpose: true } });
      if (!token || token.purpose !== purpose) throw invalidLink();
      const newHash = reset ? await hashPassword(reset.password) : undefined;
      await db.$transaction(async tx => {
        const user = await lockUser(tx, token.userId);
        if (user?.status !== "ACTIVE") throw invalidLink();
        const now = new Date();
        const accepted = await tx.authToken.updateMany({ where: { id: token.id, consumedAt: null, expiresAt: { gt: now } }, data: { consumedAt: now } });
        if (accepted.count !== 1) throw invalidLink();
        await tx.user.update({ where: { id: user.id }, data: purpose === "VERIFY_EMAIL" ? { emailVerified: now } : { passwordHash: newHash!, authVersion: { increment: 1 } } });
        await tx.authToken.updateMany({ where: { userId: user.id, purpose, consumedAt: null }, data: { consumedAt: now } });
        if (purpose === "RESET_PASSWORD") await tx.assessmentLease.updateMany({ where: { studentId: user.id, revokedAt: null }, data: { revokedAt: now } });
        await audit(tx, user.id, purpose === "VERIFY_EMAIL" ? "auth.email_verified" : "auth.password_reset");
      }, { timeout: 15000 });
      return { message: purpose === "VERIFY_EMAIL" ? "Email verified. You can now sign in." : "Password updated. Sign in with your new password." };
    },
    async getProfile(principal: Principal) {
      const user = await db.user.findUnique({ where: { id: principal.id }, select: publicUser });
      checkActor(user, principal);
      const profile = await db.studentProfile.findUnique({ where: { userId: principal.id }, select: { universityId: true, university: { select: { name: true } }, programmeId: true, semester: true } });
      const programmes = user!.role === "STUDENT" ? await db.programme.findMany({ where: { OR: [{ lifecycle: "ACTIVE" }, ...(profile ? [{ id: profile.programmeId }] : [])] }, select: { id: true, name: true, code: true }, orderBy: { name: "asc" }, take: 100 }) : [];
      return { id: user!.id, name: user!.name, email: user!.email, role: user!.role, profile: profile && { universityId: profile.universityId, universityName: profile.university.name, programmeId: profile.programmeId, semester: profile.semester }, programmes };
    },
    async updateProfile(principal: Principal, raw: unknown) {
      const academic = principal.role === "STUDENT" ? studentProfileSchema.parse(raw) : null;
      const data = academic || adminProfileSchema.parse(raw);
      await db.$transaction(async tx => {
        checkActor(await lockUser(tx, principal.id), principal);
        if (academic) {
          const current = await tx.studentProfile.findUnique({ where: { userId: principal.id }, select: { programmeId: true, universityId: true } });
          const university = await tx.university.findUnique({ where: { id: academic.universityId }, select: { id: true } });
          if (!university) throw new DomainError("UNIVERSITY_UNAVAILABLE", "Choose a university from the available list.", 422);
          const programme = await tx.programme.findUnique({ where: { id: academic.programmeId }, select: { lifecycle: true } });
          if (!programme || (programme.lifecycle !== "ACTIVE" && current?.programmeId !== academic.programmeId)) throw new DomainError("PROGRAMME_UNAVAILABLE", "Choose an available programme.", 422);
          await tx.studentProfile.upsert({ where: { userId: principal.id }, update: { universityId: academic.universityId, programmeId: academic.programmeId, semester: academic.semester }, create: { userId: principal.id, universityId: academic.universityId, programmeId: academic.programmeId, semester: academic.semester } });
        }
        await tx.user.update({ where: { id: principal.id }, data: { name: data.name } });
        await audit(tx, principal.id, "auth.profile_updated");
      }, { timeout: 15000 });
      return { message: "Profile updated." };
    },
    async changePassword(principal: Principal, raw: unknown) {
      const input = changePasswordSchema.parse(raw);
      await limit("change-password", principal.id, 5, 900);
      const user = await db.user.findUnique({ where: { id: principal.id }, select: { passwordHash: true, authVersion: true } });
      if (!user?.passwordHash || !await verifyPassword(input.currentPassword, user.passwordHash)) throw new DomainError("PASSWORD_INCORRECT", "Your current password is incorrect.", 422);
      const passwordHash = await hashPassword(input.password);
      await db.$transaction(async tx => {
        checkActor(await lockUser(tx, principal.id), principal);
        await tx.user.update({ where: { id: principal.id }, data: { passwordHash, authVersion: { increment: 1 } } });
        await tx.authToken.updateMany({ where: { userId: principal.id, purpose: "RESET_PASSWORD", consumedAt: null }, data: { consumedAt: new Date() } });
        await tx.assessmentLease.updateMany({ where: { studentId: principal.id, revokedAt: null }, data: { revokedAt: new Date() } });
        await audit(tx, principal.id, "auth.password_changed");
      }, { timeout: 15000 });
      return { message: "Password updated. Sign in again on your devices." };
    },
    async setStudentStatus(principal: Principal, studentId: string, raw: unknown) {
      if (principal.role !== "ADMIN") throw new DomainError("FORBIDDEN", "Administrator access is required.", 403);
      const data = statusSchema.parse(raw);
      await db.$transaction(async tx => {
        checkActor(await lockUser(tx, principal.id), principal);
        const target = await lockUser(tx, studentId);
        if (!target || target.role !== "STUDENT") throw new DomainError("NOT_FOUND", "Student not found.", 404);
        if (target.authVersion !== data.expectedAuthVersion) throw new DomainError("CONFLICT", "This account changed. Refresh before trying again.", 409);
        if (target.status === data.status) return;
        await tx.user.update({ where: { id: studentId }, data: { status: data.status, authVersion: { increment: 1 } } });
        await tx.assessmentLease.updateMany({ where: { studentId, revokedAt: null }, data: { revokedAt: new Date() } });
        await audit(tx, principal.id, "auth.student_" + data.status.toLowerCase(), studentId);
      }, { timeout: 15000 });
      return { message: "Student account updated." };
    },
  };
}
