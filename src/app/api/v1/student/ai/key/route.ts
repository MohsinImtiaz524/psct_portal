import { endpoint, jsonBody, mutationGuard } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { chatbot } from "@/modules/chatbot/server/runtime";
export function POST(request: Request) { return endpoint(async () => { await mutationGuard(request, "ai-key-verify"); return chatbot().addStudentKey(await requirePrincipal("STUDENT"), await jsonBody(request, 2048)); }); }
export function GET() { return endpoint(async () => chatbot().trialStatus(await requirePrincipal("STUDENT"))); }
export function DELETE(request: Request) { return endpoint(async () => { await mutationGuard(request, "ai-key-verify"); return chatbot().removeStudentKey(await requirePrincipal("STUDENT")); }); }
