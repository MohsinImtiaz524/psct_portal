import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { z } from "zod";
import { getDb } from "@/lib/server/db";
import { readAuthConfig } from "@/modules/auth/server/config";
import { getAuthService } from "@/modules/auth/server/runtime";
import { DomainError } from "@/lib/server/errors";

class RateLimitedSignin extends CredentialsSignin { code = "rate_limited"; }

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
    logger: { error() { console.error("Authentication request failed"); }, warn(code) { console.warn("Authentication warning:", code); } },
    callbacks: {
      async jwt({ token, user }) {
        if (user) { token.sub = user.id; token.authVersion = user.authVersion; }
        if (!z.uuid().safeParse(token.sub).success || typeof token.authVersion !== "number") return null;
        const current = await getDb().user.findUnique({ where: { id: token.sub! }, select: { name: true, email: true, role: true, status: true, authVersion: true, emailVerified: true } });
        if (!current || current.status !== "ACTIVE" || !current.emailVerified || current.authVersion !== token.authVersion) return null;
        token.role = current.role; token.name = current.name; token.email = current.email;
        return token;
      },
      session({ session, token }) {
        session.user.id = token.sub!; session.user.role = token.role === "ADMIN" ? "ADMIN" : "STUDENT";
        session.user.authVersion = Number(token.authVersion);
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
