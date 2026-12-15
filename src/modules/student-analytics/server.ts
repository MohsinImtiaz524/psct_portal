import "server-only";

import { getDb } from "@/lib/server/db";
import type {
  StudentAnalyticsDTO,
  StudentHistoryPageDTO,
  StudentSubjectAccuracyDTO,
} from "./contracts";

export async function getStudentHistory(
  studentId: string,
  page = 1,
  limit = 20,
): Promise<StudentHistoryPageDTO> {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(50, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;

  const db = getDb();
  const where = {
    studentId,
    kind: "PRACTICE" as const,
    status: { not: "ACTIVE" as const },
  };

  const [total, attempts] = await Promise.all([
    db.attempt.count({ where }),
    db.attempt.findMany({
      where,
      orderBy: [{ finalizedAt: "desc" }, { startedAt: "desc" }],
      skip,
      take: safeLimit,
      select: {
        id: true,
        practiceSubjectId: true,
        mode: true,
        status: true,
        finalizedAt: true,
        practiceSubject: { select: { name: true } },
        attemptResult_attempt: {
          select: {
            correctCount: true,
            incorrectCount: true,
            skippedCount: true,
            assignedCount: true,
            durationSeconds: true,
            finalizedAt: true,
          },
        },
      },
    }),
  ]);

  return {
    items: attempts.map((a) => {
      const res = a.attemptResult_attempt[0];
      return {
        attemptId: a.id,
        subjectId: a.practiceSubjectId,
        subjectName: a.practiceSubject?.name ?? "Practice",
        mode: a.mode,
        status: a.status,
        correctCount: res?.correctCount ?? 0,
        incorrectCount: res?.incorrectCount ?? 0,
        skippedCount: res?.skippedCount ?? 0,
        assignedCount: res?.assignedCount ?? 0,
        durationSeconds: res?.durationSeconds ?? 0,
        finalizedAt: (res?.finalizedAt ?? a.finalizedAt ?? new Date()).toISOString(),
      };
    }),
    total,
    page: safePage,
    limit: safeLimit,
  };
}

export async function getStudentAnalytics(
  studentId: string,
): Promise<StudentAnalyticsDTO> {
  const attempts = await getDb().attempt.findMany({
    where: {
      studentId,
      kind: "PRACTICE",
      status: { not: "ACTIVE" },
    },
    select: {
      practiceSubjectId: true,
      practiceSubject: { select: { name: true } },
      attemptResult_attempt: {
        select: {
          correctCount: true,
          incorrectCount: true,
          skippedCount: true,
          assignedCount: true,
        },
      },
    },
  });

  let totalAttempts = 0;
  let totalAssigned = 0;
  let totalCorrect = 0;
  let totalIncorrect = 0;
  let totalSkipped = 0;

  const subjectMap = new Map<string, StudentSubjectAccuracyDTO>();

  for (const a of attempts) {
    const res = a.attemptResult_attempt[0];
    if (!res) continue;

    totalAttempts += 1;
    totalAssigned += res.assignedCount;
    totalCorrect += res.correctCount;
    totalIncorrect += res.incorrectCount;
    totalSkipped += res.skippedCount;

    if (a.practiceSubjectId) {
      const existing = subjectMap.get(a.practiceSubjectId) ?? {
        subjectId: a.practiceSubjectId,
        subjectName: a.practiceSubject?.name ?? "Subject",
        attemptsCount: 0,
        correctCount: 0,
        incorrectCount: 0,
        skippedCount: 0,
        assignedCount: 0,
        accuracyPercent: null,
      };
      existing.attemptsCount += 1;
      existing.correctCount += res.correctCount;
      existing.incorrectCount += res.incorrectCount;
      existing.skippedCount += res.skippedCount;
      existing.assignedCount += res.assignedCount;
      subjectMap.set(a.practiceSubjectId, existing);
    }
  }

  const bySubject = Array.from(subjectMap.values())
    .map((s) => {
      const answered = s.correctCount + s.incorrectCount;
      return {
        ...s,
        accuracyPercent: answered > 0 ? Math.round((s.correctCount / answered) * 100) : null,
      };
    })
    .sort((a, b) => a.subjectName.localeCompare(b.subjectName));

  const totalAnswered = totalCorrect + totalIncorrect;

  return {
    totalAttempts,
    totalAssigned,
    totalCorrect,
    totalIncorrect,
    totalSkipped,
    overallAccuracyPercent:
      totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : null,
    bySubject,
  };
}
