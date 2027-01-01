import "server-only";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type { Principal } from "@/modules/auth/contracts";
import { DomainError } from "@/lib/server/errors";
import { catalogueQuery, type StudentSubject } from "../contracts";
const approvedPracticeQuestion: Prisma.QuestionWhereInput = { status: "PUBLISHED", visibility: "PRACTICE", currentPublishedVersion: { is: { reviewStatus: "APPROVED" } } };
const published: Prisma.QuestionWhereInput = { ...approvedPracticeQuestion, OR: [{ topicId: null }, { topic: { is: { lifecycle: "ACTIVE" } } }] };
const visibleTopic: Prisma.TopicWhereInput = {
  lifecycle: "ACTIVE",
  question_topic: { some: approvedPracticeQuestion },
};
const select = { id: true, code: true, name: true, description: true, practiceEnabled: true } as const;
export function createStudentDashboard(db: PrismaClient) {
  async function profile(principal: Principal) {
    if (principal.role !== "STUDENT") throw new DomainError("FORBIDDEN", "Student access is required.", 403);
    const user = await db.user.findUnique({ where: { id: principal.id }, select: { role: true, status: true, authVersion: true } });
    if (!user || user.role !== "STUDENT" || user.status !== "ACTIVE" || user.authVersion !== principal.authVersion) throw new DomainError("UNAUTHENTICATED", "Please sign in again.", 401);
    return db.studentProfile.findUnique({ where: { userId: principal.id }, select: { programme: { select: { id: true, name: true, lifecycle: true } } } });
  }
  async function enrich(rows: { id: string; code: string; name: string; description: string | null; practiceEnabled: boolean }[], programmeId?: string): Promise<StudentSubject[]> {
    if (!rows.length) return [];
    const ids = rows.map(s => s.id);
    const [questions, topics, mappings] = await Promise.all([
      db.question.groupBy({ by: ["subjectId"], where: { ...published, subjectId: { in: ids } }, _count: true }),
      db.topic.groupBy({ by: ["subjectId"], where: { ...visibleTopic, subjectId: { in: rows.filter(row => row.practiceEnabled).map(row => row.id) } }, _count: true }),
      programmeId ? db.programmeSubject.findMany({ where: { programmeId, subjectId: { in: ids } }, select: { subjectId: true, kind: true } }) : Promise.resolve([]),
    ]);
    const questionCounts = new Map(questions.map(r => [r.subjectId, r._count])), topicCounts = new Map(topics.map(r => [r.subjectId, r._count])), kinds = new Map(mappings.map(r => [r.subjectId, r.kind]));
    return rows.map(row => ({ ...row, publishedCount: questionCounts.get(row.id) || 0, topicCount: topicCounts.get(row.id) || 0, classification: kinds.get(row.id) || null }));
  }
  return {
    async list(principal: Principal, raw: unknown) {
      const account = await profile(principal), input = catalogueQuery.parse(raw);
      const programme = account?.programme || null, programmeId = programme?.lifecycle === "ACTIVE" ? programme.id : undefined;
      if (input.scope === "programme" && !programmeId) return { profileReady: Boolean(account), programme, items: [], total: 0, page: input.page, limit: input.limit, ...(input.summary ? { summary: { topics: 0, questions: 0 } } : {}) };
      const where: Prisma.SubjectWhereInput = { lifecycle: "ACTIVE", ...(input.scope === "programme" ? { programmeSubject_subject: { some: { programmeId } } } : { question_subject: { some: published } }), ...(input.search ? { OR: [{ name: { contains: input.search, mode: "insensitive" } }, { code: { contains: input.search, mode: "insensitive" } }] } : {}) };
      const [rows, total, summary] = await Promise.all([
        db.subject.findMany({ where, select, orderBy: [{ name: "asc" }, { id: "asc" }], skip: (input.page - 1) * input.limit, take: input.limit }),
        db.subject.count({ where }),
        input.summary ? Promise.all([
          db.topic.count({ where: { ...visibleTopic, subject: { is: { ...where, practiceEnabled: true } } } }),
          db.question.count({ where: { ...published, subject: { is: where } } }),
        ]) : Promise.resolve(null),
      ]);
      return { profileReady: Boolean(account), programme, items: await enrich(rows, programmeId), total, page: input.page, limit: input.limit, ...(summary ? { summary: { topics: summary[0], questions: summary[1] } } : {}) };
    },
    async subject(principal: Principal, id: string, raw: unknown) {
      const account = await profile(principal), input = catalogueQuery.parse(raw);
      const subject = await db.subject.findFirst({ where: { id, lifecycle: "ACTIVE" }, select });
      if (!subject) throw new DomainError("NOT_FOUND", "This subject is no longer available.", 404);
      const programmeId = account?.programme.lifecycle === "ACTIVE" ? account.programme.id : undefined;
      const mapped = programmeId ? await db.programmeSubject.findUnique({ where: { programmeId_subjectId: { programmeId, subjectId: id } }, select: { kind: true } }) : null;
      // Unmapped subjects are discoverable only when they contain published practice content.
      if (!mapped && !await db.question.findFirst({ where: { ...published, subjectId: id }, select: { id: true } })) throw new DomainError("NOT_FOUND", "This subject has no published practice content available.", 404);
      if (!subject.practiceEnabled) {
        const [details] = await enrich([subject], programmeId);
        return { subject: details, topics: [], total: 0, page: input.page, limit: input.limit };
      }
      const where: Prisma.TopicWhereInput = { ...visibleTopic, subjectId: id, ...(input.search ? { OR: [{ name: { contains: input.search, mode: "insensitive" } }, { code: { contains: input.search, mode: "insensitive" } }] } : {}) };
      const [topics, total, summary] = await Promise.all([
        db.topic.findMany({
          where,
          select: { id: true, code: true, name: true, _count: { select: { question_topic: { where: approvedPracticeQuestion } } } },
          orderBy: [{ name: "asc" }, { id: "asc" }],
          take: input.limit,
          skip: (input.page - 1) * input.limit,
        }),
        db.topic.count({ where }),
        enrich([subject], programmeId),
      ]);
      return { subject: summary[0], topics: topics.map(({ _count, ...topic }) => ({ ...topic, publishedCount: _count.question_topic })), total, page: input.page, limit: input.limit };
    },
    async pendingPractices(principal: Principal) {
      await profile(principal);
      const attempts = await db.attempt.findMany({
        where: { studentId: principal.id, kind: "PRACTICE", status: "ACTIVE" },
        orderBy: [{ lastActivityAt: "desc" }, { startedAt: "desc" }],
        take: 10,
        select: {
          id: true, practiceSubjectId: true, topicId: true, startedAt: true,
          practiceSubject: { select: { name: true } },
          topic: { select: { name: true } },
          attemptItem_attempt: { select: { selectedOption: true } },
        },
      });
      return attempts.flatMap(attempt => attempt.practiceSubjectId && attempt.practiceSubject ? [{
        attemptId: attempt.id,
        subjectId: attempt.practiceSubjectId,
        topicId: attempt.topicId,
        subjectName: attempt.practiceSubject.name,
        topicName: attempt.topic?.name ?? null,
        startedAt: attempt.startedAt.toISOString(),
        answeredCount: attempt.attemptItem_attempt.filter(item => item.selectedOption !== null).length,
        assignedCount: attempt.attemptItem_attempt.length,
      }] : []);
    },
  };
}
