import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import type { Principal } from "@/modules/auth/contracts";
import { DomainError } from "@/lib/server/errors";
import { assertEncryptionConfigured, decryptProviderKey, encryptProviderKey } from "./crypto";
import { groqClient, groqModel, verifyGroqKey } from "./groq";
import { chatSchema, providerKeySchema } from "../contracts";
import { tableIdentifier } from "@/modules/auth/server/rate-limit";
import OpenAI from "openai";

const safeKey = { id: true, label: true, keySuffix: true, enabled: true, verifiedAt: true, lastUsedAt: true, cooldownUntil: true, createdAt: true } as const;
export function createChatbotService(db: PrismaClient, schema = "public") {
  async function authorize(principal: Principal, role?: Principal["role"]) {
    if (role && principal.role !== role) throw new DomainError("FORBIDDEN", "You do not have access to this area.", 403);
    const account = await db.user.findUnique({ where: { id: principal.id }, select: { role: true, status: true, emailVerified: true, authVersion: true } });
    if (!account || account.status !== "ACTIVE" || (role === "ADMIN" && !account.emailVerified) || account.authVersion !== principal.authVersion || (role && account.role !== role)) throw new DomainError("UNAUTHENTICATED", "Please sign in again.", 401);
  }
  async function cancelActiveChatRequests(tx: Prisma.TransactionClient, studentId: string) {
    await tx.aiRequest.updateMany({
      where: { outcome: "RESERVED", OR: [
        { trialReservation: { is: { studentId, status: "RESERVED" } } },
        { providerKey: { is: { ownerId: studentId, source: "STUDENT" } } },
      ] },
      data: { outcome: "CANCELLED" },
    });
    await tx.aiTrialReservation.updateMany({ where: { studentId, status: "RESERVED" }, data: { status: "RELEASED" } });
  }
  async function saveKey(principal: Principal, raw: unknown, source: "PLATFORM" | "STUDENT") {
    const input = providerKeySchema.parse(raw);
    try { assertEncryptionConfigured(); } catch { throw new DomainError("AI_CONFIGURATION", "The server is missing its AI encryption key. Configure AI_ENCRYPTION_KEY and restart the application.", 503); }
    const verified = await verifyGroqKey(input.key);
    if (!verified.ok) {
      const messages = { INVALID_KEY: "This Groq API key is invalid.", MODEL_PERMISSION: "This key cannot access the configured model.", RATE_LIMITED: "Groq is rate limited. Try again later.", MODEL_CONFIGURATION: "The Groq model is unavailable. Contact support.", PROVIDER_UNAVAILABLE: "Groq could not verify the key right now. Try again." };
      if (verified.code === "OK") throw new DomainError("UNAVAILABLE", "Groq key verification failed.", 503);
      throw new DomainError(verified.code, messages[verified.code], verified.code === "RATE_LIMITED" || verified.code === "PROVIDER_UNAVAILABLE" ? 503 : 422);
    }
    const encrypted = encryptProviderKey(input.key);
    try {
      const row = await db.$transaction(async tx => {
        if (source === "STUDENT") await tx.aiProviderKey.updateMany({ where: { ownerId: principal.id, source: "STUDENT", enabled: true }, data: { enabled: false } });
        const saved = await tx.aiProviderKey.create({ data: { source, ownerId: source === "STUDENT" ? principal.id : null, label: input.label, encryptedKey: encrypted.value, keyDigest: encrypted.digest, keyVersion: 1, keySuffix: input.key.slice(-4), verifiedAt: new Date() }, select: safeKey });
        await tx.auditLog.create({ data: { actorId: principal.id, action: "ai.key.add", entityType: "ai_provider_keys", entityId: saved.id, outcome: "success", requestId: randomUUID(), metadata: { source, label: input.label } } });
        return saved;
      });
      return row;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new DomainError("DUPLICATE", "This Groq key has already been added.", 409);
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") throw new DomainError("AI_MIGRATION_REQUIRED", "The chatbot database migration has not been applied yet. Ask the administrator to apply the pending development migration.", 503);
      throw error;
    }
  }
  return {
    addStudentKey: async (principal: Principal, body: unknown) => { await authorize(principal, "STUDENT"); return saveKey(principal, body, "STUDENT"); },
    addPlatformKey: async (principal: Principal, body: unknown) => { await authorize(principal, "ADMIN"); return saveKey(principal, body, "PLATFORM"); },
    listKeys: async (principal: Principal) => { await authorize(principal, "ADMIN"); const [items, total, ready] = await Promise.all([db.aiProviderKey.findMany({ where: { source: "PLATFORM" }, orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: 50, select: { ...safeKey, _count: { select: { requests: true } } } }), db.aiProviderKey.count({ where: { source: "PLATFORM" } }), db.aiProviderKey.count({ where: { source: "PLATFORM", enabled: true, OR: [{ cooldownUntil: null }, { cooldownUntil: { lt: new Date() } }] } })]); return { items: items.map(({ _count, ...item }) => ({ ...item, requestCount: _count.requests })), total, ready, model: groqModel }; },
    disableKey: async (principal: Principal, id: string) => { await authorize(principal, "ADMIN"); const row = await db.aiProviderKey.update({ where: { id, source: "PLATFORM" }, data: { enabled: false }, select: safeKey }); await db.auditLog.create({ data: { actorId: principal.id, action: "ai.key.disable", entityType: "ai_provider_keys", entityId: id, outcome: "success", requestId: randomUUID(), metadata: {} } }); return row; },
    enableKey: async (principal: Principal, id: string) => { await authorize(principal, "ADMIN"); return db.aiProviderKey.update({ where: { id, source: "PLATFORM" }, data: { enabled: true }, select: safeKey }); },
    removeStudentKey: async (principal: Principal) => { await authorize(principal, "STUDENT"); await db.aiProviderKey.updateMany({ where: { ownerId: principal.id, source: "STUDENT", enabled: true }, data: { enabled: false } }); return { removed: true }; },
    trialStatus: async (principal: Principal) => { await authorize(principal, "STUDENT"); const [used, hasKey] = await Promise.all([db.aiTrialReservation.count({ where: { studentId: principal.id, status: "COMPLETED" } }), db.aiProviderKey.count({ where: { ownerId: principal.id, source: "STUDENT", enabled: true } })]); return { used, remaining: Math.max(0, 10 - used), hasKey: hasKey > 0 }; },
    loadChat: async (principal: Principal, requestId = randomUUID()) => {
      const startedAt = performance.now();
      await authorize(principal, "STUDENT");
      const authorizedAt = performance.now();
      const [row, reservations, key] = await Promise.all([
        db.aiConversation.findUnique({ where: { studentId: principal.id }, select: { id: true, messages: { orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: 100, select: { id: true, role: true, content: true } } } }),
        db.aiTrialReservation.groupBy({ by: ["status"], where: { studentId: principal.id, status: { in: ["COMPLETED", "RESERVED"] } }, _count: { _all: true } }),
        db.aiProviderKey.findFirst({ where: { ownerId: principal.id, source: "STUDENT", enabled: true }, select: { id: true } }),
      ]);
      const used = reservations.find(row => row.status === "COMPLETED")?._count._all ?? 0;
      console.info("AI chat context timings", { requestId, authorizationMs: Math.round((authorizedAt - startedAt) * 10) / 10, databaseMs: Math.round((performance.now() - authorizedAt) * 10) / 10, totalMs: Math.round((performance.now() - startedAt) * 10) / 10, messageCount: row?.messages.length ?? 0 });
      return { conversationId: row?.id ?? null, messages: row?.messages ?? [], used, remaining: Math.max(0, 10 - used), hasKey: Boolean(key) };
    },
    clearChat: async (principal: Principal, requestId = randomUUID()) => {
      await authorize(principal, "STUDENT");
      const startedAt = performance.now();
      const conversationId = await db.$transaction(async tx => {
        const users = tableIdentifier(schema, "users");
        await tx.$queryRaw`SELECT id FROM ${users} WHERE id=${principal.id}::uuid FOR UPDATE`;
        await cancelActiveChatRequests(tx, principal.id);
        const conversation = await tx.aiConversation.findUnique({ where: { studentId: principal.id }, select: { id: true } });
        if (!conversation) return null;
        await tx.aiMessage.deleteMany({ where: { conversationId: conversation.id } });
        await tx.aiConversation.update({ where: { id: conversation.id }, data: { title: "New chat", updatedAt: new Date() } });
        return conversation.id;
      }, { maxWait: 10000, timeout: 20000 });
      const [used, key] = await Promise.all([
        db.aiTrialReservation.count({ where: { studentId: principal.id, status: "COMPLETED" } }),
        db.aiProviderKey.findFirst({ where: { ownerId: principal.id, source: "STUDENT", enabled: true }, select: { id: true } }),
      ]);
      console.info("AI chat reset timing", { requestId, databaseMs: Math.round((performance.now() - startedAt) * 10) / 10 });
      return { conversationId, messages: [], used, remaining: Math.max(0, 10 - used), hasKey: Boolean(key) };
    },
    streamChat: async (principal: Principal, raw: unknown, requestId = randomUUID()) => {
      const serviceStartedAt = performance.now();
      let phaseStartedAt = performance.now();
      await authorize(principal, "STUDENT");
      const authorizationMs = Math.round((performance.now() - phaseStartedAt) * 10) / 10;
      phaseStartedAt = performance.now();
      const input = chatSchema.parse(raw);
      const validationMs = Math.round((performance.now() - phaseStartedAt) * 10) / 10;
      const dbPhases: Record<string, number> = {};
      const timeDb = async <T>(name: string, work: () => Promise<T>): Promise<T> => {
        const startedAt = performance.now();
        try { return await work(); }
        finally { dbPhases[name] = Math.round((performance.now() - startedAt) * 10) / 10; }
      };
      const transactionStartedAt = performance.now();
      const reservation = await db.$transaction(async tx => {
        const users = tableIdentifier(schema, "users");
        await timeDb("user_lock", () => tx.$queryRaw`SELECT id FROM ${users} WHERE id=${principal.id}::uuid FOR UPDATE`);
        const conversation = await timeDb("conversation_upsert", () => tx.aiConversation.upsert({ where: { studentId: principal.id }, create: { studentId: principal.id, title: input.message.slice(0, 100) }, update: { updatedAt: new Date(), ...(input.newChat ? { title: input.message.slice(0, 100) } : {}) }, select: { id: true } }));
        if (input.conversationId && input.conversationId !== conversation.id) throw new DomainError("CONFLICT", "Chat context changed. Reload and try again.", 409);
        if (input.newChat) {
          await timeDb("cancel_previous_requests", () => cancelActiveChatRequests(tx, principal.id));
          await timeDb("clear_previous_messages", () => tx.aiMessage.deleteMany({ where: { conversationId: conversation.id } }));
        }
        const key = await timeDb("student_key_lookup", () => tx.aiProviderKey.findFirst({ where: { ownerId: principal.id, source: "STUDENT", enabled: true }, orderBy: { createdAt: "desc" }, select: { id: true, encryptedKey: true } }));
        const reservationCounts = await timeDb("trial_counts", () => tx.aiTrialReservation.groupBy({ by: ["status"], where: { studentId: principal.id, status: { in: ["COMPLETED", "RESERVED"] } }, _count: { _all: true } }));
        const completed = reservationCounts.find(row => row.status === "COMPLETED")?._count._all ?? 0;
        const pending = reservationCounts.find(row => row.status === "RESERVED")?._count._all ?? 0;
        const useOwnKey = Boolean(key);
        if (completed >= 10 && !useOwnKey) throw new DomainError("TRIAL_EXHAUSTED", "Your 10 free questions are used. Add a Groq key in Settings to continue.", 402);
        const providerKey = useOwnKey ? key : await timeDb("platform_key_lookup", () => tx.aiProviderKey.findFirst({ where: { source: "PLATFORM", enabled: true, OR: [{ cooldownUntil: null }, { cooldownUntil: { lt: new Date() } }] }, orderBy: [{ lastUsedAt: "asc" }, { createdAt: "asc" }], select: { id: true, encryptedKey: true } }));
        if (!providerKey) throw new DomainError("AI_UNAVAILABLE", "The chat service is temporarily unavailable.", 503);
        if (!useOwnKey && completed + pending >= 10) throw new DomainError("TRIAL_EXHAUSTED", "Your 10 free questions are used. Add a Groq key in Settings to continue.", 402);
        await timeDb("request_and_trial_insert", () => tx.aiRequest.create({ data: { id: requestId, providerKeyId: providerKey.id, model: groqModel, outcome: "RESERVED", ...(!useOwnKey ? { trialReservation: { create: { studentId: principal.id } } } : {}) }, select: { id: true } }));
        await timeDb("user_message_insert", () => tx.aiMessage.create({ data: { conversationId: conversation.id, role: "user", content: input.message } }));
        const messages = await timeDb("context_lookup", () => tx.aiMessage.findMany({ where: { conversationId: conversation.id }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 11, select: { role: true, content: true } }));
        return { conversationId: conversation.id, providerKeyId: providerKey.id, encryptedKey: providerKey.encryptedKey, messages: messages.reverse() };
      }, { maxWait: 10000, timeout: 20000 }).catch(error => {
        console.error("AI chat database timings", { requestId, authorizationMs, validationMs, transactionMs: Math.round((performance.now() - transactionStartedAt) * 10) / 10, ...dbPhases, errorCode: error instanceof Prisma.PrismaClientKnownRequestError ? error.code : error instanceof Error ? error.name : "unknown" });
        throw error;
      });
      const reservationMs = Math.round((performance.now() - transactionStartedAt) * 10) / 10;
      console.info("AI chat database timings", { requestId, authorizationMs, validationMs, transactionMs: reservationMs, ...dbPhases });
      phaseStartedAt = performance.now();
      const secret = decryptProviderKey(reservation.encryptedKey);
      const decryptMs = Math.round((performance.now() - phaseStartedAt) * 10) / 10;
      let stream;
      const providerRequestStartedAt = performance.now();
      console.info("AI chat provider request started", { requestId, model: groqModel, databaseMs: reservationMs, decryptMs });
      let providerOpenMs = 0;
      try {
        stream = await groqClient(secret).chat.completions.create({ model: groqModel, messages: [{ role: "system", content: "You are an exceptionally concise, clear study tutor. For a problem, teach the method, not just the answer: state the key rule, show numbered steps with one calculation per line, explain why a tempting wrong answer is wrong when relevant, and finish with a clearly labeled answer. Use valid Markdown and LaTeX delimiters (\\(...\\) inline and \\[...\\] on separate lines); never escape Markdown markers or output raw HTML entities. Use a table only when it makes comparisons or several values clearer. Keep explanations short but complete. Do not reveal private chain-of-thought." }, ...reservation.messages.map(message => ({ role: message.role as "user" | "assistant", content: message.content }))], reasoning_effort: "low", stream: true, stream_options: { include_usage: true } });
        providerOpenMs = Math.round((performance.now() - providerRequestStartedAt) * 10) / 10;
        console.info("AI chat provider stream opened", { requestId, model: groqModel, providerOpenMs });
      }
      catch (error) {
        const providerOpenFailureMs = Math.round((performance.now() - providerRequestStartedAt) * 10) / 10;
        await db.$transaction(async tx => { await tx.aiRequest.updateMany({ where: { id: requestId, outcome: "RESERVED" }, data: { outcome: "FAILED" } }); await tx.aiTrialReservation.updateMany({ where: { requestId, status: "RESERVED" }, data: { status: "RELEASED" } }); });
        console.error("AI chat provider request failed", { requestId, providerOpenFailureMs, status: error instanceof OpenAI.APIError ? error.status : undefined, code: error instanceof OpenAI.APIError ? error.code : error instanceof Error ? error.name : "unknown", providerMessage: error instanceof OpenAI.APIError ? error.message.replace(/[\r\n]+/g, " ").slice(0, 240) : undefined });
        if (error instanceof OpenAI.APIError && error.status === 401) throw new DomainError("AI_KEY_INVALID", "The Groq API key in the selected pool is no longer valid.", 503);
        if (error instanceof OpenAI.APIError && error.status === 403) throw new DomainError("AI_MODEL_FORBIDDEN", "The selected Groq key cannot access this model.", 503);
        if (error instanceof OpenAI.APIError && error.status === 429) throw new DomainError("AI_RATE_LIMITED", "Groq is temporarily rate limited. Try again shortly.", 503);
        if (error instanceof OpenAI.APIError && (error.status === 400 || error.status === 404)) throw new DomainError("AI_MODEL_CONFIGURATION", "The configured Groq model is unavailable or does not accept this request.", 503);
        throw error;
      }
      const encoder = new TextEncoder(); let answer = ""; let promptTokens = 0; let completionTokens = 0;
      let clientCancelled = false;
      const body = new ReadableStream<Uint8Array>({
        async pull(controller) {
          try {
            const streamStartedAt = performance.now();
            let firstTextChunk = true;
            let firstProviderChunk = true;
            for await (const part of stream) {
              const token = part.choices[0]?.delta?.content;
              if (firstProviderChunk) {
                console.info("AI chat provider first chunk", { requestId, providerMs: Math.round((performance.now() - providerRequestStartedAt) * 10) / 10, hasText: Boolean(token) });
                firstProviderChunk = false;
              }
              if (part.usage) { promptTokens = part.usage.prompt_tokens; completionTokens = part.usage.completion_tokens; }
              if (token) {
                if (firstTextChunk) { console.info("AI chat provider first text", { requestId, timeToFirstTextMs: Math.round((performance.now() - serviceStartedAt) * 10) / 10, providerMs: Math.round((performance.now() - providerRequestStartedAt) * 10) / 10 }); firstTextChunk = false; }
                answer += token; controller.enqueue(encoder.encode(JSON.stringify({ token }) + "\n"));
              }
            }
            console.info("AI chat provider generation completed", { requestId, streamMs: Math.round((performance.now() - streamStartedAt) * 10) / 10, requestMs: Math.round((performance.now() - serviceStartedAt) * 10) / 10, promptTokens, completionTokens });
            if (!answer.trim()) {
              await db.$transaction(async tx => { await tx.aiRequest.updateMany({ where: { id: requestId, outcome: "RESERVED" }, data: { outcome: "FAILED" } }); await tx.aiTrialReservation.updateMany({ where: { requestId, status: "RESERVED" }, data: { status: "RELEASED" } }); });
              controller.enqueue(encoder.encode(JSON.stringify({ error: "Groq ended the response without returning text. Please try again." }) + "\n")); controller.close(); return;
            }
            const persistStartedAt = performance.now();
            const persisted = await db.$transaction(async tx => {
              const users = tableIdentifier(schema, "users");
              await tx.$queryRaw`SELECT id FROM ${users} WHERE id=${principal.id}::uuid FOR UPDATE`;
              const completed = await tx.aiRequest.updateMany({ where: { id: requestId, outcome: "RESERVED" }, data: { outcome: "COMPLETED", promptTokens, completionTokens } });
              if (!completed.count) return false;
              await tx.aiMessage.create({ data: { conversationId: reservation.conversationId, role: "assistant", content: answer } });
              await tx.aiTrialReservation.updateMany({ where: { requestId, status: "RESERVED" }, data: { status: "COMPLETED", completedAt: new Date() } });
              await tx.aiProviderKey.update({ where: { id: reservation.providerKeyId }, data: { lastUsedAt: new Date() } });
              return true;
            });
            console.info(persisted ? "AI chat persistence completed" : "AI chat response discarded after reset", { requestId, persistenceMs: Math.round((performance.now() - persistStartedAt) * 10) / 10 });
            if (!persisted) { controller.close(); return; }
            controller.close();
          } catch (error) {
            if (clientCancelled) { console.info("AI chat stream cancelled", { requestId }); return; }
            await db.$transaction(async tx => { await tx.aiRequest.updateMany({ where: { id: requestId, outcome: "RESERVED" }, data: { outcome: "FAILED" } }); await tx.aiTrialReservation.updateMany({ where: { requestId, status: "RESERVED" }, data: { status: "RELEASED" } }); });
            console.error("AI chat stream failed", { requestId, receivedText: answer.length > 0, errorType: error instanceof Error ? error.name : typeof error });
            controller.enqueue(encoder.encode(JSON.stringify({ error: answer ? "The response was interrupted. Please retry to continue." : "Groq did not return text. Please try again." }) + "\n")); controller.close();
          }
        },
        async cancel() { clientCancelled = true; stream.controller.abort(); await db.$transaction(async tx => { await tx.aiRequest.updateMany({ where: { id: requestId, outcome: "RESERVED" }, data: { outcome: "CANCELLED" } }); await tx.aiTrialReservation.updateMany({ where: { requestId, status: "RESERVED" }, data: { status: "RELEASED" } }); }); },
      });
      return { conversationId: reservation.conversationId, body, timings: { service_authorization: authorizationMs, input_validation: validationMs, database_reservation: reservationMs, ...Object.fromEntries(Object.entries(dbPhases).map(([name, duration]) => [`db_${name}`, duration])), decrypt: decryptMs, groq_open: providerOpenMs } };
    },
  };
}
