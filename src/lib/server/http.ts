import "server-only";
import { randomUUID } from "node:crypto";
import { ZodError } from "zod";
import { unstable_rethrow } from "next/navigation";
import { DomainError } from "./errors";
import { readAuthConfig } from "@/modules/auth/server/config";
import { getAuthService } from "@/modules/auth/server/runtime";
import { clientAddress } from "@/modules/auth/server/rate-limit";

export const privateHeaders = { "Cache-Control": "private, no-store", "Vary": "Cookie", "Referrer-Policy": "no-referrer" };
export function checkOrigin(request: Request) {
  const origin = readAuthConfig().appUrl;
  if (request.headers.get("origin") !== origin || request.headers.get("sec-fetch-site") === "cross-site")
    throw new DomainError("FORBIDDEN", "This request is not allowed.", 403);
}
export async function limitedText(request: Request, maximum = 16384) {
  if (Number(request.headers.get("content-length") || 0) > maximum) throw new DomainError("TOO_LARGE", "Request is too large.", 413);
  const reader = request.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder(); let count = 0; let text = "";
  try {
    for (;;) { const part = await reader.read(); if (part.done) break; count += part.value.byteLength;
      if (count > maximum) { await reader.cancel(); throw new DomainError("TOO_LARGE", "Request is too large.", 413); }
      text += decoder.decode(part.value, { stream: true });
    }
    return text + decoder.decode();
  } finally { reader.releaseLock(); }
}
export async function jsonBody(request: Request, maximum = 16384) {
  if (!request.headers.get("content-type")?.includes("application/json")) throw new DomainError("INVALID_CONTENT", "Send a JSON request.", 415);
  try { return JSON.parse(await limitedText(request, maximum)); }
  catch (error) { if (error instanceof DomainError) throw error; throw new DomainError("INVALID_JSON", "Request data is invalid.", 400); }
}
export async function mutationGuard(request: Request, scope: string) {
  checkOrigin(request);
  await getAuthService().limit("network:" + scope, clientAddress(request.headers), 40, 900);
}
export function endpoint(work: () => Promise<unknown>, requestId = randomUUID()) {
  return work().then((data) => Response.json({ data, meta: { requestId } }, { headers: privateHeaders })).catch((error: unknown) => {
    unstable_rethrow(error);
    if (error instanceof ZodError) return Response.json({ error: { code: "VALIDATION", message: "Please check the highlighted fields.", fieldErrors: error.flatten().fieldErrors, requestId } }, { status: 422, headers: privateHeaders });
    if (error instanceof DomainError) return Response.json({ error: { code: error.code, message: error.message, requestId } }, { status: error.status, headers: { ...privateHeaders, ...(error.retryAfter ? { "Retry-After": String(error.retryAfter) } : {}) } });
    const diagnostic = error && typeof error === "object" ? error as { name?: unknown; code?: unknown } : undefined;
    console.error("Request failed", {
      requestId,
      name: typeof diagnostic?.name === "string" ? diagnostic.name : "UnknownError",
      code: typeof diagnostic?.code === "string" ? diagnostic.code : undefined,
    }); // Never log request bodies, SQL, tokens or account data.
    return Response.json({ error: { code: "UNAVAILABLE", message: "Something went wrong. Please try again.", requestId } }, { status: 503, headers: privateHeaders });
  });
}
