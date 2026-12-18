import { endpoint } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { createStudentDashboard } from "@/modules/student-dashboard/server/service";
import { getDb } from "@/lib/server/db";

export function GET() {
  return endpoint(async () => {
    const principal = await requirePrincipal("STUDENT");
    return createStudentDashboard(getDb()).pendingPractices(principal);
  });
}
