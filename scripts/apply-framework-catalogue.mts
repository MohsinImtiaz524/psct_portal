import "dotenv/config";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import { PrismaNeon } from "@prisma/adapter-neon";
import { parseServerEnv } from "../src/lib/server/env.ts";
type Catalogue = { source: { fileName: string; sha256: string }; programmes: { code: string; name: string; core: string[]; domain: string[] }[]; subjects: { code: string; name: string; sourcePages: number[]; topics: { code: string; name: string }[] }[] };
if (process.env.NODE_ENV === "production" || !process.argv.includes("--confirmed-development")) throw Error("Requires --confirmed-development; never production.");
const catalogue = JSON.parse(readFileSync("prisma/catalogues/nsct-2027.json", "utf8")) as Catalogue;
const env = parseServerEnv(process.env);
const db = new PrismaClient({ adapter: new PrismaNeon({ connectionString: env.DATABASE_URL, max: 2, connectionTimeoutMillis: 30000 }, { schema: env.DATABASE_SCHEMA }) });
const apply = process.argv.includes("--apply");
try {
  const admin = await db.user.findFirst({ where: { role: "ADMIN", status: "ACTIVE", emailVerified: { not: null } }, select: { id: true }, orderBy: { id: "asc" } });
  if (!admin) throw Error("An active verified administrator is required.");
  const [programmes, subjects, topics, mappings] = await Promise.all([db.programme.findMany(), db.subject.findMany(), db.topic.findMany(), db.programmeSubject.findMany()]);
  const targetProgrammes = new Set(catalogue.programmes.map(p => p.code)), targetSubjects = new Set(catalogue.subjects.map(s => s.code));
  const programmeMap = new Map(programmes.map(p => [p.code, p.id])), subjectMap = new Map(subjects.map(s => [s.code, s.id]));
  catalogue.programmes.forEach(p => { if (!programmeMap.has(p.code)) programmeMap.set(p.code, randomUUID()); });
  catalogue.subjects.forEach(s => { if (!subjectMap.has(s.code)) subjectMap.set(s.code, randomUUID()); });
  const oldProgrammes = programmes.filter(p => !targetProgrammes.has(p.code) && p.lifecycle === "ACTIVE");
  const oldSubjects = subjects.filter(s => !targetSubjects.has(s.code) && s.lifecycle === "ACTIVE");
  const topicKeys = new Set(catalogue.subjects.flatMap(s => s.topics.map(t => `${subjectMap.get(s.code)}:${t.code}`)));
  const oldTopics = topics.filter(t => !topicKeys.has(`${t.subjectId}:${t.code}`) && t.lifecycle === "ACTIVE");
  const summary = { programmes: catalogue.programmes.length, subjects: catalogue.subjects.length, topics: catalogue.subjects.reduce((n, s) => n + s.topics.length, 0), mappings: 130, archivedProgrammes: oldProgrammes.map(p => p.code), archivedSubjects: oldSubjects.map(s => s.code), archivedTopics: oldTopics.map(t => t.code) };
  console.log(JSON.stringify({ mode: apply ? "apply" : "plan", ...summary }, null, 2));
  if (apply) {
    mkdirSync("tmp/catalogue-backups", { recursive: true });
    const backup = `tmp/catalogue-backups/before-nsct-2027-${Date.now()}.json`;
    writeFileSync(backup, JSON.stringify({ createdAt: new Date().toISOString(), schema: env.DATABASE_SCHEMA, programmes, subjects, topics, mappings }, null, 2));
    // Single transaction: previous identities/content/history remain referenced, no hard deletions.
    await db.$transaction(async tx => {
      const actor = await tx.user.findUnique({ where: { id: admin.id }, select: { role: true, status: true } });
      if (actor?.role !== "ADMIN" || actor.status !== "ACTIVE") throw Error("Administrator status changed.");
      await tx.programme.createMany({ data: catalogue.programmes.filter(p => !programmes.some(row => row.code === p.code)).map(p => ({ id: programmeMap.get(p.code)!, code: p.code, name: p.name })), skipDuplicates: false });
      await tx.subject.createMany({ data: catalogue.subjects.filter(s => !subjects.some(row => row.code === s.code)).map(s => ({ id: subjectMap.get(s.code)!, code: s.code, name: s.name, description: `NSCT 2027 Appendix course; source pages ${s.sourcePages.join(", ")}. Topic headings group the supplied outline.`, practiceEnabled: false })), skipDuplicates: false });
      for (const programme of catalogue.programmes) if (programmes.some(p => p.code === programme.code)) await tx.programme.update({ where: { code: programme.code }, data: { name: programme.name, lifecycle: "ACTIVE" } });
      for (const subject of catalogue.subjects) if (subjects.some(s => s.code === subject.code)) await tx.subject.update({ where: { code: subject.code }, data: { name: subject.name, description: `NSCT 2027 Appendix course; source pages ${subject.sourcePages.join(", ")}. Topic headings group the supplied outline.`, lifecycle: "ACTIVE", archivedAt: null, practiceEnabled: false, configRevision: { increment: 1 } } });
      if (oldProgrammes.length) await tx.programme.updateMany({ where: { id: { in: oldProgrammes.map(p => p.id) } }, data: { lifecycle: "ARCHIVED" } });
      if (oldSubjects.length) await tx.subject.updateMany({ where: { id: { in: oldSubjects.map(s => s.id) } }, data: { lifecycle: "ARCHIVED", archivedAt: new Date(), practiceEnabled: false, configRevision: { increment: 1 } } });
      if (oldTopics.length) await tx.topic.updateMany({ where: { id: { in: oldTopics.map(t => t.id) } }, data: { lifecycle: "ARCHIVED" } });
      const desiredTopics = catalogue.subjects.flatMap(s => s.topics.map(t => ({ subjectId: subjectMap.get(s.code)!, code: t.code, name: t.name })));
      const existingTopics = new Map(topics.map(t => [`${t.subjectId}:${t.code}`, t]));
      await tx.topic.createMany({ data: desiredTopics.filter(t => !existingTopics.has(`${t.subjectId}:${t.code}`)) });
      for (const topic of desiredTopics) { const existing = existingTopics.get(`${topic.subjectId}:${topic.code}`); if (existing && (existing.name !== topic.name || existing.lifecycle !== "ACTIVE")) await tx.topic.update({ where: { id: existing.id }, data: { name: topic.name, lifecycle: "ACTIVE" } }); }
      const desiredMappings = catalogue.programmes.flatMap(p => [...p.core.map((code, index) => ({ programmeId: programmeMap.get(p.code)!, subjectId: subjectMap.get(code)!, kind: "CORE" as const, displayOrder: index })), ...p.domain.map((code, index) => ({ programmeId: programmeMap.get(p.code)!, subjectId: subjectMap.get(code)!, kind: "DOMAIN" as const, displayOrder: 10 + index }))]);
      // Replace only current mappings of framework programmes; historical attempts have their own snapshots.
      await tx.programmeSubject.deleteMany({ where: { programmeId: { in: catalogue.programmes.map(p => programmeMap.get(p.code)!) } } });
      await tx.programmeSubject.createMany({ data: desiredMappings });
      await tx.auditLog.create({ data: { actorId: admin.id, action: "taxonomy.apply_framework_catalogue", entityType: "catalogue", entityId: "nsct-2027", outcome: "success", requestId: randomUUID(), metadata: { sourceSha256: catalogue.source.sha256, ...summary, backup } } });
    }, { timeout: 30000, maxWait: 10000 });
    const [activeProgrammes, activeSubjects, activeTopics, activeMappings] = await Promise.all([db.programme.count({ where: { lifecycle: "ACTIVE" } }), db.subject.count({ where: { lifecycle: "ACTIVE" } }), db.topic.count({ where: { lifecycle: "ACTIVE", subject: { lifecycle: "ACTIVE" } } }), db.programmeSubject.count({ where: { programme: { lifecycle: "ACTIVE" }, subject: { lifecycle: "ACTIVE" } } })]);
    console.log(JSON.stringify({ applied: true, activeProgrammes, activeSubjects, activeTopics, activeMappings, backup }));
  }
} catch (error) { console.error(error instanceof Error && !/postgres|password|connection|prisma|query/i.test(error.message) ? error.message : "Catalogue operation failed; private configuration not logged."); process.exitCode = 1; }
finally { await db.$disconnect(); }
