import { endpoint } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { studentDashboard } from "@/modules/student-dashboard/server/runtime";
export function GET(request: Request) { return endpoint(async () => studentDashboard().list(await requirePrincipal("STUDENT"), Object.fromEntries(new URL(request.url).searchParams))); }
