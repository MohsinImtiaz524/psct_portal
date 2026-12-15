import { endpoint, jsonBody, mutationGuard } from "@/lib/server/http";
import { getAuthService } from "@/modules/auth/server/runtime";
export function POST(request: Request) { return endpoint(async () => {
 await mutationGuard(request, "account"); const body = await jsonBody(request); const service = getAuthService();
 return service.consumeToken(body, "RESET_PASSWORD");
}); }
