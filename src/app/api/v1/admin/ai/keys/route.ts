import { endpoint, jsonBody, mutationGuard } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { chatbot } from "@/modules/chatbot/server/runtime";
export function GET() { return endpoint(async () => chatbot().listKeys(await requirePrincipal("ADMIN"))); }
export function POST(request: Request) { return endpoint(async () => { await mutationGuard(request, "ai-admin-key"); return chatbot().addPlatformKey(await requirePrincipal("ADMIN"), await jsonBody(request, 2048)); }); }
