import { z } from "zod";
import { endpoint } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { questions } from "@/modules/questions/server/runtime";
export function GET(request: Request, { params }: { params: Promise<{ id: string }> }) { return endpoint(async () => questions().history(await requirePrincipal("ADMIN"), z.uuid().parse((await params).id), Object.fromEntries(new URL(request.url).searchParams))); }
