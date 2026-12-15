import { endpoint, jsonBody } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { leaseClaimSchema } from "@/modules/assessment/contracts";
import { claimOrReclaimLease } from "@/modules/assessment/server";

export function POST(
  request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  return endpoint(async () => {
    const principal = await requirePrincipal("STUDENT");
    const { attemptId } = await context.params;
    const body = leaseClaimSchema.parse(await jsonBody(request));
    const sessionBinding = `${principal.id}:${principal.authVersion}`;
    return claimOrReclaimLease(principal.id, attemptId, body, sessionBinding);
  });
}
