import { z } from "zod";

export const providerKeySchema = z.object({ key: z.string().trim().min(20).max(512), label: z.string().trim().min(2).max(80), consent: z.literal(true) }).strict();
export const chatSchema = z.object({ message: z.string().trim().min(1).max(4000), conversationId: z.uuid().optional(), newChat: z.boolean().optional().default(false) }).strict();
