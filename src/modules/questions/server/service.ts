import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import type { Principal } from "@/modules/auth/contracts";
import { tableIdentifier } from "@/modules/auth/server/rate-limit";
import { DomainError } from "@/lib/server/errors";
import { questionActionSchema, questionCreateSchema, questionListSchema, questionPublishBatchSchema, questionPublishPreviewSchema, type QuestionContent, type QuestionPublishPreview, type QuestionPublishResult, type QuestionPublishTarget, type QuestionSummary } from "../contracts";
import { contentHash } from "./content";
const missing = () => new DomainError("NOT_FOUND", "This question is unavailable.", 404);
const conflict = () => new DomainError("CONFLICT", "This question changed. Refresh and review before trying again.", 409);
const versionSelect = { id: true, versionNo: true, stem: true, optionA: true, optionB: true, optionC: true, optionD: true, correctOption: true, explanation: true, difficulty: true, sourceLabel: true, codeLanguage: true, codeText: true, rationaleA: true, rationaleB: true, rationaleC: true, rationaleD: true, cognitiveLevel: true, graduateAttribute: true, competency: true, reviewStatus: true, createdAt: true } as const;
const wire = <T>(value: T): T => JSON.parse(JSON.stringify(value));

export function createQuestionService(db: PrismaClient, schema = "public") {
  const q = tableIdentifier(schema, "questions"), v = tableIdentifier(schema, "question_versions"), s = tableIdentifier(schema, "subjects"), t = tableIdentifier(schema, "topics"), m = tableIdentifier(schema, "programme_subjects");

  function questionSelection(input: z.output<typeof questionPublishPreviewSchema>, extra: Prisma.Sql[] = []) {
    const filters = [Prisma.sql`TRUE`, ...extra];
    if (input.subjectId) filters.push(Prisma.sql`q.subject_id=${input.subjectId}::uuid`);
    if (input.topicId) filters.push(Prisma.sql`q.topic_id=${input.topicId}::uuid`);
    if (input.programmeId) filters.push(Prisma.sql`EXISTS(SELECT 1 FROM ${m} m WHERE m.subject_id=q.subject_id AND m.programme_id=${input.programmeId}::uuid)`);
    if (input.status !== "ALL") filters.push(Prisma.sql`q.status::text=${input.status}`);
    if (input.visibility !== "ALL") filters.push(Prisma.sql`q.visibility::text=${input.visibility}`);
    if (input.review !== "ALL") filters.push(Prisma.sql`v.review_status::text=${input.review}`);
    if (input.difficulty !== "ALL") filters.push(Prisma.sql`v.difficulty::text=${input.difficulty}`);
    // Escape LIKE metacharacters so search remains literal.
    const pattern = (value: string) => "%" + value.replace(/[\\%_]/g, "\\$&") + "%";
    if (input.search) filters.push(Prisma.sql`v.stem ILIKE ${pattern(input.search)}`);
    if (input.source) filters.push(Prisma.sql`v.source_label ILIKE ${pattern(input.source)}`);
    return Prisma.sql`FROM ${q} q JOIN LATERAL (SELECT id, version_no, stem, difficulty, review_status, source_label FROM ${v} WHERE question_id=q.id ORDER BY version_no DESC LIMIT 1) v ON TRUE JOIN ${s} s ON s.id=q.subject_id LEFT JOIN ${t} t ON t.id=q.topic_id WHERE ${Prisma.join(filters, " AND ")}`;
  }
  async function authorize(principal: Principal, tx: Prisma.TransactionClient = db, lock = false) {
    if (principal.role !== "ADMIN") throw new DomainError("FORBIDDEN", "Administrator access is required.", 403);
    if (lock) await tx.$queryRaw`SELECT id FROM ${tableIdentifier(schema, "users")} WHERE id=${principal.id}::uuid FOR UPDATE`;
    const user = await tx.user.findUnique({ where: { id: principal.id }, select: { role: true, status: true, emailVerified: true, authVersion: true } });
    if (!user || user.role !== "ADMIN" || user.status !== "ACTIVE" || !user.emailVerified || user.authVersion !== principal.authVersion) throw new DomainError("UNAUTHENTICATED", "Please sign in again.", 401);
  }
  async function write<T>(principal: Principal, work: (tx: Prisma.TransactionClient) => Promise<T>) {
    return db.$transaction(async tx => { await authorize(principal, tx, true); return work(tx); }, { timeout: 20000, maxWait: 10000 });
  }
  async function subjectLock(tx: Prisma.TransactionClient, subjectId: string) {
    await tx.$queryRaw`SELECT id FROM ${tableIdentifier(schema, "subjects")} WHERE id=${subjectId}::uuid FOR UPDATE`;
    const subject = await tx.subject.findUnique({ where: { id: subjectId }, select: { lifecycle: true, nextSequence: true } });
    if (!subject) throw missing(); return subject;
  }
  async function activeTopic(tx: Prisma.TransactionClient, subjectId: string, topicId: string | null) {
    if (!topicId || !await tx.topic.findFirst({ where: { id: topicId, subjectId, lifecycle: "ACTIVE" }, select: { id: true } })) throw new DomainError("TOPIC_UNAVAILABLE", "Choose an active topic belonging to this subject.", 422);
  }
  async function unique(tx: Prisma.TransactionClient, subjectId: string, content: QuestionContent, except?: string) {
    const hash = contentHash(content);
    if (await tx.questionVersion.findFirst({ where: { contentHash: hash, question: { subjectId, ...(except ? { id: { not: except } } : {}) } }, select: { id: true } })) throw new DomainError("DUPLICATE", "This content already exists in the subject, including its archived versions. Edit the existing question instead.", 409);
    return hash;
  }
  async function audit(tx: Prisma.TransactionClient, principal: Principal, action: string, id: string, versionId: string) {
    await tx.auditLog.create({ data: { actorId: principal.id, action: "questions." + action, entityType: "questions", entityId: id, outcome: "success", requestId: randomUUID(), metadata: { versionId } } });
  }
  return {
    async context(principal: Principal, raw: unknown) {
      await authorize(principal);
      const input = z.object({ subjectId: z.uuid(), topicId: z.uuid() }).strict().parse(raw);
      const topic = await db.topic.findFirst({ where: { id: input.topicId, subjectId: input.subjectId }, select: { id: true, name: true, lifecycle: true, subject: { select: { id: true, name: true, lifecycle: true } } } });
      if (!topic) throw new DomainError("NOT_FOUND", "This topic is unavailable.", 404);
      return topic;
    },
    async list(principal: Principal, raw: unknown) {
      await authorize(principal); const input = questionListSchema.parse(raw);
      const from = questionSelection(input);
      const [items, count] = await Promise.all([
        db.$queryRaw<QuestionSummary[]>`SELECT q.id,q.subject_id AS "subjectId",q.topic_id AS "topicId",s.name AS "subjectName",t.name AS "topicName",left(v.stem,240) AS stem,v.difficulty,q.status,q.visibility,v.review_status AS "reviewStatus",v.version_no AS "versionNo",v.id AS "versionId" ${from} ORDER BY q.created_at DESC,q.id DESC LIMIT ${input.limit} OFFSET ${(input.page - 1) * input.limit}`,
        db.$queryRaw<{ total: bigint }[]>`SELECT count(*) AS total ${from}`,
      ]);
      return { items, total: Number(count[0].total), page: input.page, limit: input.limit };
    },
    async previewPublishAll(principal: Principal, raw: unknown): Promise<QuestionPublishPreview> {
      await authorize(principal);
      const input = questionPublishPreviewSchema.parse(raw);
      const from = questionSelection(input, [
        Prisma.sql`q.status <> 'ARCHIVED' AND s.lifecycle = 'ACTIVE' AND t.lifecycle = 'ACTIVE'`,
        Prisma.sql`v.review_status IN ('DRAFT', 'APPROVED') AND q.current_published_version_id IS DISTINCT FROM v.id`,
        ...(input.after ? [Prisma.sql`q.id > ${input.after}::uuid`] : []),
      ]);
      const pageSize = 1000;
      const rows = await db.$queryRaw<QuestionPublishTarget[]>`SELECT q.id, v.id AS "versionId" ${from} ORDER BY q.id LIMIT ${pageSize + 1}`;
      const items = rows.slice(0, pageSize);
      return { items, next: rows.length > pageSize ? items[pageSize - 1].id : null };
    },
    async publishBatch(principal: Principal, raw: unknown): Promise<QuestionPublishResult> {
      const input = questionPublishBatchSchema.parse(raw);
      const targets = new Map(input.questions.map(item => [item.id, item.versionId]));
      const ids = [...targets.keys()];
      return write(principal, async tx => {
        // Match single-question writes: actor first, then subjects before reading latest revisions.
        const subjects = await tx.$queryRaw<{ id: string; nextSequence: number }[]>`
          SELECT s.id, s.next_sequence AS "nextSequence" FROM ${s} s
          WHERE s.id IN (SELECT q.subject_id FROM ${q} q WHERE q.id IN (${Prisma.join(ids.map(id => Prisma.sql`${id}::uuid`))}))
          ORDER BY s.id FOR UPDATE`;
        const rows = await tx.question.findMany({
          where: { id: { in: ids } },
          orderBy: { id: "asc" },
          select: {
            id: true, subjectId: true, status: true, currentPublishedVersionId: true, visibility: true, practiceSequence: true,
            subject: { select: { lifecycle: true } }, topic: { select: { lifecycle: true } },
            questionVersion_question: { orderBy: { versionNo: "desc" }, take: 1, select: { id: true, reviewStatus: true } },
          },
        });
        let alreadyPublished = 0;
        const ready = rows.flatMap(({ questionVersion_question: [version], ...row }) => {
          if (!version || version.id !== targets.get(row.id) || row.status === "ARCHIVED" ||
              row.subject.lifecycle !== "ACTIVE" || row.topic?.lifecycle !== "ACTIVE" || version.reviewStatus === "REJECTED") return [];
          if (row.currentPublishedVersionId === version.id) { alreadyPublished++; return []; }
          return [{ ...row, version }];
        });
        const result = { published: ready.length, alreadyPublished, skipped: ids.length - ready.length - alreadyPublished };
        if (!ready.length) return result;

        const needsSequence = ready.filter(row => row.visibility === "PRACTICE" && row.practiceSequence === null);
        const counters = new Map<string, number>();
        if (needsSequence.length) {
          const subjectIds = [...new Set(needsSequence.map(row => row.subjectId))];
          const previous = await tx.question.groupBy({
            by: ["subjectId"], where: { subjectId: { in: subjectIds } }, _max: { practiceSequence: true },
          });
          const maximums = new Map(previous.map(row => [row.subjectId, row._max.practiceSequence ?? 0]));
          for (const subject of subjects.filter(row => maximums.has(row.id))) {
            counters.set(subject.id, Math.max(subject.nextSequence, (maximums.get(subject.id) ?? 0) + 1));
          }
        }
        const sequences = new Map<string, number>();
        for (const row of needsSequence) {
          const sequence = counters.get(row.subjectId);
          if (sequence === undefined) throw conflict();
          sequences.set(row.id, sequence);
          counters.set(row.subjectId, sequence + 1);
        }
        const drafts = ready.filter(row => row.version.reviewStatus === "DRAFT");
        if (drafts.length) await tx.questionVersion.updateMany({ where: { id: { in: drafts.map(row => row.version.id) } }, data: { reviewStatus: "APPROVED" } });
        const values = ready.map(row => Prisma.sql`(${row.id}::uuid, ${row.version.id}::uuid, ${sequences.get(row.id) ?? row.practiceSequence}::int)`);
        await tx.$executeRaw`UPDATE ${q} q SET status='PUBLISHED', current_published_version_id=changes.version_id, practice_sequence=changes.sequence, updated_at=now()
          FROM (VALUES ${Prisma.join(values)}) AS changes(id, version_id, sequence) WHERE q.id=changes.id`;
        if (counters.size) {
          const values = [...counters].map(([id, sequence]) => Prisma.sql`(${id}::uuid, ${sequence}::int)`);
          await tx.$executeRaw`UPDATE ${s} s SET next_sequence=changes.sequence, updated_at=now()
            FROM (VALUES ${Prisma.join(values)}) AS changes(id, sequence) WHERE s.id=changes.id`;
        }
        const requestId = randomUUID();
        await tx.auditLog.createMany({ data: ready.map(row => ({
          actorId: principal.id, action: "questions.publish", entityType: "questions", entityId: row.id, outcome: "success",
          requestId, metadata: { versionId: row.version.id, bulk: true, approvedDuringPublication: row.version.reviewStatus === "DRAFT" },
        })) });
        return result;
      });
    },
    async detail(principal: Principal, id: string) {
      await authorize(principal);
      const row = await db.question.findUnique({ where: { id }, select: { id: true, subjectId: true, topicId: true, status: true, visibility: true, practiceSequence: true, currentPublishedVersionId: true, subject: { select: { name: true, lifecycle: true } }, topic: { select: { name: true, lifecycle: true } }, questionVersion_question: { orderBy: { versionNo: "desc" }, take: 1, select: versionSelect }, _count: { select: { attemptItem_question: true, mockVersionQuestion_question: true, mockDraftItem_question: true } } } });
      if (!row || !row.questionVersion_question[0]) throw missing();
      const { questionVersion_question, _count, ...question } = row;
      return wire({ ...question, latest: questionVersion_question[0], usage: { attempts: _count.attemptItem_question, publishedMocks: _count.mockVersionQuestion_question, mockDrafts: _count.mockDraftItem_question } });
    },
    async history(principal: Principal, id: string, raw: unknown) {
      await authorize(principal); const { page, limit } = questionListSchema.parse(raw);
      if (!await db.question.findUnique({ where: { id }, select: { id: true } })) throw missing();
      const [items, total] = await Promise.all([db.questionVersion.findMany({ where: { questionId: id }, orderBy: { versionNo: "desc" }, skip: (page - 1) * limit, take: limit, select: versionSelect }), db.questionVersion.count({ where: { questionId: id } })]);
      return wire({ items, total, page, limit });
    },
    async create(principal: Principal, raw: unknown) {
      const input = questionCreateSchema.parse(raw);
      return write(principal, async tx => {
        const subject = await subjectLock(tx, input.subjectId);
        if (subject.lifecycle !== "ACTIVE") throw new DomainError("ARCHIVED", "Restore this subject before adding questions.", 409);
        await activeTopic(tx, input.subjectId, input.topicId);
        const hash = await unique(tx, input.subjectId, input.content);
        const question = await tx.question.create({ data: { subjectId: input.subjectId, topicId: input.topicId, visibility: input.visibility, sourceNamespace: "manual", createdBy: principal.id }, select: { id: true } });
        const version = await tx.questionVersion.create({ data: { ...input.content, contentHash: hash, questionId: question.id, versionNo: 1, createdBy: principal.id }, select: { id: true } });
        await audit(tx, principal, "create", question.id, version.id); return question;
      });
    },
    async update(principal: Principal, id: string, raw: unknown) {
      const input = questionActionSchema.parse(raw);
      // Parent identity never changes through this module. Re-read after ordered locks.
      if (principal.role !== "ADMIN") throw new DomainError("FORBIDDEN", "Administrator access is required.", 403);
      const identity = await db.question.findUnique({ where: { id }, select: { subjectId: true } }); if (!identity) throw missing();
      return write(principal, async tx => {
        const subject = await subjectLock(tx, identity.subjectId);
        await tx.$queryRaw`SELECT id FROM ${tableIdentifier(schema, "questions")} WHERE id=${id}::uuid FOR UPDATE`;
        const question = await tx.question.findUnique({ where: { id }, select: { subjectId: true, topicId: true, status: true, visibility: true, practiceSequence: true, currentPublishedVersionId: true } });
        if (!question || question.subjectId !== identity.subjectId) throw missing();
        const latest = await tx.questionVersion.findFirst({ where: { questionId: id }, orderBy: { versionNo: "desc" } }); if (!latest) throw missing();
        if (latest.id !== input.expectedVersionId) throw conflict();
        if (input.action === "archive" && question.status === "ARCHIVED") return { id };
        if (input.action !== "archive" && subject.lifecycle !== "ACTIVE") throw new DomainError("ARCHIVED", "Restore this subject before changing its questions.", 409);
        if (question.status === "ARCHIVED" && input.action !== "restore") throw new DomainError("ARCHIVED", "Restore the question before changing it.", 409);
        let versionId = latest.id;
        if (input.action === "edit" || input.action === "restore") {
          if (input.action === "restore" && question.status !== "ARCHIVED") throw conflict();
          await activeTopic(tx, question.subjectId, question.topicId);
          const content = input.action === "edit" ? input.content : Object.fromEntries(Object.keys(versionSelect).filter(key => !["id", "versionNo", "reviewStatus", "createdAt"].includes(key)).map(key => [key, latest[key as keyof typeof latest] ?? ""])) as QuestionContent;
          const hash = await unique(tx, question.subjectId, content, id);
          const version = await tx.questionVersion.create({ data: { ...content, questionId: id, versionNo: latest.versionNo + 1, contentHash: hash, reviewStatus: "DRAFT", createdBy: principal.id }, select: { id: true } }); versionId = version.id;
          if (input.action === "restore") await tx.question.update({ where: { id }, data: { status: "DRAFT", currentPublishedVersionId: null } });
        } else if (input.action === "approve") {
          if (latest.reviewStatus === "APPROVED") return { id };
          await activeTopic(tx, question.subjectId, question.topicId);
          await tx.questionVersion.update({ where: { id: latest.id }, data: { reviewStatus: "APPROVED" } });
        } else if (input.action === "publish") {
          await activeTopic(tx, question.subjectId, question.topicId);
          if (latest.reviewStatus !== "APPROVED") throw new DomainError("REVIEW_REQUIRED", "Approve this version before publishing.", 409);
          if (question.status === "PUBLISHED" && question.currentPublishedVersionId === latest.id) return { id };
          let sequence = question.practiceSequence;
          if (question.visibility === "PRACTICE" && sequence === null) {
            const previous = await tx.question.aggregate({ where: { subjectId: question.subjectId }, _max: { practiceSequence: true } });
            sequence = Math.max(subject.nextSequence, (previous._max.practiceSequence ?? 0) + 1);
            await tx.subject.update({ where: { id: question.subjectId }, data: { nextSequence: sequence + 1 } });
          }
          await tx.question.update({ where: { id }, data: { status: "PUBLISHED", currentPublishedVersionId: latest.id, practiceSequence: sequence } });
        } else if (input.action === "archive") await tx.question.update({ where: { id }, data: { status: "ARCHIVED" } });
        await audit(tx, principal, input.action, id, versionId); return { id };
      });
    },
  };
}
