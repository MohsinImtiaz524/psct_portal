import { endpoint } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { questions } from "@/modules/questions/server/runtime";
export function GET(request: Request) { return endpoint(async () => questions().context(await requirePrincipal("ADMIN"), Object.fromEntries(new URL(request.url).searchParams))); }
