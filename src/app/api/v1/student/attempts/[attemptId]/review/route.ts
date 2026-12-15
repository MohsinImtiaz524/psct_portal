import { endpoint } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { getPracticeReview } from "@/modules/practice/server";

export function GET(
  _request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  return endpoint(async () => {
    const principal = await requirePrincipal("STUDENT");
    const { attemptId } = await context.params;
    return getPracticeReview(principal.id, attemptId);
  });
}
