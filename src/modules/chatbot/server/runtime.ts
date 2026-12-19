import "server-only";
import { getDb } from "@/lib/server/db";
import { createChatbotService } from "./service";
import { parseServerEnv } from "@/lib/server/env";
let instance: ReturnType<typeof createChatbotService> | undefined;
export function chatbot() {
  if (!instance) {
    const key = process.env.AI_ENCRYPTION_KEY;
    if (!key) throw new Error("AI_ENCRYPTION_KEY is required");
    instance = createChatbotService(getDb(), parseServerEnv(process.env).DATABASE_SCHEMA);
  }
  return instance;
}
