import { z } from "zod";
import { endpoint, privateHeaders } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { transfers } from "@/modules/import-export/server/runtime";
export async function GET(request: Request) {
  let download: Response | undefined;
  const failure = await endpoint(async () => {
    const principal = await requirePrincipal("ADMIN"), params = new URL(request.url).searchParams;
    const kind = z.enum(["template", "export", "errors"]).parse(params.get("kind")), format = z.enum(["JSON", "EXCEL"]).parse(params.get("format"));
    const filters = Object.fromEntries([...params].filter(([key]) => !["kind", "format", "jobId"].includes(key)));
    const file = await transfers().file(principal, kind, format, filters, params.get("jobId") || undefined);
    download = new Response(new Uint8Array(file.bytes), { headers: { ...privateHeaders, "Content-Type": file.mime, "Content-Disposition": `attachment; filename="practice-${kind}.${file.extension}"`, "X-Content-Type-Options": "nosniff" } });
    return null;
  });
  return download || failure;
}
