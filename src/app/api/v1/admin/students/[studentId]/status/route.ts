import { z } from "zod";
import { endpoint, jsonBody, mutationGuard } from "@/lib/server/http";
import { requirePrincipal } from "@/modules/auth/server/principal";
import { getAuthService } from "@/modules/auth/server/runtime";
export function PATCH(request: Request, context: { params: Promise<{studentId:string}> }) { return endpoint(async () => {
 await mutationGuard(request,"admin-status");const principal=await requirePrincipal("ADMIN");const {studentId}=await context.params;
 return getAuthService().setStudentStatus(principal,z.uuid().parse(studentId),await jsonBody(request));
}); }
