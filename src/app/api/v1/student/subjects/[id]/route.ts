import { z } from "zod";
import { endpoint } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { studentDashboard } from "@/modules/student-dashboard/server/runtime";
export function GET(request: Request, { params }: { params: Promise<{ id: string }> }) { return endpoint(async () => studentDashboard().subject(await requirePrincipal("STUDENT"), z.uuid().parse((await params).id), Object.fromEntries(new URL(request.url).searchParams))); }
