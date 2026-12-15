import "server-only";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { DomainError } from "@/lib/server/errors";

export function tableIdentifier(schema: string, table: string) {
  if (!/^[a-z_][a-z0-9_]{0,62}$/.test(schema) || !/^[a-z_][a-z0-9_]*$/.test(table)) throw new Error("Invalid database identifier");
  return Prisma.raw(`"${schema}"."${table}"`);
}
export function clientAddress(headers: Headers) {
  if (process.env.VERCEL !== "1") return "untrusted-local-network";
  const address = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return address && isIP(address) ? address : "unknown-network";
}
export async function consumeLimit(db: PrismaClient, secret: string, schema: string, scope: string, identity: string, limit: number, seconds: number) {
  const key = createHmac("sha256", secret).update(scope + "\0" + identity).digest("hex");
  const table = tableIdentifier(schema, "rate_limit_buckets");
  const [row] = await db.$queryRaw<{ hits: number; retry_after: number }[]>`
    INSERT INTO ${table} AS bucket (key, window_start, hits, expires_at) VALUES (${key}, clock_timestamp(), 1, clock_timestamp()+${seconds}*interval '1 second')
    ON CONFLICT (key) DO UPDATE SET
      hits=CASE WHEN bucket.expires_at <= clock_timestamp() THEN 1 ELSE LEAST(bucket.hits+1, ${limit+1}) END,
      window_start=CASE WHEN bucket.expires_at <= clock_timestamp() THEN clock_timestamp() ELSE bucket.window_start END,
      expires_at=CASE WHEN bucket.expires_at <= clock_timestamp() THEN clock_timestamp()+${seconds}*interval '1 second' ELSE bucket.expires_at END
    RETURNING hits, GREATEST(1,CEIL(EXTRACT(EPOCH FROM expires_at-clock_timestamp())))::int AS retry_after`;
  if (row.hits > limit) throw new DomainError("RATE_LIMITED", "Too many requests. Please try again later.", 429, row.retry_after);
}
