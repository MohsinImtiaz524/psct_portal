import { endpoint, jsonBody, mutationGuard } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { transfers } from "@/modules/import-export/server/runtime";
export function GET(request: Request) { return endpoint(async () => transfers().history(await requirePrincipal("ADMIN"), new URL(request.url).searchParams.get("page"))); }
export function POST(request: Request) { return endpoint(async () => { const principal = await requirePrincipal("ADMIN"); await mutationGuard(request, "transfer"); return transfers().preview(principal, await jsonBody(request, 1500000)); }); }
