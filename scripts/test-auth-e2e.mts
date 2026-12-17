import "dotenv/config";
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { createServer as smtpServer, type Socket } from "node:net";
import { createServer as httpServer } from "node:http";
import { spawn } from "node:child_process";
import { hash } from "bcryptjs";
import { Pool } from "@neondatabase/serverless";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client.ts";

// Explicit development authorization required; never use the application schema.
if (!process.argv.includes("--confirmed-development") || !process.env.DATABASE_URL) throw new Error("Use --confirmed-development with a private development DATABASE_URL");
const schema = "nsct_e2e_" + randomUUID().replaceAll("-", "");
if (!/^nsct_e2e_[a-f0-9]{32}$/.test(schema)) throw new Error("Unsafe test schema");
const captureSecret = randomBytes(32).toString("hex");
const smtpPassword = randomBytes(24).toString("hex");
const smtpUser = "capture@example.invalid";
const messages: { to: string; text: string }[] = [];
const sockets = new Set<Socket>();
const smtp = smtpServer((socket) => {
  sockets.add(socket); socket.on("close", () => sockets.delete(socket)); socket.on("error", () => {});
  socket.setTimeout(30000, () => socket.destroy()); socket.write("220 local-test ESMTP\r\n");
  let buffer=""; let data=false; let body=""; let recipient=""; let authenticated=false;
  socket.on("data", (chunk) => {
    buffer+=chunk.toString(); if(buffer.length+body.length>131072){socket.destroy();return;}
    while(buffer.includes("\r\n")) {
      const end=buffer.indexOf("\r\n"); const line=buffer.slice(0,end);buffer=buffer.slice(end+2);
      if(data) {
        if(line!=="."){body+=line.replace(/^\.\./,".")+"\n";continue;}
        data=false;
        const text=body.replace(/=\r?\n/g,"").replace(/=([0-9a-f]{2})/gi,(_,hex:string)=>String.fromCharCode(parseInt(hex,16)));
        messages.push({to:recipient,text});socket.write("250 2.0.0 captured locally\r\n");continue;
      }
      if(/^EHLO|^HELO/i.test(line))socket.write("250-local-test\r\n250-AUTH PLAIN\r\n250 SIZE 131072\r\n");
      else if(/^AUTH PLAIN /i.test(line)) {
        const credentials=Buffer.from(line.split(" ")[2]||"","base64").toString().split("\0");
        authenticated=credentials[1]===smtpUser&&credentials[2]===smtpPassword;socket.write(authenticated?"235 2.7.0 authenticated\r\n":"535 denied\r\n");
      } else if(/^MAIL FROM:/i.test(line)) {body="";recipient="";socket.write(authenticated?"250 OK\r\n":"530 authenticate first\r\n");}
      else if(/^RCPT TO:/i.test(line)) {
        recipient=line.match(/<([^>]+)>/)?.[1]||"";
        if(!recipient.endsWith("@example.invalid")){socket.write("550 synthetic recipients only\r\n");continue;}
        socket.write("250 OK\r\n");
      } else if(/^DATA$/i.test(line)&&authenticated&&recipient.endsWith("@example.invalid")){data=true;socket.write("354 end with dot\r\n");}
      else if(/^QUIT$/i.test(line)){socket.end("221 bye\r\n");}
      else if(/^RSET|^NOOP/i.test(line))socket.write("250 OK\r\n");else socket.write("500 unsupported\r\n");
    }
  });
});
const capture = httpServer((request,response) => {
  const supplied=Buffer.from(String(request.headers["x-test-secret"]||""));const expected=Buffer.from(captureSecret);
  if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected)){response.writeHead(403).end();return;}
  response.setHeader("Content-Type","application/json");response.setHeader("Cache-Control","no-store");
  response.end(JSON.stringify(messages));
});
const pool = new Pool({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:30000,max:2});
const db=new PrismaClient({adapter:new PrismaNeon({connectionString:process.env.DATABASE_URL,max:2},{schema})});
let created=false;let smtpListening=false;let captureListening=false;let stage="isolated migration";
try {
  const client=await pool.connect();
  try {
    await client.query('CREATE SCHEMA "'+schema+'"');created=true;await client.query("BEGIN");await client.query('SET LOCAL search_path TO "'+schema+'"');
    for(const name of readdirSync("prisma/migrations",{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>d.name).sort()) {
      const sql=readFileSync("prisma/migrations/"+name+"/migration.sql","utf8").replace('CREATE SCHEMA IF NOT EXISTS "public";',"").replace(/^BEGIN;\s*/,"").replace(/COMMIT;\s*$/,"");
      await client.query(sql);
    }await client.query("COMMIT");
  }catch{await client.query("ROLLBACK");throw new Error("Isolated browser-test migration failed");}finally{client.release();}
  stage="synthetic fixtures";
  const password="Synthetic test password "+randomBytes(8).toString("hex");const passwordHash=await hash(password,12);
  const programme=await db.programme.create({data:{code:"AUTH_TEST",name:"Synthetic test programme"}});
  const student=await db.user.create({data:{name:"Synthetic Student",email:"student@example.invalid",passwordHash,emailVerified:new Date()}});
  const university=await db.university.create({data:{name:"Synthetic University"}});
  await db.studentProfile.create({data:{userId:student.id,programmeId:programme.id,universityId:university.id,semester:1}});
  await db.user.create({data:{name:"Synthetic Admin",email:"admin@example.invalid",passwordHash,emailVerified:new Date(),role:"ADMIN"}});
  stage="local capture servers";
  await new Promise<void>(resolve=>smtp.listen(0,"127.0.0.1",resolve));smtpListening=true;
  await new Promise<void>(resolve=>capture.listen(0,"127.0.0.1",resolve));captureListening=true;
  const smtpAddress=smtp.address();const captureAddress=capture.address();
  if(!smtpAddress||typeof smtpAddress==="string"||!captureAddress||typeof captureAddress==="string")throw new Error("Local capture server unavailable");
  stage="browser runner";
  const grepIndex = process.argv.indexOf("--grep");
  const filter = grepIndex >= 0 ? process.argv[grepIndex + 1] : undefined;
  if (grepIndex >= 0 && !filter) throw new Error("--grep requires a test name pattern");
  const child=spawn(process.execPath,["node_modules/@playwright/test/cli.js","test","tests/e2e/auth.spec.ts","--workers=1",...(filter ? ["--grep", filter] : [])],{stdio:"inherit",env:{...process.env,
    AUTH_E2E_TESTS:"1",DATABASE_SCHEMA:schema,AUTH_SECRET:randomBytes(48).toString("base64url"),VERCEL:"0",
    PUBLIC_REGISTRATION_ENABLED:"true",SMTP_USER:smtpUser,SMTP_PASSWORD:smtpPassword,SMTP_HOST:"127.0.0.1",SMTP_PORT:String(smtpAddress.port),SMTP_SECURE:"false",ALLOW_INSECURE_LOCAL_SMTP:"true",
    AUTH_CAPTURE_URL:"http://127.0.0.1:"+captureAddress.port,AUTH_CAPTURE_SECRET:captureSecret,AUTH_TEST_PASSWORD:password,AUTH_TEST_STUDENT_ID:student.id,AUTH_TEST_PROGRAMME_ID:programme.id,
  }});
  const stop=()=>child.kill("SIGTERM");process.once("SIGINT",stop);process.once("SIGTERM",stop);
  process.exitCode=await new Promise<number>(resolve=>{child.once("exit",code=>resolve(code??1));child.once("error",()=>resolve(1));});
  process.removeListener("SIGINT",stop);process.removeListener("SIGTERM",stop);
}catch(error){const code=(error as {code?:string}).code;console.error("Isolated auth browser setup failed at",stage,"code",code&&/^[A-Z0-9]+$/.test(code)?code:"unavailable","- no application data or external emails used.");process.exitCode=1;}
finally {
  await db.$disconnect();
  for(const socket of sockets)socket.destroy();
  if(smtpListening)await new Promise<void>(resolve=>smtp.close(()=>resolve()));
  if(captureListening)await new Promise<void>(resolve=>capture.close(()=>resolve()));
  if(created&&/^nsct_e2e_[a-f0-9]{32}$/.test(schema))await pool.query('DROP SCHEMA "'+schema+'" CASCADE');
  await pool.end();
}
