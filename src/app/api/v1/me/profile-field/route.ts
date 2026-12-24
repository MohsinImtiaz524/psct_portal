import { endpoint, jsonBody, mutationGuard } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { getAuthService } from "@/modules/auth/server/runtime";

export function PATCH(request: Request) {
  return endpoint(async () => {
    await mutationGuard(request, "profile-field");
    return getAuthService().saveProfileField(await requirePrincipal("STUDENT"), await jsonBody(request));
  });
}
