import "dotenv/config";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import { parseServerEnv } from "../src/lib/server/env.ts";
let db: PrismaClient | undefined;
try {
 const env=parseServerEnv(process.env);
 db=new PrismaClient({adapter:new PrismaNeon({connectionString:env.DATABASE_URL,connectionTimeoutMillis:10000,max:1})});
 await db.$queryRaw`SELECT 1`;
 console.log("Database connectivity verified (read-only SELECT 1).");
} catch {
 console.error("Database connectivity check failed. Verify private environment configuration and network access; credentials are not logged.");
 process.exitCode=1;
} finally { await db?.$disconnect(); }
