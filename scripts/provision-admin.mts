import "dotenv/config";
import { Prisma, PrismaClient } from "../src/generated/prisma/client.ts";
import { PrismaNeon } from "@prisma/adapter-neon";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { parseServerEnv } from "../src/lib/server/env.ts";
import { emailSchema } from "../src/modules/auth/contracts.ts";
import { hashPassword } from "../src/modules/auth/server/password.ts";

if (!process.argv.includes("--confirmed-target")) throw new Error("Confirm the intended database before provisioning: --confirmed-target. Production needs separate authorization.");
const env = parseServerEnv(process.env);
const db = new PrismaClient({ adapter: new PrismaNeon({ connectionString: env.DATABASE_URL, max: 1, connectionTimeoutMillis: 30000 }, {schema: env.DATABASE_SCHEMA}) });
class ExistingAccountError extends Error {}
try {
  const email=emailSchema.parse(process.env.ADMIN_EMAIL);
  const name=z.string().trim().min(2).max(100).parse(process.env.ADMIN_NAME);
  const passwordHash=await hashPassword(process.env.ADMIN_PASSWORD || "");
  await db.$transaction(async tx=>{
    if(await tx.user.findUnique({where:{email},select:{id:true}}))throw new ExistingAccountError();
    const admin=await tx.user.create({data:{email,name,passwordHash,role:"ADMIN",emailVerified:new Date()}});
    await tx.auditLog.create({data:{actorId:admin.id,action:"auth.admin_provisioned",entityType:"user",entityId:admin.id,outcome:"success",requestId:randomUUID(),metadata:{method:"explicit-cli"}}});
  },{timeout:30000,maxWait:10000});
  console.log("Administrator provisioned. Credentials were not printed. Remove temporary ADMIN_PASSWORD configuration.");
}catch(error){
  if(error instanceof z.ZodError) console.error("Invalid admin configuration. Check ADMIN_EMAIL, ADMIN_NAME and ADMIN_PASSWORD (12+ characters, maximum 72 UTF-8 bytes). Values are not logged.");
  else if(error instanceof ExistingAccountError || (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) console.error("An account with this email already exists. No role or password was changed. Use login/recovery, or explicitly request an account access change.");
  else if(error instanceof Prisma.PrismaClientKnownRequestError) console.error("Administrator provisioning failed with database code",error.code,". Check connectivity and applied migrations; no existing account was overwritten.");
  else console.error("Administrator provisioning could not reach or complete the database operation. Check connectivity and retry; credentials are not logged.");
  process.exitCode=1;
}
finally{await db.$disconnect();}
