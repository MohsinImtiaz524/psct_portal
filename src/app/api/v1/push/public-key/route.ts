export function GET() {
  return Response.json({ data: { publicKey: process.env.NEXT_PUBLIC_WEB_PUSH_PUBLIC_KEY || "" } }, {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
