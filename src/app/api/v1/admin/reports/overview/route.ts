import { endpoint } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { getAdminOverview } from "@/modules/admin-reports/server";

export function GET() {
  return endpoint(async () => {
    await requirePrincipal("ADMIN");
    return getAdminOverview();
  });
}
