import type { DefaultSession } from "next-auth";
declare module "next-auth" {
  interface Session { user: DefaultSession["user"] & { id: string; role: "STUDENT" | "ADMIN"; authVersion: number; hasGroqKey: boolean }; }
  interface User { role?: "STUDENT" | "ADMIN"; authVersion?: number; }
}
declare module "next-auth/jwt" {
  interface JWT { role?: "STUDENT" | "ADMIN"; authVersion?: number; hasGroqKey?: boolean; }
}
