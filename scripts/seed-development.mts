import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import { PrismaNeon } from "@prisma/adapter-neon";
import { parseServerEnv } from "../src/lib/server/env.ts";
import { seedSyntheticDevelopment } from "../prisma/seed.ts";
if(process.env.NODE_ENV==="production" || !process.argv.includes("--confirmed-development")) {
 throw new Error("Synthetic seed requires an explicitly confirmed development database; never use production");
}
const env=parseServerEnv(process.env);
const db=new PrismaClient({adapter:new PrismaNeon({connectionString:env.DATABASE_URL,max:1,connectionTimeoutMillis:30000})});
try { await seedSyntheticDevelopment(db); console.log("Synthetic development fixtures seeded. Practice disabled; content remains draft; no login credentials created."); }
catch { console.error("Synthetic development seed failed; credentials and record data are not logged.");process.exitCode=1; }
finally { await db.$disconnect(); }
