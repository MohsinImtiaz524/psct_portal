import "server-only";
import OpenAI from "openai";

export const groqModel = process.env.GROQ_MODEL || "openai/gpt-oss-20b";
export function groqClient(apiKey: string) {
  return new OpenAI({ apiKey, baseURL: "https://api.groq.com/openai/v1", timeout: 30000, maxRetries: 0 });
}

export async function verifyGroqKey(apiKey: string) {
  try {
    await groqClient(apiKey).chat.completions.create({ model: groqModel, messages: [{ role: "user", content: "Reply with the single word OK." }], max_completion_tokens: 32, temperature: 1 });
    return { ok: true, code: "OK" as const };
  } catch (error) {
    const status = error instanceof OpenAI.APIError ? error.status : undefined;
    if (status === 401) return { ok: false, code: "INVALID_KEY" as const };
    if (status === 403) return { ok: false, code: "MODEL_PERMISSION" as const };
    if (status === 429) return { ok: false, code: "RATE_LIMITED" as const };
    if (status === 400 || status === 404) return { ok: false, code: "MODEL_CONFIGURATION" as const };
    return { ok: false, code: "PROVIDER_UNAVAILABLE" as const };
  }
}
