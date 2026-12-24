import "server-only";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { getDb } from "@/lib/server/db";

const webPush = createRequire(import.meta.url)("web-push") as typeof import("web-push");

let vapidConfigured = false;
function configureVapid() {
  const publicKey = process.env.WEB_PUSH_PUBLIC_KEY;
  const privateKey = process.env.WEB_PUSH_PRIVATE_KEY;
  if (!publicKey || !privateKey) throw new Error("Web Push keys are not configured.");
  if (!vapidConfigured) {
    webPush.setVapidDetails(process.env.WEB_PUSH_SUBJECT || "mailto:admin@example.com", publicKey, privateKey);
    vapidConfigured = true;
  }
}

export async function sendReminderWelcome(subscription: { endpoint: string; p256dh: string; auth: string }) {
  configureVapid();
  await webPush.sendNotification(
    { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
    JSON.stringify({
      title: "Your daily study reminder is ready",
      body: "We’ll send a gentle nudge each day to help you keep your OpenMind practice moving.",
      icon: "/pwa-icon-192.png",
      badge: "/pwa-icon-192.png",
      tag: `nsct-reminder-welcome-${randomUUID()}`,
      data: { url: "/subjects" },
    }),
    { TTL: 60 * 5 },
  );
}

type ClaimedSubscription = { id: string; userId: string | null; endpoint: string; p256dh: string; auth: string; timezone: string; localDay: string };
const BATCH_SIZE = 1000;
const SEND_CONCURRENCY = 100;
const MAX_BATCHES_PER_RUN = 20;

async function withConcurrency<T, R>(items: T[], concurrency: number, run: (item: T) => Promise<R>) {
  let next = 0;
  const results = new Array<R>(items.length);
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await run(items[index]);
    }
  }));
  return results;
}

async function claimDueBatch(): Promise<ClaimedSubscription[]> {
  const db = getDb();
  return db.$transaction((tx) => tx.$queryRaw<ClaimedSubscription[]>`
    WITH due AS (
      SELECT id, TO_CHAR(CURRENT_TIMESTAMP AT TIME ZONE timezone, 'YYYY-MM-DD') AS local_day FROM push_subscriptions
      WHERE (last_sent_local_day IS NULL OR last_sent_local_day <> TO_CHAR(CURRENT_TIMESTAMP AT TIME ZONE timezone, 'YYYY-MM-DD'))
        AND (claimed_at IS NULL OR claimed_at < CURRENT_TIMESTAMP - INTERVAL '20 minutes')
      ORDER BY created_at, id
      FOR UPDATE SKIP LOCKED
      LIMIT ${BATCH_SIZE}
    )
    UPDATE push_subscriptions AS subscription
    SET claimed_at = CURRENT_TIMESTAMP
    FROM due
    WHERE subscription.id = due.id
    RETURNING subscription.id, subscription.user_id AS "userId", subscription.endpoint, subscription.p256dh_key AS p256dh,
      subscription.auth_key AS auth, subscription.timezone, due.local_day AS "localDay"
  `, { timeout: 10000 });
}

export async function sendDailyReminders() {
  configureVapid();
  const db = getDb();
  let sent = 0;
  let removed = 0;
  let processed = 0;

  for (let batchNumber = 0; batchNumber < MAX_BATCHES_PER_RUN; batchNumber++) {
    const batch = await claimDueBatch();
    if (!batch.length) break;
    processed += batch.length;
    const outcomes = await withConcurrency(batch, SEND_CONCURRENCY, async (subscription) => {
      try {
        const localWeekday = new Date(`${subscription.localDay}T00:00:00Z`).getUTCDay();
        const friendUpdate = Boolean(subscription.userId && (localWeekday === 3 || localWeekday === 6));
        let friendBody = "Your Study Circle is making progress. Open Arena to see where your friends have reached.";
        if (friendUpdate) {
          const friend = await getDb().friendConnection.findFirst({ where: { status: "ACCEPTED", OR: [{ requesterId: subscription.userId!, addresseeId: { not: subscription.userId! } }, { addresseeId: subscription.userId!, requesterId: { not: subscription.userId! } }] }, orderBy: { updatedAt: "desc" }, select: { requesterId: true, addresseeId: true } });
          if (friend) {
            const friendId = friend.requesterId === subscription.userId ? friend.addresseeId : friend.requesterId;
            const friendStats = await getDb().user.findUnique({ where: { id: friendId }, select: { name: true, arenaState: { select: { totalXp: true, currentStreak: true } } } });
            if (friendStats) friendBody = `${friendStats.name || "A friend"} is at ${friendStats.arenaState?.totalXp ?? 0} XP with a ${friendStats.arenaState?.currentStreak ?? 0}-day streak. Open Arena to cheer them on.`;
          }
        }
        await webPush.sendNotification(
          { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
          JSON.stringify({
      title: "Your daily OpenMind study moment",
            body: friendUpdate ? friendBody : "A little practice today goes a long way. Pick up where you left off.",
            icon: "/pwa-icon-192.png",
            badge: "/pwa-icon-192.png",
            tag: friendUpdate ? "openmind-friend-progress" : "nsct-daily-study-reminder",
            data: { url: friendUpdate ? "/arena" : "/subjects" },
          }),
          { TTL: 60 * 60 * 8 },
        );
        return { id: subscription.id, localDay: subscription.localDay, outcome: "sent" as const };
      } catch (error) {
        const statusCode = typeof error === "object" && error !== null && "statusCode" in error
          ? Number((error as { statusCode: unknown }).statusCode)
          : 0;
        if (statusCode === 404 || statusCode === 410) {
          return { id: subscription.id, localDay: subscription.localDay, outcome: "removed" as const };
        }
        return { id: subscription.id, localDay: subscription.localDay, outcome: "retry" as const };
      }
    });
    const delivered = outcomes.filter((item) => item.outcome === "sent");
    const expired = outcomes.filter((item) => item.outcome === "removed");
    const retry = outcomes.filter((item) => item.outcome === "retry");
    await db.$transaction(async (tx) => {
      if (delivered.length) await tx.$executeRaw`
        UPDATE push_subscriptions AS subscription
        SET last_sent_local_day = delivery.local_day, claimed_at = NULL
        FROM jsonb_to_recordset(${JSON.stringify(delivered.map(({ id, localDay }) => ({ id, local_day: localDay })))}::jsonb)
          AS delivery(id uuid, local_day text)
        WHERE subscription.id = delivery.id
      `;
      if (expired.length) await tx.pushSubscription.deleteMany({ where: { id: { in: expired.map(({ id }) => id) } } });
      if (retry.length) await tx.pushSubscription.updateMany({ where: { id: { in: retry.map(({ id }) => id) } }, data: { claimedAt: null } });
    });
    sent += delivered.length;
    removed += expired.length;
  }
  return { sent, removed, processed };
}
