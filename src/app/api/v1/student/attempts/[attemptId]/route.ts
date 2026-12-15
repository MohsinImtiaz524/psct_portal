import { endpoint } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { getActiveAttempt } from "@/modules/assessment/server";

export function GET(
  _request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  return endpoint(async () => {
    const principal = await requirePrincipal("STUDENT");
    const { attemptId } = await context.params;
    return getActiveAttempt(principal.id, attemptId);
  });
}
