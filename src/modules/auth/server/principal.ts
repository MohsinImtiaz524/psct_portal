import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { DomainError } from "@/lib/server/errors";
import type { Principal } from "../contracts";

export const currentSession = cache(async () => auth());
export const currentPrincipal = cache(async (): Promise<Principal | null> => {
  const session = await currentSession();
  if (!session?.user?.id || !session.user.email) return null;
  return { id: session.user.id, email: session.user.email, name: session.user.name ?? null, role: session.user.role, authVersion: session.user.authVersion, hasGroqKey: session.user.hasGroqKey };
});
export async function requirePrincipal(role?: Principal["role"]) {
  const principal = await currentPrincipal();
  if (!principal) throw new DomainError("UNAUTHENTICATED", "Please sign in again.", 401);
  if (role && principal.role !== role) throw new DomainError("FORBIDDEN", "You do not have access to this area.", 403);
  return principal;
}
export async function pagePrincipal() {
  await connection();
  const principal = await currentPrincipal();
  if (!principal) redirect("/login");
  return principal;
}
