import { endpoint, jsonBody } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { finalizeAttemptSchema } from "@/modules/assessment/contracts";
import { finalizeAttempt } from "@/modules/assessment/server";

export function POST(
  request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  return endpoint(async () => {
    const principal = await requirePrincipal("STUDENT");
    const { attemptId } = await context.params;
    const body = finalizeAttemptSchema.parse(await jsonBody(request));
    const sessionBinding = `${principal.id}:${principal.authVersion}`;
    return finalizeAttempt(principal.id, attemptId, body, sessionBinding);
  });
}
