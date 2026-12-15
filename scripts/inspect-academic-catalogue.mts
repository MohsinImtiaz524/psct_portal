import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import { PrismaNeon } from "@prisma/adapter-neon";
import { parseServerEnv } from "../src/lib/server/env.ts";
const env = parseServerEnv(process.env);
const db = new PrismaClient({ adapter: new PrismaNeon({ connectionString: env.DATABASE_URL, max: 2, connectionTimeoutMillis: 30000 }, { schema: env.DATABASE_SCHEMA }) });
try {
  const [programmes, subjects] = await Promise.all([
    db.programme.findMany({ select: { id: true, code: true, name: true, lifecycle: true, _count: { select: { studentProfile_programme: true } } } }),
    db.subject.findMany({ select: { id: true, code: true, name: true, lifecycle: true, topic_subject: { select: { id: true, code: true, name: true, lifecycle: true } }, _count: { select: { question_subject: true, attempt_practiceSubject: true } } } }),
  ]);
  console.log(JSON.stringify({ programmes, subjects }, null, 2));
} catch { console.error("Catalogue inspection failed; no credentials logged."); process.exitCode = 1; }
finally { await db.$disconnect(); }
