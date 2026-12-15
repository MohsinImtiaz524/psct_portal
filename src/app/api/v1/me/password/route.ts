import { endpoint, jsonBody, mutationGuard } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { getAuthService } from "@/modules/auth/server/runtime";
export function POST(request: Request) { return endpoint(async () => {
 await mutationGuard(request,"password");return getAuthService().changePassword(await requirePrincipal(),await jsonBody(request));
}); }
