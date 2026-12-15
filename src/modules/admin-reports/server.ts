import "server-only";

import { getDb } from "@/lib/server/db";
import type {
  AdminOverviewDTO,
  AdminStudentReportsPageDTO,
} from "./contracts";

export async function getAdminOverview(): Promise<AdminOverviewDTO> {
  const db = getDb();
  const [totalStudents, activeSubjects, publishedQuestions, completedPracticeAttempts, aggregates] =
    await Promise.all([
      db.user.count({ where: { role: "STUDENT" } }),
      db.subject.count({ where: { lifecycle: "ACTIVE" } }),
      db.question.count({ where: { status: "PUBLISHED" } }),
      db.attempt.count({
        where: { kind: "PRACTICE", status: { not: "ACTIVE" } },
      }),
      db.attemptResult.aggregate({
        _sum: { correctCount: true, incorrectCount: true },
      }),
    ]);

  const correct = aggregates._sum.correctCount ?? 0;
  const incorrect = aggregates._sum.incorrectCount ?? 0;
  const answered = correct + incorrect;

  return {
    totalStudents,
    activeSubjects,
    publishedQuestions,
    completedPracticeAttempts,
    overallAccuracyPercent: answered > 0 ? Math.round((correct / answered) * 100) : null,
  };
}

export async function getAdminStudentReports(
  page = 1,
  limit = 20,
  search = "",
): Promise<AdminStudentReportsPageDTO> {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(50, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;
  const q = search.trim();

  const db = getDb();
  const where = {
    role: "STUDENT" as const,
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { email: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [total, students] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: safeLimit,
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        attempt_student: {
          where: { kind: "PRACTICE", status: { not: "ACTIVE" } },
          select: {
            attemptResult_attempt: {
              select: {
                correctCount: true,
                incorrectCount: true,
                skippedCount: true,
              },
            },
          },
        },
      },
    }),
  ]);

  return {
    items: students.map((s) => {
      let attemptsCount = 0;
      let correctCount = 0;
      let incorrectCount = 0;
      let skippedCount = 0;

      for (const a of s.attempt_student) {
        const res = a.attemptResult_attempt[0];
        if (!res) continue;
        attemptsCount += 1;
        correctCount += res.correctCount;
        incorrectCount += res.incorrectCount;
        skippedCount += res.skippedCount;
      }

      const answered = correctCount + incorrectCount;
      return {
        studentId: s.id,
        name: s.name ?? "Student",
        email: s.email,
        status: s.status,
        attemptsCount,
        correctCount,
        incorrectCount,
        skippedCount,
        accuracyPercent: answered > 0 ? Math.round((correctCount / answered) * 100) : null,
      };
    }),
    total,
    page: safePage,
    limit: safeLimit,
  };
}
