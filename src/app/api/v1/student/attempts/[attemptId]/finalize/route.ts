import { endpoint, jsonBody } from "@/lib/server/http";
import { Prisma } from "@/generated/prisma/client";
import { DomainError } from "@/lib/server/errors";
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
    try {
      return await finalizeAttempt(principal.id, attemptId, body, sessionBinding);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2028") {
        throw new DomainError("SUBMISSION_TIMEOUT", "Saving your score timed out. Select Submit again to retry with the same answers.", 503);
      }
      throw error;
    }
  });
}
