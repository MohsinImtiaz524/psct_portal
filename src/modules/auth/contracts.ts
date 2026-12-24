import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());
const passwordBytes = (value: string) => new TextEncoder().encode(value).length <= 72;
export const passwordSchema = z.string().min(12, "Use at least 12 characters.").max(72)
  .refine(passwordBytes, "Use a password of 72 UTF-8 bytes or fewer.").refine((v) => /\S/.test(v), "Choose a password containing non-space characters.");
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(72).refine(passwordBytes) }).strict();
const name = z.string().trim().min(2, "Enter your full name.").max(100).regex(/^[^\p{Cc}]+$/u, "Remove control characters.");
export const academicFields = {
  universityId: z.uuid("Choose a university from the list."),
  programmeId: z.uuid("Choose a programme."),
  semester: z.number().int().min(1).max(20),
};
export const signupSchema = z.object({ email: emailSchema, password: passwordSchema, confirmPassword: z.string() }).strict()
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords must match." });
export const emailRequestSchema = z.object({ email: emailSchema }).strict();
export const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/, "This link is invalid or expired.");
export const verifySchema = z.object({ token: tokenSchema }).strict();
export const resetSchema = z.object({ token: tokenSchema, password: passwordSchema, confirmPassword: z.string() }).strict()
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords must match." });
export const studentProfileSchema = z.object({ name, ...academicFields }).strict();
export const profileFieldSchema = z.discriminatedUnion("field", [
  z.object({ field: z.literal("name"), value: name }),
  z.object({ field: z.literal("universityId"), value: z.uuid() }),
  z.object({ field: z.literal("programmeId"), value: z.uuid() }),
  z.object({ field: z.literal("semester"), value: z.coerce.number().int().min(1).max(20) }),
  z.object({ field: z.literal("policies"), value: z.object({ terms: z.literal(true), privacy: z.literal(true), analytics: z.boolean() }).strict() }),
]);
export const adminProfileSchema = z.object({ name }).strict();
export const changePasswordSchema = z.object({ currentPassword: loginSchema.shape.password, password: passwordSchema, confirmPassword: z.string() }).strict()
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords must match." });
export const statusSchema = z.object({ status: z.enum(["ACTIVE", "DISABLED"]), expectedAuthVersion: z.number().int().nonnegative() }).strict();
export type Principal = { id: string; name: string | null; email: string; role: "STUDENT" | "ADMIN"; authVersion: number; hasGroqKey?: boolean };
export const roleHome = (role: Principal["role"]) => role === "ADMIN" ? "/admin" : "/dashboard";
