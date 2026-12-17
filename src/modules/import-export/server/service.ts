import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import type { Principal } from "@/modules/auth/contracts";
import { tableIdentifier } from "@/modules/auth/server/rate-limit";
import { DomainError } from "@/lib/server/errors";
import { contentHash } from "@/modules/questions/server/content";
import { createQuestionService } from "@/modules/questions/server/service";
import { questionListSchema } from "@/modules/questions/contracts";
import { MAX_ROWS, confirmSchema, importRowSchema, uploadSchema, type CanonicalRow } from "../contracts";
import { parseFile, sample, serialize } from "./formats";
const digestOf = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const unavailable = () => new DomainError("NOT_FOUND", "This import is unavailable.", 404);
const wire = <T>(value: T): T => JSON.parse(JSON.stringify(value));
type Classified = { rowNo: number; canonical: CanonicalRow | null; hash: string; state: "VALID" | "INVALID" | "DUPLICATE"; errors: string[] };
export function createTransferService(db: PrismaClient, schema = "public") {
  async function authorize(principal: Principal, tx: Prisma.TransactionClient = db, lock = false) {
    if (principal.role !== "ADMIN") throw new DomainError("FORBIDDEN", "Administrator access is required.", 403);
    if (lock) await tx.$queryRaw`SELECT id FROM ${tableIdentifier(schema, "users")} WHERE id=${principal.id}::uuid FOR UPDATE`;
    const user = await tx.user.findUnique({ where: { id: principal.id }, select: { role: true, status: true, authVersion: true, emailVerified: true } });
    if (!user || user.role !== "ADMIN" || user.status !== "ACTIVE" || !user.emailVerified || user.authVersion !== principal.authVersion) throw new DomainError("UNAUTHENTICATED", "Please sign in again.", 401);
  }
  async function classify(tx: Prisma.TransactionClient, subjectId: string, rawRows: unknown[]): Promise<Classified[]> {
    const result: Classified[] = rawRows.map((raw, index) => {
      const parsed = importRowSchema.safeParse(raw);
      return parsed.success ? { rowNo: index + 1, canonical: parsed.data, hash: contentHash(parsed.data), state: "VALID", errors: [] } : { rowNo: index + 1, canonical: null, hash: digestOf(raw), state: "INVALID", errors: parsed.error.issues.slice(0, 20).map(i => `${i.path.join(".")}: ${i.message}`) };
    });
    const valid = result.flatMap(row => row.canonical ? [row.canonical] : []);
    const [topics, existing, hashes] = await Promise.all([
      tx.topic.findMany({ where: { subjectId, code: { in: valid.map(r => r.topicCode) }, lifecycle: "ACTIVE" }, select: { id: true, code: true } }),
      tx.question.findMany({ where: { OR: valid.map(r => ({ sourceNamespace: r.sourceNamespace, externalId: r.externalId })) }, select: { sourceNamespace: true, externalId: true, subjectId: true } }),
      tx.questionVersion.findMany({ where: { contentHash: { in: result.filter(r => r.canonical).map(r => r.hash) }, question: { subjectId } }, select: { contentHash: true }, distinct: ["contentHash"] }),
    ]);
    const topicCodes = new Set(topics.map(t => t.code)), known = new Map(existing.map(q => [JSON.stringify([q.sourceNamespace, q.externalId]), q.subjectId]));
    const knownHashes = new Set(hashes.map(v => v.contentHash)), seenKeys = new Set<string>(), seenHashes = new Set<string>();
    for (const row of result) {
      if (!row.canonical) continue; const key = JSON.stringify([row.canonical.sourceNamespace, row.canonical.externalId]);
      if (!topicCodes.has(row.canonical.topicCode)) { row.state = "INVALID"; row.errors.push("topicCode: choose an active topic belonging to the selected subject."); }
      if (known.has(key) && known.get(key) !== subjectId) { row.state = "INVALID"; row.errors.push("externalId: this namespace/ID belongs to another subject."); }
      if (row.state === "VALID" && (known.has(key) || knownHashes.has(row.hash) || seenKeys.has(key) || seenHashes.has(row.hash))) { row.state = "DUPLICATE"; row.errors.push("Existing or repeated source identity/content; no existing question will be overwritten."); }
      if (row.state === "VALID") { seenKeys.add(key); seenHashes.add(row.hash); }
    }
    return result;
  }
  async function audit(tx: Prisma.TransactionClient, principal: Principal, action: string, id: string, count: number) {
    await tx.auditLog.create({ data: { actorId: principal.id, action: `transfer.${action}`, entityType: "import_jobs", entityId: id, outcome: "success", requestId: randomUUID(), metadata: { count } } });
  }
  const service = {
    async preview(principal: Principal, raw: unknown) {
      await authorize(principal); const input = uploadSchema.parse(raw);
      const bytes = Buffer.from(input.base64, "base64"), rows = await parseFile(bytes, input.format, input.fileName);
      return db.$transaction(async tx => {
        await authorize(principal, tx, true);
        await tx.$queryRaw`SELECT id FROM ${tableIdentifier(schema, "subjects")} WHERE id=${input.subjectId}::uuid FOR UPDATE`;
        const subject = await tx.subject.findUnique({ where: { id: input.subjectId }, select: { lifecycle: true, configRevision: true } });
        if (!subject || subject.lifecycle !== "ACTIVE") throw new DomainError("ARCHIVED", "Choose an active subject.", 409);
        const classified = await classify(tx, input.subjectId, rows);
        const stored = classified.map(row => ({ rowNo: row.rowNo, canonical: row.canonical, hash: row.hash, state: row.state, errors: row.errors }));
        const digest = digestOf({ actorId: principal.id, subjectId: input.subjectId, policy: input.policy, rows: stored });
        const job = await tx.importJob.create({ data: { actorId: principal.id, dataset: "PRACTICE_QUESTIONS", targetSubjectId: input.subjectId, targetRevision: subject.configRevision, fileFormat: input.format, policy: input.policy, contentDigest: digest, totalCount: rows.length, validCount: classified.filter(r => r.state === "VALID").length, invalidCount: classified.filter(r => r.state === "INVALID").length, skippedCount: classified.filter(r => r.state === "DUPLICATE").length, expiresAt: new Date(Date.now() + 86400000) }, select: { id: true } });
        await tx.importRow.createMany({ data: stored.map(row => ({ jobId: job.id, rowNo: row.rowNo, canonicalJson: (row.canonical || {}) as Prisma.InputJsonValue, normalizedHash: row.hash, state: row.state, errorsJson: row.errors })) });
        await audit(tx, principal, "preview", job.id, rows.length); return job;
      }, { timeout: 20000, maxWait: 10000 });
    },
    async history(principal: Principal, pageValue: unknown) {
      await authorize(principal); const page = z.coerce.number().int().min(1).max(10000).parse(pageValue || 1);
      const where = { actorId: principal.id, dataset: "PRACTICE_QUESTIONS" as const };
      const [items, total] = await Promise.all([db.importJob.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * 20, take: 20, select: { id: true, status: true, policy: true, totalCount: true, validCount: true, invalidCount: true, committedCount: true, skippedCount: true, contentDigest: true, expiresAt: true, createdAt: true, targetSubject: { select: { name: true } } } }), db.importJob.count({ where })]);
      return wire({ items: items.map(({ targetSubject, ...item }) => ({ ...item, subjectName: targetSubject?.name || "Subject" })), total, page, limit: 20 });
    },
    async detail(principal: Principal, id: string) {
      await authorize(principal);
      const job = await db.importJob.findFirst({ where: { id, actorId: principal.id, dataset: "PRACTICE_QUESTIONS" }, select: { id: true, status: true, policy: true, totalCount: true, validCount: true, invalidCount: true, committedCount: true, skippedCount: true, contentDigest: true, expiresAt: true, createdAt: true, targetSubject: { select: { name: true } }, importRow_job: { orderBy: { rowNo: "asc" }, take: MAX_ROWS, select: { rowNo: true, state: true, errorsJson: true, canonicalJson: true } } } });
      if (!job) throw unavailable(); const { targetSubject, importRow_job, ...item } = job;
      return wire({ ...item, subjectName: targetSubject?.name || "Subject", rows: importRow_job.map(row => { const canonical = row.canonicalJson as Record<string, unknown>; return { rowNo: row.rowNo, state: row.state, errors: row.errorsJson as string[], externalId: String(canonical.externalId || ""), stem: String(canonical.stem || "").slice(0, 200) }; }) });
    },
    async commit(principal: Principal, id: string, raw: unknown) {
      await authorize(principal); const input = confirmSchema.parse(raw);
      const identity = await db.importJob.findFirst({ where: { id, actorId: principal.id, dataset: "PRACTICE_QUESTIONS" }, select: { targetSubjectId: true } }); if (!identity?.targetSubjectId) throw unavailable();
      try { return await db.$transaction(async tx => {
        await authorize(principal, tx, true);
        await tx.$queryRaw`SELECT id FROM ${tableIdentifier(schema, "subjects")} WHERE id=${identity.targetSubjectId}::uuid FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM ${tableIdentifier(schema, "import_jobs")} WHERE id=${id}::uuid FOR UPDATE`;
        const job = await tx.importJob.findFirst({ where: { id, actorId: principal.id }, include: { importRow_job: { orderBy: { rowNo: "asc" }, take: MAX_ROWS } } });
        if (!job || job.contentDigest !== input.digest) throw new DomainError("CONFLICT", "Preview does not match this confirmation.", 409);
        if (job.status === "COMPLETED") return { id, committedCount: job.committedCount, published: false };
        if (job.status !== "PREVIEW" || !job.expiresAt || job.expiresAt.getTime() <= Date.now()) throw new DomainError("EXPIRED", "Preview expired or was cancelled. Upload the file again.", 409);
        const subject = await tx.subject.findUnique({ where: { id: identity.targetSubjectId! }, select: { lifecycle: true, configRevision: true, nextSequence: true } });
        if (!subject || subject.lifecycle !== "ACTIVE" || subject.configRevision !== job.targetRevision) throw new DomainError("CONFLICT", "Academic structure changed. Upload again for a fresh preview.", 409);
        if (job.invalidCount > 0 || job.importRow_job.some(r => r.state === "INVALID")) throw new DomainError("INVALID_ROWS", "Fix invalid rows and upload again. Nothing was imported.", 422);
        const rows = job.importRow_job.map(r => importRowSchema.parse(r.canonicalJson));
        const checked = await classify(tx, identity.targetSubjectId!, rows);
        if (checked.some(r => r.state === "INVALID") || job.policy === "REJECT" && checked.some(r => r.state === "DUPLICATE")) throw new DomainError("CONFLICT", "Rows are invalid or duplicated. Nothing was imported. Correct the file or preview with Skip duplicates.", 409);
        const topics = await tx.topic.findMany({ where: { subjectId: identity.targetSubjectId!, code: { in: rows.map(r => r.topicCode) }, lifecycle: "ACTIVE" }, select: { id: true, code: true } }); const topicIds = new Map(topics.map(t => [t.code, t.id]));
        const accepted = checked.filter(r => r.state === "VALID").map(r => ({ ...r, questionId: randomUUID(), versionId: randomUUID() }));
        if (accepted.length) {
          const publishAll = Boolean(input.publish);
          let nextSeq = 0;
          if (publishAll) {
            const previous = await tx.question.aggregate({ where: { subjectId: identity.targetSubjectId! }, _max: { practiceSequence: true } });
            nextSeq = Math.max(subject.nextSequence, (previous._max.practiceSequence ?? 0) + 1);
            await tx.subject.update({ where: { id: identity.targetSubjectId! }, data: { nextSequence: nextSeq + accepted.length } });
          }
          await tx.question.createMany({ data: accepted.map(r => ({ id: r.questionId, subjectId: identity.targetSubjectId!, topicId: topicIds.get(r.canonical!.topicCode)!, sourceNamespace: r.canonical!.sourceNamespace, externalId: r.canonical!.externalId, createdBy: principal.id, visibility: "PRACTICE" as const })) });
          await tx.questionVersion.createMany({ data: accepted.map(r => { const { sourceNamespace, externalId, topicCode, visibility, ...content } = r.canonical!; void sourceNamespace; void externalId; void topicCode; void visibility; return { id: r.versionId, questionId: r.questionId, versionNo: 1, ...content, contentHash: r.hash, createdBy: principal.id, ...(publishAll ? { reviewStatus: "APPROVED" as const } : {}) }; }) });
          if (publishAll) {
            const publishValues = accepted.map((r, index) => Prisma.sql`(${r.questionId}::uuid,${r.versionId}::uuid,${nextSeq + index}::int)`);
            await tx.$executeRaw`UPDATE ${tableIdentifier(schema, "questions")} q SET status='PUBLISHED',current_published_version_id=v.version_id,practice_sequence=v.seq,updated_at=now() FROM (VALUES ${Prisma.join(publishValues)}) AS v(question_id,version_id,seq) WHERE q.id=v.question_id`;
          }
          const values = accepted.map(r => Prisma.sql`(${id}::uuid,${r.rowNo}::int,${r.versionId}::uuid)`);
          await tx.$executeRaw`UPDATE ${tableIdentifier(schema, "import_rows")} r SET state='COMMITTED',target_question_version_id=v.version_id,updated_at=now() FROM (VALUES ${Prisma.join(values)}) AS v(job_id,row_no,version_id) WHERE r.job_id=v.job_id AND r.row_no=v.row_no`;
        }
        const skipped = checked.filter(r => r.state === "DUPLICATE").map(r => r.rowNo);
        if (skipped.length) await tx.importRow.updateMany({ where: { jobId: id, rowNo: { in: skipped } }, data: { state: "SKIPPED", errorsJson: ["Duplicate skipped; existing content retained."] } });
        await tx.importJob.update({ where: { id }, data: { status: "COMPLETED", committedCount: accepted.length, skippedCount: skipped.length, validCount: accepted.length } });
        await audit(tx, principal, input.publish ? "commit_publish" : "commit", id, accepted.length); return { id, committedCount: accepted.length, published: Boolean(input.publish) };
      }, { timeout: 20000, maxWait: 10000 }); }
      catch (error) { if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new DomainError("CONFLICT", "Another upload used one of these IDs. Nothing was imported. Preview again.", 409); throw error; }
    },
    async cancel(principal: Principal, id: string) {
      return db.$transaction(async tx => { await authorize(principal, tx, true); const result = await tx.importJob.updateMany({ where: { id, actorId: principal.id, status: "PREVIEW" }, data: { status: "CANCELLED" } }); if (!result.count) throw new DomainError("CONFLICT", "This preview is no longer cancellable.", 409); await audit(tx, principal, "cancel", id, 0); return { id }; });
    },
    async file(principal: Principal, kind: "template" | "export" | "errors", format: "JSON" | "EXCEL", filters: Record<string, string>, jobId?: string) {
      await authorize(principal);
      if (kind === "template") return serialize([sample()], format);
      if (kind === "errors") { const job = await service.detail(principal, z.uuid().parse(jobId)); return serialize(job.rows.filter(r => ["INVALID", "DUPLICATE", "SKIPPED", "FAILED"].includes(r.state)), format, true); }
      const parsed = questionListSchema.parse(filters), questions = createQuestionService(db, schema);
      const page = await questions.list(principal, parsed);
      const versions = await db.questionVersion.findMany({ where: { id: { in: page.items.map(q => q.versionId) } }, select: { id: true, stem: true, optionA: true, optionB: true, optionC: true, optionD: true, correctOption: true, explanation: true, difficulty: true, sourceLabel: true, codeLanguage: true, codeText: true, rationaleA: true, rationaleB: true, rationaleC: true, rationaleD: true, cognitiveLevel: true, graduateAttribute: true, competency: true, question: { select: { id: true, sourceNamespace: true, externalId: true, topic: { select: { code: true } } } } } });
      const byId = new Map(versions.map(v => [v.id, v]));
      const rows = page.items.map(q => { const { id, question, ...content } = byId.get(q.versionId)!; void id; return { sourceNamespace: question.sourceNamespace, externalId: question.externalId || question.id, topicCode: question.topic?.code || "", visibility: q.visibility, ...content }; });
      const file = await serialize(rows, format);
      await db.$transaction(async tx => { await authorize(principal, tx, true); const job = await tx.exportJob.create({ data: { actorId: principal.id, dataset: "PRACTICE_QUESTIONS", fileFormat: format, canonicalFilters: parsed, status: "COMPLETED", processedCount: rows.length, expiresAt: new Date(Date.now() + 3600000) }, select: { id: true } }); await audit(tx, principal, "export", job.id, rows.length); });
      return file;
    },
  };
  return service;
}
