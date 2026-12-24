import { z } from "zod";
import { endpoint, jsonBody, mutationGuard } from "@/lib/server/http";
import { getDb } from "@/lib/server/db";
import { Prisma } from "@/generated/prisma/client";
import { DomainError } from "@/lib/server/errors";
import { sendReminderWelcome } from "@/modules/push/server";
import { currentPrincipal } from "@/modules/auth/server/principal";

const subscriptionSchema = z.object({
  endpoint: z.url().refine((value) => {
    const url = new URL(value);
    return url.protocol === "https:" && (
      url.hostname === "fcm.googleapis.com" || url.hostname.endsWith(".push.apple.com") ||
      url.hostname === "updates.push.services.mozilla.com" || url.hostname === "push.services.mozilla.com"
    );
  }, "Unsupported push service."),
  keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(10).max(100) }).strict(),
  timezone: z.string().min(1).max(100).refine((value) => {
    try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; }
    catch { return false; }
  }, "Choose a valid device timezone."),
  enableNotice: z.boolean().optional().default(false),
}).strict();

export function POST(request: Request) {
  return endpoint(async () => {
    await mutationGuard(request, "push-subscribe");
    const input = subscriptionSchema.parse(await jsonBody(request, 8192));
    const principal = await currentPrincipal().catch(() => null);
    try {
      const saved = await getDb().pushSubscription.upsert({
        where: { endpoint: input.endpoint },
        create: { endpoint: input.endpoint, userId: principal?.id, p256dh: input.keys.p256dh, auth: input.keys.auth, timezone: input.timezone, lastSentLocalDay: null },
        update: { userId: principal?.id, p256dh: input.keys.p256dh, auth: input.keys.auth, timezone: input.timezone },
        select: { id: true },
      });
      if (!input.enableNotice) return { ...saved, noticeDelivered: null };
      try {
        await sendReminderWelcome({ endpoint: input.endpoint, p256dh: input.keys.p256dh, auth: input.keys.auth });
        return { ...saved, noticeDelivered: true, message: "Your daily reminder is enabled on this device." };
      } catch (error) {
        const pushError = error instanceof Error ? error as Error & { statusCode?: unknown; code?: unknown } : undefined;
        const statusCode = typeof pushError?.statusCode === "number" ? pushError.statusCode : undefined;
        const code = typeof pushError?.code === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(pushError.code) ? pushError.code : undefined;
        console.warn("Push welcome delivery failed", { statusCode, code, errorName: pushError?.name || "UnknownError" });
        const message = statusCode === 401 || statusCode === 403
          ? "The push service rejected the sender keys. Confirm the VAPID keys match, then turn reminders off and on again."
          : statusCode === 404 || statusCode === 410
            ? "This browser subscription has expired. Turn reminders off and on again to refresh it."
            : "This device was saved, but push delivery failed. Check the server log for the push error code.";
        return { ...saved, noticeDelivered: false, message };
      }
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2021", "P2022"].includes(error.code)) {
        throw new DomainError("PUSH_MIGRATION_REQUIRED", "Push reminders are not ready. Apply the device push reminders database migration, then try again.", 503);
      }
      throw error;
    }
  });
}

export function DELETE(request: Request) {
  return endpoint(async () => {
    await mutationGuard(request, "push-unsubscribe");
    const body = z.object({ endpoint: z.url() }).strict().parse(await jsonBody(request, 8192));
    await getDb().pushSubscription.deleteMany({ where: { endpoint: body.endpoint } });
    return { ok: true };
  });
}
