import { z } from "zod";
import { endpoint, jsonBody, mutationGuard } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { questions } from "@/modules/questions/server/runtime";
type Context = { params: Promise<{ id: string }> };
export function GET(_request: Request, { params }: Context) { return endpoint(async () => questions().detail(await requirePrincipal("ADMIN"), z.uuid().parse((await params).id))); }
export function PATCH(request: Request, { params }: Context) { return endpoint(async () => { const principal = await requirePrincipal("ADMIN"); await mutationGuard(request, "questions"); return questions().update(principal, z.uuid().parse((await params).id), await jsonBody(request, 65536)); }); }
