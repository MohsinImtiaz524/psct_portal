import { z } from "zod";
import { questionContentSchema } from "@/modules/questions/contracts";
export const MAX_ROWS = 1000;
export const MAX_BYTES = 3 * 1024 * 1024;
export const MAX_UPLOAD_BASE64_BYTES = Math.ceil(MAX_BYTES / 3) * 4;
export const MAX_UPLOAD_REQUEST_BYTES = MAX_UPLOAD_BASE64_BYTES + 16 * 1024;
export const importRowSchema = z.object({ sourceNamespace: z.string().trim().min(1).max(64).regex(/^[a-zA-Z0-9_-]+$/), externalId: z.string().trim().min(1).max(100), topicCode: z.string().trim().toUpperCase().min(1).max(32), visibility: z.literal("PRACTICE").default("PRACTICE"), ...questionContentSchema.shape }).strict().superRefine((row, ctx) => {
  const { sourceNamespace, externalId, topicCode, visibility, ...content } = row; void sourceNamespace; void externalId; void topicCode; void visibility;
  const result = questionContentSchema.safeParse(content); if (!result.success) result.error.issues.forEach(issue => ctx.addIssue({ code: "custom", path: issue.path, message: issue.message }));
});
export const uploadSchema = z.object({ subjectId: z.uuid(), policy: z.enum(["REJECT", "SKIP"]), format: z.enum(["JSON", "EXCEL"]), fileName: z.string().max(160), base64: z.string().min(1).max(MAX_UPLOAD_BASE64_BYTES).regex(/^[A-Za-z0-9+/]*={0,2}$/) }).strict();
export const confirmSchema = z.object({ digest: z.string().regex(/^[a-f0-9]{64}$/), publish: z.boolean().optional() }).strict();
export type CanonicalRow = z.output<typeof importRowSchema>;
export type TransferRow = { rowNo: number; state: string; errors: string[]; externalId: string; stem: string };
export type TransferJob = { id: string; status: string; policy: string; totalCount: number; validCount: number; invalidCount: number; committedCount: number; skippedCount: number; contentDigest: string; expiresAt: string | null; createdAt: string; subjectName: string; rows?: TransferRow[] };
