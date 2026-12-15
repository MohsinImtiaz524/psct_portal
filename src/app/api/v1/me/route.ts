import { endpoint, jsonBody, mutationGuard } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { getAuthService } from "@/modules/auth/server/runtime";
export function GET() { return endpoint(async () => getAuthService().getProfile(await requirePrincipal())); }
export function PATCH(request: Request) { return endpoint(async () => {
 await mutationGuard(request,"profile");return getAuthService().updateProfile(await requirePrincipal(),await jsonBody(request));
}); }
