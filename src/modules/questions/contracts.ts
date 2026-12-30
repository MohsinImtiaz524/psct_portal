import { z } from "zod";
const text = (max: number) => z.string().trim().min(1).max(max);
const optional = (max: number) => z.string().trim().max(max).default("");
export const questionContentSchema = z.object({
  stem: text(8000), optionA: text(2000), optionB: text(2000), optionC: text(2000), optionD: text(2000),
  correctOption: z.enum(["A", "B", "C", "D"]), explanation: text(8000), difficulty: z.enum(["EASY", "MEDIUM", "HARD"]),
  sourceLabel: text(300), codeLanguage: optional(50), codeText: optional(8000),
  rationaleA: optional(2000), rationaleB: optional(2000), rationaleC: optional(2000), rationaleD: optional(2000),
  cognitiveLevel: optional(100), graduateAttribute: optional(200), competency: optional(300),
}).strict().superRefine((value, ctx) => {
  const keys = ["optionA", "optionB", "optionC", "optionD"] as const;
  const normalized = keys.map(key => value[key].normalize("NFKC").replace(/\s+/g, " ").toLowerCase());
  keys.forEach((key, index) => { if (normalized.indexOf(normalized[index]) !== index) ctx.addIssue({ code: "custom", path: [key], message: "Each option must be different." }); });
  if (value.codeLanguage && !value.codeText) ctx.addIssue({ code: "custom", path: ["codeText"], message: "Add code or clear its language." });
});
export const questionCreateSchema = z.object({ subjectId: z.uuid(), topicId: z.uuid(), visibility: z.enum(["PRACTICE", "MOCK_ONLY"]), content: questionContentSchema }).strict();
export const questionActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("edit"), expectedVersionId: z.uuid(), content: questionContentSchema }).strict(),
  z.object({ action: z.enum(["approve", "publish", "archive", "restore"]), expectedVersionId: z.uuid() }).strict(),
]);
export const questionListSchema = z.object({
  search: z.string().trim().max(100).default(""), source: z.string().trim().max(100).default(""),
  subjectId: z.union([z.uuid(), z.literal("")]).default(""), topicId: z.union([z.uuid(), z.literal("")]).default(""), programmeId: z.union([z.uuid(), z.literal("")]).default(""),
  status: z.enum(["ALL", "DRAFT", "PUBLISHED", "ARCHIVED"]).default("ALL"), review: z.enum(["ALL", "DRAFT", "APPROVED", "REJECTED"]).default("ALL"),
  difficulty: z.enum(["ALL", "EASY", "MEDIUM", "HARD"]).default("ALL"), visibility: z.enum(["ALL", "PRACTICE", "MOCK_ONLY"]).default("ALL"),
  page: z.coerce.number().int().min(1).max(10000).default(1), limit: z.coerce.number().int().min(1).max(50).default(20),
}).strict();
export const questionPublishBatchSize = 400;
export const questionPublishPreviewSchema = questionListSchema.omit({ page: true, limit: true }).extend({
  after: z.uuid().optional(),
});
const questionPublishTargetSchema = z.object({ id: z.uuid(), versionId: z.uuid() }).strict();
export const questionPublishBatchSchema = z.object({
  reviewed: z.literal(true),
  questions: z.array(questionPublishTargetSchema).min(1).max(questionPublishBatchSize)
    .refine(items => new Set(items.map(item => item.id)).size === items.length, "Each question can only be selected once."),
}).strict();
export type QuestionPublishTarget = z.output<typeof questionPublishTargetSchema>;
export type QuestionPublishPreview = { items: QuestionPublishTarget[]; next: string | null };
export type QuestionPublishResult = { published: number; alreadyPublished: number; skipped: number };
export type QuestionContent = z.output<typeof questionContentSchema>;
export type QuestionSummary = { id: string; subjectId: string; topicId: string | null; subjectName: string; topicName: string | null; stem: string; difficulty: string; status: string; visibility: string; reviewStatus: string; versionNo: number; versionId: string };
export type QuestionVersion = QuestionContent & { id: string; versionNo: number; reviewStatus: "DRAFT" | "APPROVED" | "REJECTED"; createdAt: string };
export type QuestionDetail = { id: string; subjectId: string; topicId: string | null; status: "DRAFT" | "PUBLISHED" | "ARCHIVED"; visibility: string; practiceSequence: number | null; currentPublishedVersionId: string | null; subject: { name: string; lifecycle: string }; topic: { name: string; lifecycle: string } | null; latest: QuestionVersion; usage: { attempts: number; publishedMocks: number; mockDrafts: number } };
