import { endpoint } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { getStudentAnalytics } from "@/modules/student-analytics/server";

export function GET() {
  return endpoint(async () => {
    const principal = await requirePrincipal("STUDENT");
    return getStudentAnalytics(principal.id);
  });
}
