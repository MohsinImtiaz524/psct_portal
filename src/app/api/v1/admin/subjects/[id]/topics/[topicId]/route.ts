import { z } from "zod";
import { endpoint, jsonBody, mutationGuard } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { taxonomy } from "@/modules/taxonomy/server/runtime";
export function PATCH(request:Request,context:{params:Promise<{id:string;topicId:string}>}){return endpoint(async()=>{await mutationGuard(request,"taxonomy");const ids=await context.params;return taxonomy().updateTopic(await requirePrincipal("ADMIN"),z.uuid().parse(ids.id),z.uuid().parse(ids.topicId),await jsonBody(request));});}
