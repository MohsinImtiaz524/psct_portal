import { z } from "zod";
import { endpoint, jsonBody, mutationGuard } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { taxonomy } from "@/modules/taxonomy/server/runtime";
type Context={params:Promise<{id:string}>};

export function PATCH(request:Request,context:Context){return endpoint(async()=>{await mutationGuard(request,"taxonomy");return taxonomy().updateProgramme(await requirePrincipal("ADMIN"),z.uuid().parse((await context.params).id),await jsonBody(request));});}
