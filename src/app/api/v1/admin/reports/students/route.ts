import { endpoint } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { getAdminStudentReports } from "@/modules/admin-reports/server";

export function GET(request: Request) {
  return endpoint(async () => {
    await requirePrincipal("ADMIN");
    const url = new URL(request.url);
    const page = Number(url.searchParams.get("page") ?? "1");
    const limit = Number(url.searchParams.get("limit") ?? "20");
    const search = url.searchParams.get("search") ?? "";
    return getAdminStudentReports(
      Number.isFinite(page) ? page : 1,
      Number.isFinite(limit) ? limit : 20,
      search,
    );
  });
}
