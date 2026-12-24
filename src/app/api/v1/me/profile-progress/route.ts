import { endpoint, mutationGuard } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { getAuthService } from "@/modules/auth/server/runtime";

export function GET() {
  return endpoint(async () => getAuthService().getProfileProgress(await requirePrincipal("STUDENT")));
}

export function POST(request: Request) {
  return endpoint(async () => {
    await mutationGuard(request, "profile-progress");
    return getAuthService().skipProfilePrompt(await requirePrincipal("STUDENT"));
  });
}
