import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import type { Principal } from "@/modules/auth/contracts";
import { DomainError } from "@/lib/server/errors";
import { tableIdentifier } from "@/modules/auth/server/rate-limit";
import { createAcademicSchema, datedActionSchema, listSchema, subjectActionSchema, topicCreateSchema, universityActionSchema, universityCreateSchema, universityListSchema } from "../contracts";

const missing = () => new DomainError("NOT_FOUND", "This record is unavailable.", 404);
const conflict = () => new DomainError("CONFLICT", "This record changed. Refresh and review before trying again.", 409);
const academicSelect = { id: true, code: true, name: true, lifecycle: true, updatedAt: true } as const;
const subjectSelect = { ...academicSelect, description: true, practiceEnabled: true, configRevision: true } as const;
const wire = <T>(value: T): T => JSON.parse(JSON.stringify(value));

export function createTaxonomyService(db: PrismaClient, schema = "public") {
  async function authorize(principal: Principal, tx: Prisma.TransactionClient = db, lock = false) {
    if (principal.role !== "ADMIN") throw new DomainError("FORBIDDEN", "Administrator access is required.", 403);
    if (lock) await tx.$queryRaw`SELECT id FROM ${tableIdentifier(schema, "users")} WHERE id=${principal.id}::uuid FOR UPDATE`;
    const user = await tx.user.findUnique({ where: { id: principal.id }, select: { role: true, status: true, authVersion: true, emailVerified: true } });
    if (!user || user.role !== "ADMIN" || user.status !== "ACTIVE" || !user.emailVerified || user.authVersion !== principal.authVersion)
      throw new DomainError("UNAUTHENTICATED", "Please sign in again.", 401);
  }
  async function write<T>(principal: Principal, work: (tx: Prisma.TransactionClient) => Promise<T>) {
    try { return await db.$transaction(async tx => { await authorize(principal, tx, true); return work(tx); }, { timeout: 20000, maxWait: 10000 }); }
    catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new DomainError("DUPLICATE", "That code already exists. Use a unique code.", 409);
      throw error;
    }
  }
  async function audit(tx: Prisma.TransactionClient, principal: Principal, action: string, entityType: string, entityId: string, before: Prisma.InputJsonValue | null, after: Prisma.InputJsonValue) {
    await tx.auditLog.create({ data: { actorId: principal.id, action, entityType, entityId, outcome: "success", requestId: randomUUID(), metadata: { before, after } } });
  }
  async function subjectLock(tx: Prisma.TransactionClient, id: string) {
    await tx.$queryRaw`SELECT id FROM ${tableIdentifier(schema, "subjects")} WHERE id=${id}::uuid FOR UPDATE`;
    const row = await tx.subject.findUnique({ where: { id }, select: subjectSelect }); if (!row) throw missing(); return row;
  }
  async function subjectCounts(ids: string[]) {
    const [bank, published, topics, mappings] = await Promise.all([
      db.question.groupBy({ by: ["subjectId"], where: { subjectId: { in: ids } }, _count: true }),
      db.question.groupBy({ by: ["subjectId"], where: { subjectId: { in: ids }, status: "PUBLISHED", visibility: "PRACTICE" }, _count: true }),
      db.topic.groupBy({ by: ["subjectId"], where: { subjectId: { in: ids } }, _count: true }),
      db.programmeSubject.groupBy({ by: ["subjectId"], where: { subjectId: { in: ids } }, _count: true }),
    ]);
    const map = (rows: { subjectId: string; _count: number }[]) => new Map(rows.map(row => [row.subjectId, row._count]));
    const b = map(bank), p = map(published), t = map(topics), m = map(mappings);
    return (id: string) => ({ questions: b.get(id) || 0, published: p.get(id) || 0, topics: t.get(id) || 0, programmes: m.get(id) || 0 });
  }
  return {
    async listUniversities(principal: Principal, raw: unknown) {
      await authorize(principal); const input = universityListSchema.parse(raw);
      const where = input.search ? { name: { contains: input.search, mode: "insensitive" as const } } : {};
      const [rows, total] = await db.$transaction([db.university.findMany({ where, orderBy: [{ name: "asc" }, { id: "asc" }], skip: (input.page - 1) * input.limit, take: input.limit, select: { id: true, name: true, updatedAt: true, _count: { select: { profiles: true } } } }), db.university.count({ where })]);
      return wire({ items: rows.map(({ _count, ...row }) => ({ ...row, profileCount: _count.profiles })), total, page: input.page, limit: input.limit });
    },
    async createUniversity(principal: Principal, raw: unknown) {
      const input = universityCreateSchema.parse(raw);
      return write(principal, async tx => { const row = await tx.university.create({ data: input, select: { id: true, name: true, updatedAt: true } }); await audit(tx, principal, "university.create", "universities", row.id, null, wire(row)); return wire(row); });
    },
    async updateUniversity(principal: Principal, id: string, raw: unknown) {
      const input = universityActionSchema.parse(raw);
      return write(principal, async tx => {
        await tx.$queryRaw`SELECT id FROM ${tableIdentifier(schema, "universities")} WHERE id=${id}::uuid FOR UPDATE`;
        const row = await tx.university.findUnique({ where: { id }, select: { id: true, name: true, updatedAt: true, _count: { select: { profiles: true } } } }); if (!row) throw missing();
        if (row.updatedAt.toISOString() !== input.expectedUpdatedAt) throw conflict();
        if (input.action === "delete" && row._count.profiles) throw new DomainError("UNIVERSITY_IN_USE", "This university is selected by student profiles. Reassign those students before deleting it.", 409);
        if (input.action === "delete") { await tx.university.delete({ where: { id } }); await audit(tx, principal, "university.delete", "universities", id, wire({ id, name: row.name, updatedAt: row.updatedAt }), { deleted: true }); return { id, deleted: true }; }
        const next = await tx.university.update({ where: { id }, data: { name: input.name }, select: { id: true, name: true, updatedAt: true } }); await audit(tx, principal, "university.edit", "universities", id, wire({ id, name: row.name, updatedAt: row.updatedAt }), wire(next)); return wire(next);
      });
    },
    async list(principal: Principal, entity: "programmes" | "subjects", raw: unknown) {
      await authorize(principal); const input = listSchema.parse(raw);
      const where = { ...(input.lifecycle !== "ALL" ? { lifecycle: input.lifecycle } : {}), ...(input.search ? { OR: [{ name: { contains: input.search, mode: "insensitive" as const } }, { code: { contains: input.search, mode: "insensitive" as const } }] } : {}) };
      const options = { where, orderBy: [{ name: "asc" as const }, { id: "asc" as const }], skip: (input.page - 1) * input.limit, take: input.limit };
      if (entity === "programmes") {
        const [items, total] = await db.$transaction([db.programme.findMany({ ...options, select: academicSelect }), db.programme.count({ where })]);
        return wire({ items, total, page: input.page, limit: input.limit });
      }
      const [rows, total] = await db.$transaction([db.subject.findMany({ ...options, select: subjectSelect }), db.subject.count({ where })]);
      const counts = await subjectCounts(rows.map(r => r.id));
      return wire({ items: rows.map(row => ({ ...row, counts: counts(row.id) })), total, page: input.page, limit: input.limit });
    },
    async create(principal: Principal, entity: "programmes" | "subjects", raw: unknown) {
      const input = createAcademicSchema.parse(raw);
      return write(principal, async tx => {
        const row = entity === "programmes" ? await tx.programme.create({ data: input, select: academicSelect }) : await tx.subject.create({ data: input, select: subjectSelect });
        await audit(tx, principal, "taxonomy.create", entity, row.id, null, wire(row)); return wire(row);
      });
    },
    async updateProgramme(principal: Principal, id: string, raw: unknown) {
      const input = datedActionSchema.parse(raw);
      return write(principal, async tx => {
        await tx.$queryRaw`SELECT id FROM ${tableIdentifier(schema, "programmes")} WHERE id=${id}::uuid FOR UPDATE`;
        const row = await tx.programme.findUnique({ where: { id }, select: academicSelect }); if (!row) throw missing();
        if (row.updatedAt.toISOString() !== input.expectedUpdatedAt) throw conflict();
        const next = await tx.programme.update({ where: { id }, data: input.action === "edit" ? { name: input.name } : { lifecycle: input.action === "archive" ? "ARCHIVED" : "ACTIVE" }, select: academicSelect });
        await audit(tx, principal, "taxonomy." + input.action, "programmes", id, wire(row), wire(next)); return wire(next);
      });
    },
    async subject(principal: Principal, id: string) {
      await authorize(principal);
      const row = await db.subject.findUnique({ where: { id }, select: subjectSelect }); if (!row) throw missing();
      const [counts, mappings] = await Promise.all([subjectCounts([id]), db.programmeSubject.findMany({ where: { subjectId: id }, orderBy: [{ displayOrder: "asc" }, { programmeId: "asc" }], take: 100, select: { programmeId: true, kind: true, displayOrder: true, programme: { select: { code: true, name: true, lifecycle: true } } } })]);
      return wire({ ...row, counts: counts(id), mappings: mappings.map(({ programme, ...rest }) => ({ ...rest, ...programme })) });
    },
    async updateSubject(principal: Principal, id: string, raw: unknown) {
      const input = subjectActionSchema.parse(raw);
      return write(principal, async tx => {
        // Mapping edits lock programme before subject; assessment/import paths use the subject lock too.
        if (input.action === "map" || input.action === "unmap") {
          await tx.$queryRaw`SELECT id FROM ${tableIdentifier(schema, "programmes")} WHERE id=${input.programmeId}::uuid FOR SHARE`;
          const programme = await tx.programme.findUnique({ where: { id: input.programmeId }, select: { lifecycle: true } });
          if (!programme || (input.action === "map" && programme.lifecycle !== "ACTIVE")) throw new DomainError("UNAVAILABLE", "Choose an active programme.", 422);
        }
        const row = await subjectLock(tx, id); if (row.configRevision !== input.expectedRevision) throw conflict();
        if (row.lifecycle === "ARCHIVED" && !["restore", "archive"].includes(input.action)) throw new DomainError("ARCHIVED", "Restore this subject before changing it.", 409);
        if (input.action === "map") await tx.programmeSubject.upsert({ where: { programmeId_subjectId: { programmeId: input.programmeId, subjectId: id } }, update: { kind: input.kind, displayOrder: input.displayOrder }, create: { programmeId: input.programmeId, subjectId: id, kind: input.kind, displayOrder: input.displayOrder } });
        if (input.action === "unmap") await tx.programmeSubject.deleteMany({ where: { subjectId: id, programmeId: input.programmeId } });
        const same = (input.action === "archive" && row.lifecycle === "ARCHIVED") || (input.action === "restore" && row.lifecycle === "ACTIVE") || (input.action === "enable" && row.practiceEnabled) || (input.action === "disable" && !row.practiceEnabled);
        if (same) return wire(row);
        const data = input.action === "edit" ? { name: input.name, description: input.description } : input.action === "archive" ? { lifecycle: "ARCHIVED" as const, practiceEnabled: false, archivedAt: new Date() } : input.action === "restore" ? { lifecycle: "ACTIVE" as const, practiceEnabled: false, archivedAt: null } : input.action === "enable" || input.action === "disable" ? { practiceEnabled: input.action === "enable" } : {};
        const next = await tx.subject.update({ where: { id }, data: { ...data, configRevision: { increment: 1 } }, select: subjectSelect });
        await audit(tx, principal, "taxonomy." + input.action, "subjects", id, wire(row), { ...wire(next), ...(input.action === "map" || input.action === "unmap" ? { programmeId: input.programmeId, ...(input.action === "map" ? { kind: input.kind, displayOrder: input.displayOrder } : {}) } : {}) }); return wire(next);
      });
    },
    async topics(principal: Principal, subjectId: string, raw: unknown) {
      await authorize(principal); const input = listSchema.parse(raw);
      if (!await db.subject.findUnique({ where: { id: subjectId }, select: { id: true } })) throw missing();
      const where = { subjectId, ...(input.lifecycle !== "ALL" ? { lifecycle: input.lifecycle } : {}), ...(input.search ? { OR: [{ name: { contains: input.search, mode: "insensitive" as const } }, { code: { contains: input.search, mode: "insensitive" as const } }] } : {}) };
      const [items, total] = await db.$transaction([db.topic.findMany({ where, select: academicSelect, take: input.limit, skip: (input.page - 1) * input.limit, orderBy: [{ name: "asc" }, { id: "asc" }] }), db.topic.count({ where })]);
      return wire({ items, total, page: input.page, limit: input.limit });
    },
    async createTopic(principal: Principal, subjectId: string, raw: unknown) {
      const input = topicCreateSchema.parse(raw);
      return write(principal, async tx => {
        const subject = await subjectLock(tx, subjectId); if (subject.configRevision !== input.expectedRevision) throw conflict();
        if (subject.lifecycle !== "ACTIVE") throw new DomainError("ARCHIVED", "Restore the subject before adding topics.", 409);
        const row = await tx.topic.create({ data: { subjectId, code: input.code, name: input.name }, select: academicSelect });
        await tx.subject.update({ where: { id: subjectId }, data: { configRevision: { increment: 1 } } });
        await audit(tx, principal, "taxonomy.create", "topics", row.id, null, wire(row)); return wire(row);
      });
    },
    async updateTopic(principal: Principal, subjectId: string, id: string, raw: unknown) {
      const input = datedActionSchema.parse(raw);
      return write(principal, async tx => {
        const subject = await subjectLock(tx, subjectId); if (subject.lifecycle !== "ACTIVE") throw new DomainError("ARCHIVED", "Restore the subject before changing topics.", 409);
        const row = await tx.topic.findFirst({ where: { id, subjectId }, select: academicSelect }); if (!row) throw missing();
        if (row.updatedAt.toISOString() !== input.expectedUpdatedAt) throw conflict();
        const next = await tx.topic.update({ where: { id }, data: input.action === "edit" ? { name: input.name } : { lifecycle: input.action === "archive" ? "ARCHIVED" : "ACTIVE" }, select: academicSelect });
        await tx.subject.update({ where: { id: subjectId }, data: { configRevision: { increment: 1 } } });
        await audit(tx, principal, "taxonomy." + input.action, "topics", id, wire(row), wire(next)); return wire(next);
      });
    },
  };
}
