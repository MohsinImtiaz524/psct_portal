import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { z } from "zod";
import { getDb } from "@/lib/server/db";
import { readAuthConfig } from "@/modules/auth/server/config";
import { getAuthService } from "@/modules/auth/server/runtime";
import { DomainError } from "@/lib/server/errors";

class RateLimitedSignin extends CredentialsSignin { code = "rate_limited"; }

function safeDiagnosticCode(value: unknown) {
  return typeof value === "string" && /^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(value) ? value : undefined;
}

function logAuthenticationFailure(error: Error) {
  const details = error as Error & { type?: unknown; code?: unknown; cause?: unknown };
  const cause = details.cause && typeof details.cause === "object" ? details.cause as { err?: unknown; code?: unknown } : undefined;
  const underlying = cause?.err instanceof Error ? cause.err as Error & { code?: unknown } : undefined;
  const type = safeDiagnosticCode(details.type);
  const causeName = safeDiagnosticCode(underlying?.name);
  const causeCode = safeDiagnosticCode(underlying?.code ?? cause?.code);

  // Bad credentials and unreadable/expired session cookies are expected auth
  // outcomes. Logging them as errors makes Next's development overlay report
  // them as application failures, even though the login screen handles them.
  if (type === "CredentialsSignin") {
    console.warn("Credentials sign-in was rejected.", { code: safeDiagnosticCode(details.code) ?? "credentials" });
    return;
  }

  if (type === "JWTSessionError") {
    const invalidSessionToken = underlying?.message === "Invalid JWT" || ["JWEDecryptionFailed", "JWEInvalid", "JWTExpired", "JWTInvalid"].includes(causeName ?? "");
    console.warn(invalidSessionToken ? "Discarding an unreadable authentication session cookie." : "Discarding an authentication session that could not be validated.", {
      cause: causeName ?? (invalidSessionToken ? "InvalidJWT" : "UnknownSessionError"),
      causeCode,
    });
    return;
  }

  console.error("Authentication request failed", {
    name: safeDiagnosticCode(error.name) ?? "UnknownError",
    type: type ?? "UnknownAuthError",
    code: safeDiagnosticCode(details.code),
    cause: causeName ?? (cause ? "UnknownError" : undefined),
    causeCode,
  });
}

export const { handlers, auth } = NextAuth(() => {
  const config = readAuthConfig();
  return {
    secret: config.secret,
    trustHost: true,
    adapter: PrismaAdapter(getDb()),
    session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
    pages: { signIn: "/login", error: "/login" },
    providers: [Credentials({ credentials: { email: { type: "email" }, password: { type: "password" } },
      async authorize(credentials) {
        try { return await getAuthService().authenticate({ email: credentials.email, password: credentials.password }); }
        catch (error) { if (error instanceof DomainError && error.code === "RATE_LIMITED") throw new RateLimitedSignin(); throw error; }
      },
    })],
    logger: { error: logAuthenticationFailure, warn(code) { console.warn("Authentication warning:", code); } },
    callbacks: {
      async jwt({ token, user, trigger }) {
        if (user) { token.sub = user.id; token.authVersion = user.authVersion; }
        if (!z.uuid().safeParse(token.sub).success || typeof token.authVersion !== "number") return null;
        const current = await getDb().user.findUnique({ where: { id: token.sub! }, select: { name: true, email: true, role: true, status: true, authVersion: true, emailVerified: true } });
        if (!current || current.status !== "ACTIVE" || (current.role === "ADMIN" && !current.emailVerified) || current.authVersion !== token.authVersion) return null;
        token.role = current.role; token.name = current.name; token.email = current.email;
        if (current.role === "STUDENT" && (user || trigger === "update" || typeof token.hasGroqKey !== "boolean")) {
          token.hasGroqKey = Boolean(await getDb().aiProviderKey.findFirst({ where: { ownerId: token.sub!, source: "STUDENT", enabled: true }, select: { id: true } }));
        } else if (current.role !== "STUDENT") token.hasGroqKey = false;
        return token;
      },
      session({ session, token }) {
        session.user.id = token.sub!; session.user.role = token.role === "ADMIN" ? "ADMIN" : "STUDENT";
        session.user.authVersion = Number(token.authVersion);
        session.user.hasGroqKey = token.hasGroqKey === true;
        return session;
      },
      redirect({ url, baseUrl }) {
        try { const next = new URL(url, baseUrl); if (next.origin === new URL(baseUrl).origin && ["/dashboard", "/admin", "/profile", "/settings", "/login"].includes(next.pathname)) return next.toString(); }
        catch { /* Fail closed to the public entry. */ }
        return new URL("/login", baseUrl).toString();
      },
    },
  };
});
