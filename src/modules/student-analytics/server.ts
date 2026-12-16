import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/lib/server/db";
import type {
  StudentAnalyticsDTO,
  StudentHistoryPageDTO,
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
  type AggregateRow = {
    isTotal: number;
    subjectId: string | null;
    subjectName: string | null;
    attemptsCount: bigint;
    assignedCount: bigint;
    correctCount: bigint;
    incorrectCount: bigint;
    skippedCount: bigint;
  };

  const db = getDb();
  const rows = await db.$queryRaw<AggregateRow[]>(Prisma.sql`
    SELECT GROUPING(a.practice_subject_id) AS "isTotal",
      s.id AS "subjectId", s.name AS "subjectName", COUNT(*) AS "attemptsCount",
      COALESCE(SUM(r.assigned_count), 0) AS "assignedCount",
      COALESCE(SUM(r.correct_count), 0) AS "correctCount",
      COALESCE(SUM(r.incorrect_count), 0) AS "incorrectCount",
      COALESCE(SUM(r.skipped_count), 0) AS "skippedCount"
    FROM attempts a
    INNER JOIN attempt_results r ON r.attempt_id = a.id
    LEFT JOIN subjects s ON s.id = a.practice_subject_id
    WHERE a.student_id = ${studentId}::uuid
      AND a.kind::text = 'PRACTICE'
      AND a.status::text <> 'ACTIVE'
    GROUP BY GROUPING SETS ((), (a.practice_subject_id, s.id, s.name))
    ORDER BY GROUPING(a.practice_subject_id) DESC, s.name, s.id
  `);

  const totals = rows.find((row) => row.isTotal === 1)!;
  const totalAttempts = Number(totals.attemptsCount);
  const totalAssigned = Number(totals.assignedCount);
  const totalCorrect = Number(totals.correctCount);
  const totalIncorrect = Number(totals.incorrectCount);
  const totalSkipped = Number(totals.skippedCount);
  const bySubject = rows.filter((row) => row.isTotal === 0 && row.subjectId !== null).map((row) => {
    const correctCount = Number(row.correctCount);
    const incorrectCount = Number(row.incorrectCount);
    const answered = correctCount + incorrectCount;
    return {
      subjectId: row.subjectId!,
      subjectName: row.subjectName ?? "Subject",
      attemptsCount: Number(row.attemptsCount),
      correctCount,
      incorrectCount,
      skippedCount: Number(row.skippedCount),
      assignedCount: Number(row.assignedCount),
      accuracyPercent: answered > 0 ? Math.round((correctCount / answered) * 100) : null,
    };
  });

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
