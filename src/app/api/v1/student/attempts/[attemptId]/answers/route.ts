import { endpoint, jsonBody } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { saveAnswersSchema } from "@/modules/assessment/contracts";
import { saveAnswers } from "@/modules/assessment/server";

export function PATCH(
  request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  return endpoint(async () => {
    const principal = await requirePrincipal("STUDENT");
    const { attemptId } = await context.params;
    const body = saveAnswersSchema.parse(await jsonBody(request));
    const sessionBinding = `${principal.id}:${principal.authVersion}`;
    return saveAnswers(principal.id, attemptId, body, sessionBinding);
  });
}
