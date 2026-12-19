import { randomUUID } from "node:crypto";
import { endpoint, mutationGuard } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { chatbot } from "@/modules/chatbot/server/runtime";

export function GET() {
  const requestId = randomUUID();
  return endpoint(async () => {
    const startedAt = performance.now();
    const principal = await requirePrincipal("STUDENT");
    console.info("AI chat context route timing", { requestId, principalMs: Math.round((performance.now() - startedAt) * 10) / 10 });
    return chatbot().loadChat(principal, requestId);
  }, requestId);
}

export function DELETE(request: Request) {
  const requestId = randomUUID();
  return endpoint(async () => {
    await mutationGuard(request, "ai-chat");
    const principal = await requirePrincipal("STUDENT");
    return chatbot().clearChat(principal, requestId);
  }, requestId);
}
