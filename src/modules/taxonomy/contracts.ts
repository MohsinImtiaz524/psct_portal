import { z } from "zod";
const code = z.string().trim().toUpperCase().min(1).max(32).regex(/^[A-Z0-9][A-Z0-9_-]*$/, "Use letters, numbers, hyphens or underscores.");
const name = z.string().trim().min(2).max(160).regex(/^[^\p{Cc}]+$/u, "Remove control characters.");
export const createAcademicSchema = z.object({ code, name }).strict();
export const editAcademicSchema = z.object({ name }).strict();
export const listSchema = z.object({ search: z.string().trim().max(100).default(""), lifecycle: z.enum(["ALL", "ACTIVE", "ARCHIVED"]).default("ALL"), page: z.coerce.number().int().min(1).max(10000).default(1), limit: z.coerce.number().int().min(1).max(100).default(25) }).strict();
export const datedActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("edit"), name, expectedUpdatedAt: z.iso.datetime() }).strict(),
  z.object({ action: z.enum(["archive", "restore"]), expectedUpdatedAt: z.iso.datetime() }).strict(),
]);
const revision = z.number().int().nonnegative();
export const subjectActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("edit"), name, description: z.string().trim().max(2000), expectedRevision: revision }).strict(),
  z.object({ action: z.enum(["archive", "restore", "enable", "disable"]), expectedRevision: revision }).strict(),
  z.object({ action: z.literal("map"), programmeId: z.uuid(), kind: z.enum(["CORE", "DOMAIN"]), displayOrder: z.number().int().min(0).max(10000), expectedRevision: revision }).strict(),
  z.object({ action: z.literal("unmap"), programmeId: z.uuid(), expectedRevision: revision }).strict(),
]);
export const topicCreateSchema = createAcademicSchema.extend({ expectedRevision: revision });
export const mappingFormSchema = z.object({ programmeId: z.uuid("Choose a programme."), kind: z.enum(["CORE", "DOMAIN"]), displayOrder: z.number().int().min(0).max(10000) }).strict();
export const subjectEditFormSchema = editAcademicSchema.extend({ description: z.string().max(2000) });
export const universityCreateSchema = z.object({ name: z.string().trim().min(2).max(160).regex(/^[^\\p{Cc}]+$/u) }).strict();
export const universityActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("edit"), name: universityCreateSchema.shape.name, expectedUpdatedAt: z.iso.datetime() }).strict(),
  z.object({ action: z.literal("delete"), expectedUpdatedAt: z.iso.datetime() }).strict(),
]);
export const universityListSchema = z.object({ search: z.string().trim().max(100).default(""), page: z.coerce.number().int().min(1).max(10000).default(1), limit: z.coerce.number().int().min(1).max(100).default(25) }).strict();
export type UniversityRow = { id: string; name: string; updatedAt: string; profileCount: number };
export type AcademicRow = { id: string; code: string; name: string; lifecycle: "ACTIVE" | "ARCHIVED"; updatedAt: string };
export type SubjectRow = AcademicRow & { description: string | null; practiceEnabled: boolean; configRevision: number; counts: { questions: number; published: number; topics: number; programmes: number } };
export type PageResult<T> = { items: T[]; total: number; page: number; limit: number };
export type SubjectDetail = SubjectRow & { mappings: { programmeId: string; code: string; name: string; lifecycle: "ACTIVE" | "ARCHIVED"; kind: "CORE" | "DOMAIN"; displayOrder: number }[] };
