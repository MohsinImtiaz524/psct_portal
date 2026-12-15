import { endpoint, jsonBody } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { startPracticeSchema } from "@/modules/practice/contracts";
import { startOrResumePractice } from "@/modules/practice/server";

export function POST(request: Request) {
  return endpoint(async () => {
    const principal = await requirePrincipal("STUDENT");
    const body = startPracticeSchema.parse(await jsonBody(request));
    return startOrResumePractice(principal.id, body);
  });
}
