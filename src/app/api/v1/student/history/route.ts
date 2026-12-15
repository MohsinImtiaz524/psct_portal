import { endpoint } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { getStudentHistory } from "@/modules/student-analytics/server";

export function GET(request: Request) {
  return endpoint(async () => {
    const principal = await requirePrincipal("STUDENT");
    const url = new URL(request.url);
    const page = Number(url.searchParams.get("page") ?? "1");
    const limit = Number(url.searchParams.get("limit") ?? "20");
    return getStudentHistory(principal.id, Number.isFinite(page) ? page : 1, Number.isFinite(limit) ? limit : 20);
  });
}
