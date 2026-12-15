import { handlers } from "@/auth";
import { NextRequest } from "next/server";
import { endpoint, limitedText, mutationGuard, privateHeaders } from "@/lib/server/http";
export async function GET(request: NextRequest) {
  const response = await handlers.GET(request);
  for (const [key, value] of Object.entries(privateHeaders)) response.headers.set(key, value);
  return response;
}
export async function POST(request: NextRequest) {
  let next: NextRequest | undefined;
  const guarded = await endpoint(async () => {
    await mutationGuard(request, "session");
    next = new NextRequest(request.url, { method: request.method, headers: request.headers, body: await limitedText(request) });
    return null;
  });
  if (guarded.status !== 200 || !next) return guarded;
  const response = await handlers.POST(next);
  for (const [key, value] of Object.entries(privateHeaders)) response.headers.set(key, value);
  return response;
}
