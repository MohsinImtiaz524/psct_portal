import { endpoint } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { exerciseScopeSchema } from "@/modules/practice/contracts";
import { listPracticeExercises } from "@/modules/practice/server";

export function GET(request: Request) {
  return endpoint(async () => {
    const principal = await requirePrincipal("STUDENT");
    const scope = exerciseScopeSchema.parse(Object.fromEntries(new URL(request.url).searchParams));
    return listPracticeExercises(principal.id, scope);
  });
}
