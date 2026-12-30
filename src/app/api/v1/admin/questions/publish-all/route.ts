import { endpoint, jsonBody, mutationGuard } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { questions } from "@/modules/questions/server/runtime";

export function GET(request: Request) {
  return endpoint(async () => questions().previewPublishAll(
    await requirePrincipal("ADMIN"), Object.fromEntries(new URL(request.url).searchParams),
  ));
}

export function POST(request: Request) {
  return endpoint(async () => {
    const principal = await requirePrincipal("ADMIN");
    await mutationGuard(request, "questions-publish-all");
    return questions().publishBatch(principal, await jsonBody(request, 65536));
  });
}
