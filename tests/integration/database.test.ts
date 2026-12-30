import "dotenv/config";
import { randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { Pool } from "@neondatabase/serverless";
import { PrismaNeon } from "@prisma/adapter-neon";
import { Prisma, PrismaClient } from "../../src/generated/prisma/client";
import { seedSyntheticDevelopment } from "../../prisma/seed";
import { createAuthService, requestAcknowledgement } from "../../src/modules/auth/server/service";
import type { AccountMail } from "../../src/modules/auth/server/mail";
import type { Principal } from "../../src/modules/auth/contracts";
import { hashPassword } from "../../src/modules/auth/server/password";
import { createTaxonomyService } from "../../src/modules/taxonomy/server/service";
import { createQuestionService } from "../../src/modules/questions/server/service";
import { questionContentSchema } from "../../src/modules/questions/contracts";
import { beforeAll, afterAll, describe, expect, it } from "vitest";

// Explicit opt-in required; never silently fall back to an application database.
const connectionString = process.env.TEST_DATABASE_URL;
if (!connectionString || process.env.ALLOW_DATABASE_TESTS !== "1") {
 throw new Error("Set TEST_DATABASE_URL for an isolated development database and ALLOW_DATABASE_TESTS=1. No fallback to DATABASE_URL.");
}
const schema = "nsct_test_" + randomUUID().replaceAll("-", "");
if (!/^nsct_test_[a-f0-9]{32}$/.test(schema)) throw new Error("Unsafe test schema");
const pool = new Pool({ connectionString, max: 4, connectionTimeoutMillis: 30000 });
const db = new PrismaClient({ adapter: new PrismaNeon({ connectionString, max: 4, connectionTimeoutMillis: 30000 }, { schema }), transactionOptions: { timeout: 15000, maxWait: 10000 } });
let createdSchema = false;
let userId: string; let programmeId: string; let subjectId: string;
let questions: { id: string; versionId: string }[];
const migration = readdirSync("prisma/migrations", {withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>d.name).sort().map(name=>readFileSync("prisma/migrations/"+name+"/migration.sql","utf8").replace('CREATE SCHEMA IF NOT EXISTS "public";', "").replace(/^BEGIN;\s*/, "").replace(/COMMIT;\s*$/, "")).join("\n");

beforeAll(async () => {
 const client = await pool.connect();
 try {
  await client.query('CREATE SCHEMA "' + schema + '"'); createdSchema = true;
  await client.query("BEGIN");
  await client.query('SET LOCAL search_path TO "' + schema + '"');
  await client.query(migration); await client.query("COMMIT");
 } catch (error) {
  await client.query("ROLLBACK");
  const e = error as { code?: string; message?: string; position?: string; internalPosition?: string; internalQuery?: string };
  const offset = Number(e.position ?? 0);
  const line = offset ? migration.slice(0, offset).split("\n").length : "unknown";
  throw new Error("Isolated migration failed at SQL line " + line + ": " + (e.code ?? "unknown") + " " + (e.message ?? "") + " internal position " + (e.internalPosition ?? "") + " " + (e.internalQuery ?? ""));
 }
 finally { client.release(); }
 const user = await db.user.create({data:{email:randomUUID()+"@example.invalid",name:"Synthetic test student"}});userId=user.id;
 const programme=await db.programme.create({data:{code:"SYNTHETIC",name:"Synthetic programme"}});programmeId=programme.id;
 const subject=await db.subject.create({data:{code:"TEST",name:"Synthetic subject",practiceEnabled:true}});subjectId=subject.id;
 questions=Array.from({length:20},()=>({id:randomUUID(),versionId:randomUUID()}));
 await db.question.createMany({data:questions.map((q,n)=>({id:q.id,subjectId,createdBy:userId,sourceNamespace:"synthetic-test",externalId:String(n+1),practiceSequence:n+1}))});
 await db.questionVersion.createMany({data:questions.map((q,n)=>({id:q.versionId,questionId:q.id,versionNo:1,stem:"Synthetic question "+(n+1),optionA:"First",optionB:"Second",optionC:"Third",optionD:"Fourth",correctOption:"A" as const,explanation:"Synthetic rationale",difficulty:"EASY" as const,sourceLabel:"Synthetic fixture; not academic content",contentHash:"a".repeat(64),reviewStatus:"APPROVED" as const,createdBy:userId}))});
 for(let n=0;n<questions.length;n+=4) await Promise.all(questions.slice(n,n+4).map(q=>db.question.update({where:{id:q.id},data:{status:"PUBLISHED",currentPublishedVersionId:q.versionId}})));

},120000);

afterAll(async () => {
 await db.$disconnect();
 // Drop only the exact fresh schema created by this run; never public or a supplied name.
 if (createdSchema && /^nsct_test_[a-f0-9]{32}$/.test(schema)) await pool.query('DROP SCHEMA "'+schema+'" CASCADE');
 await pool.end();
},30000);

async function newStudent() { return db.user.create({data:{email:randomUUID()+"@example.invalid"}}); }
async function start(studentId: string, count=1) {
 return db.$transaction(async tx => {
  const attempt=await tx.attempt.create({data:{studentId,kind:"PRACTICE",practiceSubjectId:subjectId,mode:"SEQUENTIAL",programmeIdAtStart:programmeId,universityAtStart:"Synthetic university",semesterAtStart:1,assignedCount:count,policyVersion:"test-v1",policySnapshot:{synthetic:true}}});
  for(let n=0;n<count;n++) await tx.attemptItem.create({data:{attemptId:attempt.id,position:n+1,questionId:questions[n].id,questionVersionId:questions[n].versionId,subjectIdAtStart:subjectId}});
  return attempt;
 });
}

async function finalize(attemptId: string) {
 return db.$transaction(async tx => {
  // Identifier comes only from the fresh, strictly validated test schema.
  const table = Prisma.raw('"' + schema + '"."attempts"');
  const [locked] = await tx.$queryRaw<{status: string}[]>`SELECT status FROM ${table} WHERE id=${attemptId}::uuid FOR UPDATE`;
  if (locked.status !== "ACTIVE") return tx.attemptResult.findUniqueOrThrow({where:{attemptId}});
  const item=await tx.attemptItem.findFirstOrThrow({where:{attemptId}});
  await tx.attemptItem.update({where:{id:item.id},data:{selectedOption:"A",answerUpdatedAt:new Date()}});
  const finalizedAt=new Date();
  await tx.attempt.update({where:{id:attemptId},data:{status:"SUBMITTED",finalizedAt,answerRevision:{increment:1}}});
  await tx.attemptItemResult.create({data:{attemptItemId:item.id,outcome:"CORRECT",selectedOptionSnapshot:"A",awardedMarks:1}});
  return tx.attemptResult.create({data:{attemptId,correctCount:1,incorrectCount:0,skippedCount:0,assignedCount:1,reason:"SUBMITTED",durationSeconds:0,finalizedAt}});
 });
}

async function publishMock() {
 return db.$transaction(async tx=>{
  const mock=await tx.mockTest.create({data:{code:randomUUID(),title:"Synthetic mock",createdBy:userId}});
  const version=await tx.mockTestVersion.create({data:{mockTestId:mock.id,versionNo:1,title:"Synthetic mock",instructions:"Synthetic test only",durationSeconds:120,attemptLimit:1,integrityPolicyVersion:"test",integrityPolicy:{},questionCount:1,publishedBy:userId}});
  await tx.mockVersionQuestion.create({data:{mockVersionId:version.id,position:1,questionVersionId:questions[0].versionId,questionId:questions[0].id}});
  await tx.mockTest.update({where:{id:mock.id},data:{lifecycle:"PUBLISHED",enabled:true,currentPublishedVersionId:version.id}});
  return {mock,version};
 });
}

describe("PostgreSQL foundation", () => {
 it("migrates all 36 domain tables in isolation", async () => {
  const rows=await pool.query("SELECT count(*)::int AS total FROM information_schema.tables WHERE table_schema=$1",[schema]);
  expect(rows.rows[0].total).toBe(36);
 });
 it("retains twenty distinct questions after 10+10 append", async () => {
  expect(await db.question.count({where:{subjectId}})).toBe(20);
  expect(new Set(questions.map(q=>q.id)).size).toBe(20);
 });
 it("rejects unnormalized duplicate emails", async () => {
  await expect(db.user.create({data:{email:"UPPER@example.invalid"}})).rejects.toThrow();
  await expect(db.user.create({data:{email:(await db.user.findUniqueOrThrow({where:{id:userId}})).email}})).rejects.toThrow();
 });
 it("rejects archive with practice enabled and preserves identity on restore", async () => {
  await expect(db.subject.update({where:{id:subjectId},data:{lifecycle:"ARCHIVED",archivedAt:new Date()}})).rejects.toThrow();
  const s=await db.subject.create({data:{code:"LIFECYCLE",name:"Synthetic lifecycle"}});
  await db.subject.update({where:{id:s.id},data:{lifecycle:"ARCHIVED",archivedAt:new Date(),practiceEnabled:false}});
  const restored=await db.subject.update({where:{id:s.id},data:{lifecycle:"ACTIVE",archivedAt:null}});
  expect(restored.practiceEnabled).toBe(false);expect(restored.id).toBe(s.id);
  await expect(db.subject.update({where:{id:s.id},data:{code:"CHANGED"}})).rejects.toThrow();
 });
 it("rejects a topic from another subject", async () => {
  const other=await db.subject.create({data:{code:"OTHER",name:"Other synthetic subject"}});
  const topic=await db.topic.create({data:{subjectId:other.id,code:"TOPIC",name:"Synthetic topic"}});
  await expect(db.question.create({data:{subjectId,topicId:topic.id,sourceNamespace:"test",createdBy:userId}})).rejects.toThrow();
 });
 it("rejects mismatched current version pointers and changes to approved content", async () => {
  await expect(db.question.update({where:{id:questions[0].id},data:{currentPublishedVersionId:questions[1].versionId}})).rejects.toThrow();
  await expect(db.questionVersion.update({where:{id:questions[0].versionId},data:{correctOption:"B"}})).rejects.toThrow();
 });
 it("permits exactly one parallel active start and rolls back the loser", async () => {
  const student=await newStudent();
  const outcomes=await Promise.allSettled([start(student.id),start(student.id)]);
  expect(outcomes.filter(r=>r.status==="fulfilled")).toHaveLength(1);
  expect(await db.attempt.count({where:{studentId:student.id,status:"ACTIVE"}})).toBe(1);
 });
 it("rolls back start if assignments are missing", async () => {
  const student=await newStudent();
  await expect(db.attempt.create({data:{studentId:student.id,kind:"PRACTICE",practiceSubjectId:subjectId,mode:"SEQUENTIAL",programmeIdAtStart:programmeId,universityAtStart:"Synthetic",semesterAtStart:1,assignedCount:1,policyVersion:"test",policySnapshot:{}}})).rejects.toThrow();
  expect(await db.attempt.count({where:{studentId:student.id}})).toBe(0);
 });
 it("rejects invalid permutation and immutable assignment changes", async () => {
  const a=await start((await newStudent()).id);const item=await db.attemptItem.findFirstOrThrow({where:{attemptId:a.id}});
  await expect(db.attemptItem.update({where:{id:item.id},data:{optionOrder:["A","A","C","D"]}})).rejects.toThrow();
  await expect(db.attemptItem.update({where:{id:item.id},data:{questionId:questions[1].id,questionVersionId:questions[1].versionId}})).rejects.toThrow();
 });
 it("rejects lease ownership mismatch and duplicate incident replay", async () => {
  const a=await start((await newStudent()).id);
  await expect(db.assessmentLease.create({data:{attemptId:a.id,studentId:userId,tokenHash:"a".repeat(64),ownerInstanceId:"synthetic",sessionBindingHash:"b".repeat(64),expiresAt:new Date(Date.now()+90000)}})).rejects.toThrow();
  const data={attemptId:a.id,leaseGeneration:1,incidentId:"one",signalType:"HIDDEN" as const,outcome:"RECORDED" as const};
  await db.integrityEvent.create({data});await expect(db.integrityEvent.create({data})).rejects.toThrow();
 });
 it("requires a matching result before terminal commit", async () => {
  const a=await start((await newStudent()).id);
  await expect(db.attempt.update({where:{id:a.id},data:{status:"SUBMITTED",finalizedAt:new Date()}})).rejects.toThrow();
  expect((await db.attempt.findUniqueOrThrow({where:{id:a.id}})).status).toBe("ACTIVE");
 });
 it("serializes parallel finalization into one immutable result", async () => {
  const a=await start((await newStudent()).id);
  const results=await Promise.all([finalize(a.id),finalize(a.id)]);
  expect(results[0].attemptId).toBe(results[1].attemptId);
  expect(await db.attemptResult.count({where:{attemptId:a.id}})).toBe(1);
  const item=await db.attemptItem.findFirstOrThrow({where:{attemptId:a.id}});
  await expect(db.attemptItem.update({where:{id:item.id},data:{selectedOption:"B"}})).rejects.toThrow();
  await expect(db.attemptResult.update({where:{attemptId:a.id},data:{correctCount:0,incorrectCount:1}})).rejects.toThrow();
 });
 it("keeps release flags mutable while paper/history remain immutable", async () => {
  const {mock,version}=await publishMock();
  for(const scoreRelease of [false,true]) for(const answerRelease of [false,true]) {
   const updated=await db.mockTest.update({where:{id:mock.id},data:{scoreRelease,answerRelease}});
   expect(updated.scoreRelease).toBe(scoreRelease);expect(updated.answerRelease).toBe(answerRelease);
  }
  await expect(db.mockTestVersion.update({where:{id:version.id},data:{durationSeconds:1}})).rejects.toThrow();
  await expect(db.mockVersionQuestion.delete({where:{mockVersionId_position:{mockVersionId:version.id,position:1}}})).rejects.toThrow();
 });
 it("keeps published mock availability independent of subject archive", async () => {
  const {mock}=await publishMock();
  await db.subject.update({where:{id:subjectId},data:{lifecycle:"ARCHIVED",practiceEnabled:false,archivedAt:new Date()}});
  expect((await db.mockTest.findUniqueOrThrow({where:{id:mock.id}})).enabled).toBe(true);
  await db.subject.update({where:{id:subjectId},data:{lifecycle:"ACTIVE",archivedAt:null}});
  expect(await db.question.count({where:{subjectId}})).toBe(20);
 });
 it("rejects late mock answer edits and deadline mutation", async () => {
  const {mock,version}=await publishMock();const student=await newStudent();
  const a=await db.$transaction(async tx=>{
   const attempt=await tx.attempt.create({data:{studentId:student.id,kind:"MOCK",mockTestId:mock.id,mockVersionId:version.id,programmeIdAtStart:programmeId,universityAtStart:"Synthetic",semesterAtStart:1,startedAt:new Date(Date.now()-120000),expiresAt:new Date(Date.now()-1000),assignedCount:1,policyVersion:"test",policySnapshot:{}}});
   await tx.attemptItem.create({data:{attemptId:attempt.id,position:1,questionId:questions[0].id,questionVersionId:questions[0].versionId,subjectIdAtStart:subjectId}});return attempt;
  });
  const item=await db.attemptItem.findFirstOrThrow({where:{attemptId:a.id}});
  await expect(db.attemptItem.update({where:{id:item.id},data:{selectedOption:"A"}})).rejects.toThrow();
  await expect(db.attempt.update({where:{id:a.id},data:{expiresAt:new Date(Date.now()+600000)}})).rejects.toThrow();
 });
 it("rolls back all work on an injected transaction failure", async () => {
  const code="ROLLBACK";
  await expect(db.$transaction(async tx=>{await tx.subject.create({data:{code,name:"Synthetic rollback"}});throw new Error("injected");})).rejects.toThrow("injected");
  expect(await db.subject.findUnique({where:{code}})).toBeNull();
 });
 it("keeps admin audit append-only", async () => {
  const log=await db.auditLog.create({data:{actorId:userId,action:"synthetic-test",entityType:"test",entityId:"test",outcome:"success",requestId:randomUUID()}});
  await expect(db.auditLog.update({where:{id:log.id},data:{outcome:"changed"}})).rejects.toThrow();
 });
 it("keeps the old complete mock draft when a replacement is incomplete", async () => {
  const mock=await db.mockTest.create({data:{code:randomUUID(),title:"Synthetic draft",createdBy:userId}});
  const draft=await db.mockDraft.create({data:{mockTestId:mock.id,title:"Synthetic draft",instructions:"Fixture",durationSeconds:120,integrityPolicyVersion:"test",integrityPolicy:{}}});
  const first=await db.mockDraftSet.create({data:{draftId:draft.id,expectedCount:1}});
  await db.mockDraftItem.create({data:{draftSetId:first.id,position:1,questionId:questions[0].id,questionVersionId:questions[0].versionId}});
  await db.mockDraftSet.update({where:{id:first.id},data:{status:"READY"}});
  await db.mockDraft.update({where:{id:draft.id},data:{activeDraftSetId:first.id}});
  const incomplete=await db.mockDraftSet.create({data:{draftId:draft.id,expectedCount:2,status:"READY"}});
  await expect(db.mockDraft.update({where:{id:draft.id},data:{activeDraftSetId:incomplete.id}})).rejects.toThrow();
  expect((await db.mockDraft.findUniqueOrThrow({where:{id:draft.id}})).activeDraftSetId).toBe(first.id);
  await expect(db.mockDraftItem.delete({where:{draftSetId_position:{draftSetId:first.id,position:1}}})).rejects.toThrow();
 });
 it("rejects a mock without a deadline and results with invalid counts", async () => {
  const {mock,version}=await publishMock();const student=await newStudent();
  await expect(db.attempt.create({data:{studentId:student.id,kind:"MOCK",mockTestId:mock.id,mockVersionId:version.id,programmeIdAtStart:programmeId,universityAtStart:"Synthetic",semesterAtStart:1,assignedCount:1,policyVersion:"test",policySnapshot:{}}})).rejects.toThrow();
  const a=await start(student.id);
  await expect(db.attemptResult.create({data:{attemptId:a.id,correctCount:1,incorrectCount:1,skippedCount:0,assignedCount:1,reason:"SUBMITTED",durationSeconds:0,finalizedAt:new Date()}})).rejects.toThrow();
 });
 it("seeds repeatably without credentials, publication or practice admission", async () => {
  const first=await seedSyntheticDevelopment(db);const second=await seedSyntheticDevelopment(db);
  expect(first).toEqual(second);
  const user=await db.user.findUniqueOrThrow({where:{id:first.studentId}});
  expect(user.passwordHash).toBeNull();expect(user.role).toBe("STUDENT");
  const subject=await db.subject.findUniqueOrThrow({where:{id:first.subjectId}});
  expect(subject.practiceEnabled).toBe(false);
  expect(await db.question.count({where:{subjectId:first.subjectId,status:"PUBLISHED"}})).toBe(0);
 });
});

describe("academic management",()=>{
 const service=createTaxonomyService(db,schema);
 let admin:Principal;
 beforeAll(async()=>{
  const user=await db.user.create({data:{email:randomUUID()+"@example.invalid",role:"ADMIN",emailVerified:new Date()}});
  admin={id:user.id,email:user.email,name:user.name,role:"ADMIN",authVersion:user.authVersion};
 });
 it("denies students and rejects stale/revoked admins",async()=>{
  await expect(service.list({id:userId,role:"STUDENT",email:"test@example.invalid",name:null,authVersion:0},"subjects",{})).rejects.toThrow("Administrator");
  await expect(service.create({...admin,authVersion:99},"subjects",{code:"DENIED",name:"Denied subject"})).rejects.toThrow("sign in again");
 });
 it("creates dynamic records, rejects duplicates and starts practice disabled",async()=>{
  const subject=await service.create(admin,"subjects",{code:"DYNAMIC",name:"Dynamic subject"});
  expect("practiceEnabled" in subject&&subject.practiceEnabled).toBe(false);
  await expect(service.create(admin,"subjects",{code:"dynamic",name:"Duplicate subject"})).rejects.toThrow("already exists");
  const page=await service.list(admin,"subjects",{search:"Dynamic",limit:1});expect(page.items).toHaveLength(1);expect(page.total).toBe(1);
 });
 it("preserves topics and mappings through subject archive/restore, independently",async()=>{
  const first=await service.create(admin,"subjects",{code:"FIRST",name:"First lifecycle subject"});
  const second=await service.create(admin,"subjects",{code:"SECOND",name:"Second lifecycle subject"});
  const programme=await service.create(admin,"programmes",{code:"TAX",name:"Taxonomy programme"});
  let subject=await service.subject(admin,first.id);
  const topic=await service.createTopic(admin,first.id,{code:"TOP",name:"Topic one",expectedRevision:subject.configRevision});
  subject=await service.subject(admin,first.id);
  await service.updateSubject(admin,first.id,{action:"map",programmeId:programme.id,kind:"CORE",displayOrder:0,expectedRevision:subject.configRevision});
  subject=await service.subject(admin,first.id);
  await service.updateSubject(admin,first.id,{action:"enable",expectedRevision:subject.configRevision});
  subject=await service.subject(admin,first.id);
  await service.updateSubject(admin,first.id,{action:"archive",expectedRevision:subject.configRevision});
  subject=await service.subject(admin,first.id);expect(subject.lifecycle).toBe("ARCHIVED");expect(subject.practiceEnabled).toBe(false);expect(subject.mappings).toHaveLength(1);
  await expect(service.createTopic(admin,first.id,{code:"BLOCKED",name:"Blocked topic",expectedRevision:subject.configRevision})).rejects.toThrow("Restore");
  await service.updateSubject(admin,first.id,{action:"restore",expectedRevision:subject.configRevision});
  subject=await service.subject(admin,first.id);expect(subject.practiceEnabled).toBe(false);expect(subject.counts.topics).toBe(1);
  expect((await service.subject(admin,second.id)).lifecycle).toBe("ACTIVE");
  await expect(service.updateTopic(admin,second.id,topic.id,{action:"archive",expectedUpdatedAt:topic.updatedAt})).rejects.toThrow("unavailable");
  await service.updateTopic(admin,first.id,topic.id,{action:"archive",expectedUpdatedAt:topic.updatedAt});
  expect((await service.topics(admin,first.id,{lifecycle:"ARCHIVED"})).total).toBe(1);
  subject=await service.subject(admin,first.id);
  await service.updateSubject(admin,first.id,{action:"unmap",programmeId:programme.id,expectedRevision:subject.configRevision});
  expect((await service.subject(admin,first.id)).counts.programmes).toBe(0);
 },120000);
 it("accepts only one competing revision and records committed actions",async()=>{
  const created=await service.create(admin,"subjects",{code:"RACE",name:"Revision race"});
  const before=await service.subject(admin,created.id);
  const outcomes=await Promise.allSettled([service.updateSubject(admin,created.id,{action:"enable",expectedRevision:before.configRevision}),service.updateSubject(admin,created.id,{action:"archive",expectedRevision:before.configRevision})]);
  expect(outcomes.filter(r=>r.status==="fulfilled")).toHaveLength(1);
  expect(await db.auditLog.count({where:{entityId:created.id}})).toBe(2);
 });
 it("edits programme names without changing identity and checks timestamps",async()=>{
  const row=await service.create(admin,"programmes",{code:"EDIT",name:"Original programme"});
  const edited=await service.updateProgramme(admin,row.id,{action:"edit",name:"Renamed programme",expectedUpdatedAt:row.updatedAt});
  expect(edited.code).toBe("EDIT");
  await expect(service.updateProgramme(admin,row.id,{action:"archive",expectedUpdatedAt:"2000-01-01T00:00:00.000Z"})).rejects.toThrow("changed");
  const archived=await service.updateProgramme(admin,row.id,{action:"archive",expectedUpdatedAt:edited.updatedAt});expect(archived.lifecycle).toBe("ARCHIVED");
 });
});

describe("question bank", () => {
 const service = createQuestionService(db, schema);
 let admin: Principal; let bankSubject: string; let topicId: string;
 const content = questionContentSchema.parse({ stem: "Synthetic sum?", optionA: "One", optionB: "Two", optionC: "Three", optionD: "Four", correctOption: "B", explanation: "Synthetic explanation.", sourceLabel: "Synthetic fixture", difficulty: "EASY", codeText: "<script>alert('never executed')</script>", codeLanguage: "text" });
 beforeAll(async () => {
  const user = await db.user.create({ data: { email: randomUUID() + "@example.invalid", role: "ADMIN", emailVerified: new Date() } }); admin = { id: user.id, email: user.email, name: null, role: "ADMIN", authVersion: 0 };
  bankSubject = (await db.subject.create({ data: { code: "QB", name: "Question bank test" } })).id;
  topicId = (await db.topic.create({ data: { subjectId: bankSubject, code: "QB", name: "Synthetic topic" } })).id;
 });
 async function create(suffix: string, visibility = "PRACTICE") { return service.create(admin, { subjectId: bankSubject, topicId, visibility, content: { ...content, stem: content.stem + suffix } }); }
 it("denies students/stale admins, mismatched topics and duplicate content atomically", async () => {
  await expect(service.list({ ...admin, role: "STUDENT" }, {})).rejects.toThrow("Administrator");
  await expect(service.create({ ...admin, authVersion: 99 }, { subjectId: bankSubject, topicId, visibility: "PRACTICE", content })).rejects.toThrow("sign in again");
  await expect(service.create(admin, { subjectId, topicId, visibility: "PRACTICE", content })).rejects.toThrow("active topic");
  const results = await Promise.allSettled([create(" duplicate"), create(" duplicate")]); expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
  expect(await db.question.count({ where: { subjectId: bankSubject } })).toBe(1);
 }, 60000);
 it("requires approval, preserves assigned versions on edit, and filters the latest revision", async () => {
  const { id } = await create(" version"); let detail = await service.detail(admin, id); const old = detail.latest.id;
  await expect(service.update(admin, id, { action: "publish", expectedVersionId: old })).rejects.toThrow("Approve");
  await service.update(admin, id, { action: "approve", expectedVersionId: old }); await service.update(admin, id, { action: "publish", expectedVersionId: old });
  const student = await newStudent();
  const attempt = await db.$transaction(async tx => {
    const row = await tx.attempt.create({ data: { studentId: student.id, kind: "PRACTICE", practiceSubjectId: bankSubject, mode: "SEQUENTIAL", programmeIdAtStart: programmeId, universityAtStart: "Synthetic university", semesterAtStart: 1, assignedCount: 1, policyVersion: "test", policySnapshot: {} } });
    await tx.attemptItem.create({ data: { attemptId: row.id, position: 1, questionId: id, questionVersionId: old, subjectIdAtStart: bankSubject } }); return row;
  });
  await service.update(admin, id, { action: "edit", expectedVersionId: old, content: { ...content, stem: "Changed current stem", difficulty: "HARD" } }); detail = await service.detail(admin, id);
  expect(detail.currentPublishedVersionId).toBe(old); expect(detail.latest.reviewStatus).toBe("DRAFT"); expect(detail.usage.attempts).toBe(1);
  expect((await db.attemptItem.findFirstOrThrow({ where: { attemptId: attempt.id } })).questionVersionId).toBe(old);
  await expect(db.questionVersion.update({ where: { id: old }, data: { correctOption: "D" } })).rejects.toThrow();
  const filtered = await service.list(admin, { subjectId: bankSubject, difficulty: "HARD", search: "Changed current" }); expect(filtered.items.map(q => q.id)).toContain(id);
  expect((await service.list(admin, { subjectId: bankSubject, difficulty: "EASY", search: "Changed current" })).items).toHaveLength(0);
  expect((await service.history(admin, id, { limit: 1 })).total).toBe(2);
 }, 120000);
 it("serializes competing edits, archives independently and restores to an unapproved draft", async () => {
  const { id } = await create(" lifecycle"); const detail = await service.detail(admin, id);
  const outcomes = await Promise.allSettled([1, 2].map(n => service.update(admin, id, { action: "edit", expectedVersionId: detail.latest.id, content: { ...content, stem: "Concurrent draft " + n } })));
  expect(outcomes.filter(r => r.status === "fulfilled")).toHaveLength(1);
  const next = await service.detail(admin, id);
  await service.update(admin, id, { action: "approve", expectedVersionId: next.latest.id }); await service.update(admin, id, { action: "publish", expectedVersionId: next.latest.id });
  const sequence = (await service.detail(admin, id)).practiceSequence;
  await service.update(admin, id, { action: "archive", expectedVersionId: next.latest.id });
  await expect(service.update(admin, id, { action: "publish", expectedVersionId: next.latest.id })).rejects.toThrow("Restore");
  await service.update(admin, id, { action: "restore", expectedVersionId: next.latest.id });
  const restored = await service.detail(admin, id); expect(restored.status).toBe("DRAFT"); expect(restored.latest.reviewStatus).toBe("DRAFT"); expect(restored.currentPublishedVersionId).toBeNull(); expect(restored.practiceSequence).toBe(sequence);
  expect((await db.subject.findUniqueOrThrow({ where: { id: bankSubject } })).practiceEnabled).toBe(false);
  expect(await db.auditLog.count({ where: { entityId: id } })).toBe(6);
 }, 120000);
 it("bulk publishes matching versions once, skips changed questions and preserves practice settings", async () => {
  const practice = await create(" bulk practice");
  const mock = await create(" bulk mock", "MOCK_ONLY");
  const stale = await create(" bulk stale");
  const unrelated = await create(" outside selection");
  const preview = await service.previewPublishAll(admin, { subjectId: bankSubject, search: " bulk" });
  expect(preview.items.map(row => row.id).sort()).toEqual([practice.id, mock.id, stale.id].sort());
  const staleVersion = preview.items.find(row => row.id === stale.id)!.versionId;
  await service.update(admin, stale.id, { action: "edit", expectedVersionId: staleVersion, content: { ...content, stem: "Edited after bulk preview" } });
  const input = { reviewed: true, questions: preview.items };
  await expect(service.publishBatch({ ...admin, role: "STUDENT" }, input)).rejects.toThrow("Administrator");
  expect(await service.publishBatch(admin, input)).toEqual({ published: 2, alreadyPublished: 0, skipped: 1 });
  expect(await service.publishBatch(admin, input)).toEqual({ published: 0, alreadyPublished: 2, skipped: 1 });
  const [practiceDetail, mockDetail, staleDetail, unrelatedDetail] = await Promise.all(
    [practice, mock, stale, unrelated].map(row => service.detail(admin, row.id)),
  );
  expect(practiceDetail).toMatchObject({ status: "PUBLISHED", practiceSequence: expect.any(Number), latest: { reviewStatus: "APPROVED" } });
  expect(mockDetail).toMatchObject({ status: "PUBLISHED", practiceSequence: null, latest: { reviewStatus: "APPROVED" } });
  expect(staleDetail.status).toBe("DRAFT");
  expect(unrelatedDetail.status).toBe("DRAFT");
  expect((await db.subject.findUniqueOrThrow({ where: { id: bankSubject } })).practiceEnabled).toBe(false);
  expect(await db.auditLog.count({ where: { entityId: practice.id, action: "questions.publish" } })).toBe(1);
 }, 120000);
 it("keeps mock-only questions out of practice sequencing and blocks archived parents", async () => {
  const { id } = await create(" mock-only", "MOCK_ONLY"); const version = (await service.detail(admin, id)).latest.id;
  await service.update(admin, id, { action: "approve", expectedVersionId: version }); await service.update(admin, id, { action: "publish", expectedVersionId: version });
  expect((await service.detail(admin, id)).practiceSequence).toBeNull();
  await db.subject.update({ where: { id: bankSubject }, data: { lifecycle: "ARCHIVED", archivedAt: new Date(), practiceEnabled: false } });
  await expect(create(" blocked")).rejects.toThrow("Restore"); await expect(service.update(admin, id, { action: "edit", expectedVersionId: version, content })).rejects.toThrow("Restore");
  await service.update(admin, id, { action: "archive", expectedVersionId: version });
 }, 60000);
});

describe("account services", () => {
 const password="Synthetic account password 123!";
 const delivered: AccountMail[]=[];
 const secret="test-only-secret-".repeat(4);
 const service=createAuthService({db,secret,schema,appUrl:"http://localhost:3100",registrationEnabled:true,mail:{ready:true,async send(message){delivered.push(message);}}});
 function signupData(email=randomUUID()+"@example.invalid") {return {name:"Synthetic account",email,password,confirmPassword:password};}
 function latestToken(email:string,purpose:AccountMail["purpose"]) {const message=delivered.filter(m=>m.to===email&&m.purpose===purpose).at(-1)!;return new URLSearchParams(new URL(message.url).hash.slice(1)).get("token")!;}
 async function verifiedAccount() {
  const data=signupData();await service.signup(data);await service.consumeToken({token:latestToken(data.email,"VERIFY_EMAIL")},"VERIFY_EMAIL");
  const user=await service.authenticate({email:data.email,password});expect(user).not.toBeNull();return {data,user:user!,principal:user! as Principal};
 }
 it("creates only students, keeps tokens hashed and blocks login before verification",async()=>{
  const data=signupData();await expect(service.signup({...data,role:"ADMIN"})).rejects.toThrow();
  expect(await service.signup(data)).toEqual(requestAcknowledgement);
  const user=await db.user.findUniqueOrThrow({where:{email:data.email}});expect(user.role).toBe("STUDENT");expect(user.passwordHash).not.toBe(password);
  expect(await db.studentProfile.findUnique({where:{userId:user.id}})).toBeNull();
  const token=latestToken(data.email,"VERIFY_EMAIL");expect((await db.authToken.findFirstOrThrow({where:{userId:user.id}})).tokenHash).not.toBe(token);
  expect(await service.authenticate({email:data.email,password})).toBeNull();
  await service.consumeToken({token},"VERIFY_EMAIL");
  await expect(service.consumeToken({token},"VERIFY_EMAIL")).rejects.toThrow("already been used");
  expect(await service.authenticate({email:data.email,password})).not.toBeNull();
 });
 it("accepts one parallel verification and rejects expired tokens",async()=>{
  const data=signupData();await service.signup(data);const token=latestToken(data.email,"VERIFY_EMAIL");
  const outcomes=await Promise.allSettled([service.consumeToken({token},"VERIFY_EMAIL"),service.consumeToken({token},"VERIFY_EMAIL")]);
  expect(outcomes.filter(v=>v.status==="fulfilled")).toHaveLength(1);
  const other=signupData();await service.signup(other);const expired=latestToken(other.email,"VERIFY_EMAIL");
  const user=await db.user.findUniqueOrThrow({where:{email:other.email}});
  await db.authToken.updateMany({where:{userId:user.id},data:{createdAt:new Date(Date.now()-10000),expiresAt:new Date(Date.now()-1000)}});
  await expect(service.consumeToken({token:expired},"VERIFY_EMAIL")).rejects.toThrow("expired");
 });
 it("keeps recovery acknowledgments generic and revokes the old password/session version",async()=>{
  const {data,user}=await verifiedAccount();
  const missing=await service.requestEmail({email:randomUUID()+"@example.invalid"},"RESET_PASSWORD");
  expect(await service.requestEmail({email:data.email},"RESET_PASSWORD")).toEqual(missing);
  const token=latestToken(data.email,"RESET_PASSWORD");const next="A different synthetic password 456!";
  await expect(service.consumeToken({token},"VERIFY_EMAIL")).rejects.toThrow();
  await service.consumeToken({token,password:next,confirmPassword:next},"RESET_PASSWORD");
  expect(await service.authenticate({email:data.email,password})).toBeNull();
  expect((await service.authenticate({email:data.email,password:next}))!.authVersion).toBe(user.authVersion+1);
  await expect(service.getProfile(user as Principal)).rejects.toThrow("sign in again");
  await expect(service.consumeToken({token,password:next,confirmPassword:next},"RESET_PASSWORD")).rejects.toThrow();
 });
 it("changes only the principal profile and blocks privilege fields",async()=>{
  const {principal}=await verifiedAccount();
  await expect(service.updateProfile(principal,{name:"Updated Student",university:"University",programmeId,semester:2,role:"ADMIN"})).rejects.toThrow();
  await service.updateProfile(principal,{name:"Updated Student",university:"University",programmeId,semester:2});
  const result=await service.getProfile(principal);expect(result.name).toBe("Updated Student");expect(result.role).toBe("STUDENT");expect(result.profile?.semester).toBe(2);
  expect(result).not.toHaveProperty("passwordHash");expect(result).not.toHaveProperty("authToken_user");
 });
 it("requires current password and invalidates the old principal after change",async()=>{
  const {principal}=await verifiedAccount();const next="Changed password test 456!";
  await expect(service.changePassword(principal,{currentPassword:"wrong",password:next,confirmPassword:next})).rejects.toThrow("incorrect");
  await service.changePassword(principal,{currentPassword:password,password:next,confirmPassword:next});
  await expect(service.getProfile(principal)).rejects.toThrow("sign in again");
 });
 it("restricts account status changes to admins and revokes sessions across reactivation",async()=>{
  const {principal,data}=await verifiedAccount();
  await expect(service.setStudentStatus(principal,principal.id,{status:"DISABLED",expectedAuthVersion:0})).rejects.toThrow("Administrator");
  const admin=await db.user.create({data:{email:randomUUID()+"@example.invalid",name:"Synthetic admin",role:"ADMIN",emailVerified:new Date(),passwordHash:await hashPassword(password)}});
  await service.setStudentStatus(admin as Principal,principal.id,{status:"DISABLED",expectedAuthVersion:0});
  expect(await service.authenticate({email:data.email,password})).toBeNull();
  await expect(service.getProfile(principal)).rejects.toThrow();
  await expect(service.setStudentStatus(admin as Principal,principal.id,{status:"ACTIVE",expectedAuthVersion:0})).rejects.toThrow("changed");
  await service.setStudentStatus(admin as Principal,principal.id,{status:"ACTIVE",expectedAuthVersion:1});
  await expect(service.getProfile(principal)).rejects.toThrow();
  expect((await service.authenticate({email:data.email,password}))!.authVersion).toBe(2);
 },60000);
 it("enforces rate limits atomically across parallel callers without storing email/IP",async()=>{
  const identity=randomUUID()+"@example.invalid";
  const outcomes=await Promise.allSettled(Array.from({length:6},()=>service.limit("parallel-test",identity,3,900)));
  expect(outcomes.filter(v=>v.status==="fulfilled")).toHaveLength(3);
  const rows=await db.rateLimitBucket.findMany();expect(rows.every(r=>/^[a-f0-9]{64}$/.test(r.key))).toBe(true);
 });
 it("keeps registration closed without mail and never claims failed email was sent",async()=>{
  const closed=createAuthService({db,secret,schema,appUrl:"http://localhost",registrationEnabled:true,mail:{ready:false,async send(){throw Error("no transport");}}});
  expect((await closed.publicInfo()).registrationEnabled).toBe(false);await expect(closed.signup(signupData())).rejects.toThrow("unavailable");
  const failing=createAuthService({db,secret,schema,appUrl:"http://localhost",registrationEnabled:true,mail:{ready:true,async send(){throw Error("synthetic mail failure");}}});
  const data=signupData();expect(await failing.signup(data)).toEqual(requestAcknowledgement);
  const user=await db.user.findUniqueOrThrow({where:{email:data.email}});
  expect(await db.authToken.count({where:{userId:user.id,consumedAt:null}})).toBe(0);
 });
});
