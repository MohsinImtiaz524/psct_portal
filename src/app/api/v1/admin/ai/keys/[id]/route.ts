import { endpoint, mutationGuard } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { chatbot } from "@/modules/chatbot/server/runtime";
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) { return endpoint(async () => { await mutationGuard(request, "ai-admin-key"); const { id } = await context.params; return chatbot().disableKey(await requirePrincipal("ADMIN"), id); }); }
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) { return endpoint(async () => { await mutationGuard(request, "ai-admin-key"); const { id } = await context.params; return chatbot().enableKey(await requirePrincipal("ADMIN"), id); }); }
