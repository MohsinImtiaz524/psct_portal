import { endpoint } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { getDb } from "@/lib/server/db";
export function GET() { return endpoint(async () => { await requirePrincipal(); return getDb().university.findMany({ select: { id: true, name: true }, orderBy: [{ name: "asc" }, { id: "asc" }] }); }); }
