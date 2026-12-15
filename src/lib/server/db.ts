import "server-only";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../../generated/prisma/client";
import { parseServerEnv } from "./env";
const globalDb = globalThis as unknown as { prisma?: PrismaClient };
export function getDb() {
  if (!globalDb.prisma) {
    const env = parseServerEnv(process.env);
    globalDb.prisma = new PrismaClient({
      adapter: new PrismaNeon({ connectionString: env.DATABASE_URL, max: 5, connectionTimeoutMillis: 10000 }, { schema: env.DATABASE_SCHEMA }),
    });
  }
  return globalDb.prisma;
}
