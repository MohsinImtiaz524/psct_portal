import { endpoint, jsonBody, mutationGuard } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { taxonomy } from "@/modules/taxonomy/server/runtime";
export function GET(request: Request) { return endpoint(async () => taxonomy().listUniversities(await requirePrincipal("ADMIN"), Object.fromEntries(new URL(request.url).searchParams))); }
export function POST(request: Request) { return endpoint(async () => { await mutationGuard(request, "taxonomy"); return taxonomy().createUniversity(await requirePrincipal("ADMIN"), await jsonBody(request)); }); }
