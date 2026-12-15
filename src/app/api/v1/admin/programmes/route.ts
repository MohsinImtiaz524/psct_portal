import { endpoint, jsonBody, mutationGuard } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { taxonomy } from "@/modules/taxonomy/server/runtime";
export function GET(request:Request){return endpoint(async()=>taxonomy().list(await requirePrincipal("ADMIN"),"programmes",Object.fromEntries(new URL(request.url).searchParams)));}
export function POST(request:Request){return endpoint(async()=>{await mutationGuard(request,"taxonomy");return taxonomy().create(await requirePrincipal("ADMIN"),"programmes",await jsonBody(request));});}
