import { endpoint, jsonBody } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { reportIncidentSchema } from "@/modules/assessment/contracts";
import { reportIntegrityIncident } from "@/modules/assessment/server";

export function POST(
  request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  return endpoint(async () => {
    const principal = await requirePrincipal("STUDENT");
    const { attemptId } = await context.params;
    const body = reportIncidentSchema.parse(await jsonBody(request));
    const sessionBinding = `${principal.id}:${principal.authVersion}`;
    return reportIntegrityIncident(principal.id, attemptId, body, sessionBinding);
  });
}
