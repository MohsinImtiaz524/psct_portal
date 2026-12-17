import { z } from "zod";
import { endpoint, jsonBody, mutationGuard } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { taxonomy } from "@/modules/taxonomy/server/runtime";
type Context = { params: Promise<{ id: string }> };
export function PATCH(request: Request, context: Context) { return endpoint(async () => { await mutationGuard(request, "taxonomy"); return taxonomy().updateUniversity(await requirePrincipal("ADMIN"), z.uuid().parse((await context.params).id), await jsonBody(request)); }); }
export function DELETE(request: Request, context: Context) { return endpoint(async () => { await mutationGuard(request, "taxonomy"); return taxonomy().updateUniversity(await requirePrincipal("ADMIN"), z.uuid().parse((await context.params).id), { action: "delete", expectedUpdatedAt: new URL(request.url).searchParams.get("expectedUpdatedAt") }); }); }
