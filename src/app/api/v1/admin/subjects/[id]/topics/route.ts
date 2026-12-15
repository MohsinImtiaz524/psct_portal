import { z } from "zod";
import { endpoint, jsonBody, mutationGuard } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { taxonomy } from "@/modules/taxonomy/server/runtime";
type Context={params:Promise<{id:string}>};
export function GET(request:Request,context:Context){return endpoint(async()=>taxonomy().topics(await requirePrincipal("ADMIN"),z.uuid().parse((await context.params).id),Object.fromEntries(new URL(request.url).searchParams)));}
export function POST(request:Request,context:Context){return endpoint(async()=>{await mutationGuard(request,"taxonomy");return taxonomy().createTopic(await requirePrincipal("ADMIN"),z.uuid().parse((await context.params).id),await jsonBody(request));});}
