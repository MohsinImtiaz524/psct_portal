import { z } from "zod";
import { endpoint, jsonBody, mutationGuard } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { transfers } from "@/modules/import-export/server/runtime";
export const maxDuration = 60;
type Context = { params: Promise<{ id: string }> };
export function GET(_request: Request, { params }: Context) { return endpoint(async () => transfers().detail(await requirePrincipal("ADMIN"), z.uuid().parse((await params).id))); }
export function POST(request: Request, { params }: Context) { return endpoint(async () => { const principal = await requirePrincipal("ADMIN"); await mutationGuard(request, "transfer"); return transfers().commit(principal, z.uuid().parse((await params).id), await jsonBody(request)); }); }
export function DELETE(request: Request, { params }: Context) { return endpoint(async () => { const principal = await requirePrincipal("ADMIN"); await mutationGuard(request, "transfer"); return transfers().cancel(principal, z.uuid().parse((await params).id)); }); }
