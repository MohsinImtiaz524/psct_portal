import { z } from "zod";
export const catalogueQuery = z.object({ search: z.string().trim().max(100).default(""), scope: z.enum(["programme", "all"]).default("programme"), page: z.coerce.number().int().min(1).max(10000).default(1), limit: z.coerce.number().int().min(1).max(24).default(12), summary: z.coerce.boolean().default(false) }).strict();
export type StudentSubject = { id: string; code: string; name: string; description: string | null; practiceEnabled: boolean; publishedCount: number; topicCount: number; classification: "CORE" | "DOMAIN" | null };
export type StudentCatalogue = { profileReady: boolean; programme: { id: string; name: string; lifecycle: string } | null; items: StudentSubject[]; total: number; page: number; limit: number; summary?: { topics: number; questions: number } };
export type StudentSubjectDetail = { subject: StudentSubject; topics: { id: string; code: string; name: string; publishedCount: number }[]; total: number; page: number; limit: number };
export type PendingPractice = { attemptId: string; subjectId: string; topicId: string | null; subjectName: string; topicName: string | null; startedAt: string; answeredCount: number; assignedCount: number };
