import { randomUUID } from "node:crypto";
import { jsonBody, mutationGuard, privateHeaders } from "@/lib/server/http";
import { DomainError } from "@/lib/server/errors";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { chatbot } from "@/modules/chatbot/server/runtime";
import { Prisma } from "@/generated/prisma/client";
import OpenAI from "openai";

type Timings = Record<string, number>;
const roundedMs = (start: number) => Math.round((performance.now() - start) * 10) / 10;
const serverTimingHeader = (timings: Timings) => Object.entries(timings).map(([name, duration]) => `${name};dur=${duration.toFixed(1)}`).join(", ");

export async function POST(request: Request) {
  const requestId = randomUUID();
  const routeStartedAt = performance.now();
  const timings: Timings = {};
  const responseHeaders = () => ({ ...privateHeaders, "X-AI-Request-Id": requestId, "Server-Timing": serverTimingHeader(timings) });

  try {
    let phaseStartedAt = performance.now();
    await mutationGuard(request, "ai-chat");
    timings.mutation_guard = roundedMs(phaseStartedAt);

    phaseStartedAt = performance.now();
    const principal = await requirePrincipal("STUDENT");
    timings.principal = roundedMs(phaseStartedAt);

    phaseStartedAt = performance.now();
    const body = await jsonBody(request, 8192);
    timings.body_parse = roundedMs(phaseStartedAt);

    const result = await chatbot().streamChat(principal, body, requestId);
    Object.assign(timings, result.timings);
    timings.route_to_stream = roundedMs(routeStartedAt);
    console.info("AI chat route timing", { requestId, ...timings });
    return new Response(result.body, { headers: { ...responseHeaders(), "Cache-Control": "private, no-store, no-transform", "X-Accel-Buffering": "no", "Content-Type": "application/x-ndjson; charset=utf-8", "X-Chat-Context": result.conversationId, "X-Content-Type-Options": "nosniff" } });
  } catch (error) {
    timings.route_to_error = roundedMs(routeStartedAt);
    const logFields = { requestId, ...timings, errorType: error instanceof Error ? error.name : typeof error, errorCode: error instanceof DomainError ? error.code : error instanceof Prisma.PrismaClientKnownRequestError ? error.code : undefined };
    if (error instanceof DomainError) { console.info("AI chat route timing", logFields); return Response.json({ error: { code: error.code, message: error.message } }, { status: error.status, headers: { ...responseHeaders(), ...(error.retryAfter ? { "Retry-After": String(error.retryAfter) } : {}) } }); }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") return Response.json({ error: { code: "AI_MIGRATION_REQUIRED", message: "Chat database tables are missing. Apply the AI chat migration to the development database." } }, { status: 503, headers: responseHeaders() });
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      console.error("AI chat database request failed", { ...logFields, prismaCode: error.code });
      return Response.json({ error: { code: "AI_DATABASE_UNAVAILABLE", message: "Chat storage is temporarily unavailable. Please retry." } }, { status: 503, headers: responseHeaders() });
    }
    if (error instanceof OpenAI.APIError) {
      console.error("Groq chat request failed", { ...logFields, status: error.status, code: error.code, providerMessage: error.message.replace(/[\r\n]+/g, " ").slice(0, 240) });
      const message = error.status === 401 ? "The selected Groq key is invalid." : error.status === 403 ? "The selected Groq key cannot use this model." : error.status === 429 ? "Groq is rate limited. Please retry shortly." : error.status === 400 || error.status === 404 ? "The configured Groq model rejected this request." : "Groq is temporarily unavailable. Please retry.";
      return Response.json({ error: { code: "AI_PROVIDER_UNAVAILABLE", message } }, { status: 503, headers: responseHeaders() });
    }
    console.error("AI chat request failed", logFields);
    return Response.json({ error: { code: "AI_CHAT_UNAVAILABLE", message: "Chat could not complete this request. Please retry." } }, { status: 503, headers: responseHeaders() });
  }
}
