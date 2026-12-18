import { sendDailyReminders } from "@/modules/push/server";

export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!process.env.WEB_PUSH_PUBLIC_KEY || !process.env.WEB_PUSH_PRIVATE_KEY) {
    return Response.json({ error: "Push is not configured" }, { status: 503 });
  }
  try {
    return Response.json(await sendDailyReminders());
  } catch {
    return Response.json({ error: "Daily reminders could not be sent" }, { status: 503 });
  }
}
