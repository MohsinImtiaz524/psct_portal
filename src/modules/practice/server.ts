import "server-only";

import { randomInt } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/lib/server/db";
import { DomainError } from "@/lib/server/errors";
import type {
  PracticeReviewDTO,
  StartPracticeInput,
  StartPracticeResultDTO,
} from "./contracts";

const PRACTICE_BATCH_SIZE = 10;

export async function startOrResumePractice(
  studentId: string,
  input: StartPracticeInput,
): Promise<StartPracticeResultDTO> {
  return getDb().$transaction(async (tx) => {
    const active = await tx.attempt.findFirst({
      where: {
        studentId,
        status: "ACTIVE",
        OR: [
          { kind: "MOCK" },
          { kind: "PRACTICE", practiceSubjectId: input.subjectId },
        ],
      },
      select: {
        id: true,
        kind: true,
        practiceSubjectId: true,
        topicId: true,
      },
    });

    if (active) {
      if (
        active.kind === "PRACTICE" &&
        active.practiceSubjectId === input.subjectId &&
        (active.topicId ?? null) === (input.topicId ?? null)
      ) {
        return { attemptId: active.id, resumed: true };
      }
      throw new DomainError(
        "ACTIVE_ATTEMPT_EXISTS",
        active.kind === "PRACTICE"
          ? "You already have an unfinished practice session for this subject. Resume it from your overview or submit it before starting another one here."
          : "You already have an active assessment in progress. Finish it before starting practice.",
        409,
      );
    }

    const profile = await tx.studentProfile.findUnique({
      where: { userId: studentId },
      select: { programmeId: true, university: { select: { name: true } }, semester: true },
    });

    if (!profile) {
      throw new DomainError(
        "PROFILE_REQUIRED",
        "Complete your academic profile before starting practice",
        400,
      );
    }

    const subject = await tx.subject.findUnique({
      where: { id: input.subjectId },
      select: { id: true, lifecycle: true, practiceEnabled: true, nextSequence: true },
    });

    if (!subject || subject.lifecycle !== "ACTIVE" || !subject.practiceEnabled) {
      throw new DomainError(
        "SUBJECT_UNAVAILABLE",
        "Practice is not enabled for this subject",
        404,
      );
    }

    let questionIds: string[] = [];

    if (input.mistakeRevision) {
      const mistakes = await tx.studentQuestionProgress.findMany({
        where: {
          studentId,
          subjectId: input.subjectId,
          lastOutcome: { in: ["INCORRECT", "SKIPPED"] },
        },
        orderBy: { lastFinalizedAt: "asc" },
        take: PRACTICE_BATCH_SIZE,
        select: { questionId: true },
      });
      questionIds = mistakes.map((m) => m.questionId);
      if (questionIds.length === 0) {
        throw new DomainError("NO_QUESTIONS_AVAILABLE", "No mistakes or skipped questions found to revise", 404);
      }
    }

    const questionWhere = {
      subjectId: input.subjectId,
      ...(input.topicId ? { topicId: input.topicId } : {}),
      ...(input.mistakeRevision ? { id: { in: questionIds } } : {}),
      status: "PUBLISHED" as const,
      visibility: "PRACTICE" as const,
      currentPublishedVersionId: { not: null },
      ...(input.mode === "SEQUENTIAL" && !input.mistakeRevision
        ? {
            studentQuestionProgress_question: {
              none: { studentId, covered: true },
            },
          }
        : {}),
    };
    const candidateOrder = [
      { practiceSequence: "asc" as const },
      { createdAt: "asc" as const },
      { id: "asc" as const },
    ];
    let candidates: { id: string; topicId: string | null; currentPublishedVersionId: string | null }[];
    if (input.mode === "RANDOM" && !input.mistakeRevision) {
      // Rotate through the indexed append-only practice sequence. This avoids
      // sorting the whole bank with ORDER BY random(); at most two small index
      // range reads produce a batch, including when the random pivot is near
      // the end of the subject's sequence.
      const pivot = randomInt(Math.max(1, subject.nextSequence - 1)) + 1;
      const readRange = (operator: ">=" | "<", limit: number) => tx.$queryRaw<typeof candidates>(Prisma.sql`
        SELECT id, topic_id AS "topicId", current_published_version_id AS "currentPublishedVersionId"
        FROM questions
        WHERE subject_id = ${input.subjectId}::uuid
          ${input.topicId ? Prisma.sql`AND topic_id = ${input.topicId}::uuid` : Prisma.empty}
          AND practice_sequence ${Prisma.raw(operator)} ${pivot}
          AND status = 'PUBLISHED' AND visibility = 'PRACTICE'
          AND current_published_version_id IS NOT NULL
        ORDER BY practice_sequence ASC, id ASC
        LIMIT ${limit}
      `);
      candidates = await readRange(">=", PRACTICE_BATCH_SIZE);
      if (candidates.length < PRACTICE_BATCH_SIZE) {
        candidates.push(...await readRange("<", PRACTICE_BATCH_SIZE - candidates.length));
      }
    } else if (input.mode === "RANDOM") {
      // Revision has at most one candidate per recent mistake, so sorting that
      // bounded set is cheap and preserves a random revision order.
      candidates = await tx.question.findMany({
        where: questionWhere,
        orderBy: { practiceSequence: "asc" },
        select: { id: true, topicId: true, currentPublishedVersionId: true },
      });
      for (let i = candidates.length - 1; i > 0; i--) {
        const j = randomInt(i + 1);
        [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
      }
    } else {
      candidates = await tx.question.findMany({
          where: questionWhere,
          orderBy: candidateOrder,
          take: PRACTICE_BATCH_SIZE,
          select: { id: true, topicId: true, currentPublishedVersionId: true },
        });
    }

    if (candidates.length === 0) {
      throw new DomainError(
        "NO_QUESTIONS_AVAILABLE",
        input.mistakeRevision
          ? "No mistakes or skipped questions found to revise"
          : "No unattempted practice questions available for this selection",
        404,
      );
    }

    const selected = input.mode === "RANDOM" ? candidates : candidates.slice(0, PRACTICE_BATCH_SIZE);

    const attempt = await tx.attempt.create({
      data: {
        studentId,
        kind: "PRACTICE",
        status: "ACTIVE",
        practiceSubjectId: input.subjectId,
        topicId: input.topicId ?? null,
        mode: input.mode,
        programmeIdAtStart: profile.programmeId,
        universityAtStart: profile.university.name,
        semesterAtStart: profile.semester,
        assignedCount: selected.length,
        policyVersion: "1.0",
        policySnapshot: { maxIncidents: 3 },
      },
      select: { id: true },
    });

    await tx.attemptItem.createMany({
      data: selected.map((q, index) => ({
        attemptId: attempt.id,
        position: index + 1,
        questionVersionId: q.currentPublishedVersionId!,
        questionId: q.id,
        subjectIdAtStart: input.subjectId,
        topicIdAtStart: q.topicId,
      })),
    });

    return { attemptId: attempt.id, resumed: false };
  });
}

export async function getPracticeReview(
  studentId: string,
  attemptId: string,
): Promise<PracticeReviewDTO> {
  const attempt = await getDb().attempt.findFirst({
    where: { id: attemptId, studentId, kind: "PRACTICE" },
    select: {
      id: true,
      practiceSubjectId: true,
      mode: true,
      status: true,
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
      attemptItem_attempt: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          position: true,
          questionId: true,
          selectedOption: true,
          questionVersion: {
            select: {
              stem: true,
              codeLanguage: true,
              codeText: true,
              optionA: true,
              optionB: true,
              optionC: true,
              optionD: true,
              correctOption: true,
              explanation: true,
            },
          },
          attemptItemResult_attemptItem: {
            select: { outcome: true },
          },
        },
      },
    },
  });

  if (!attempt) {
    throw new DomainError("NOT_FOUND", "Practice attempt not found", 404);
  }
  if (attempt.status === "ACTIVE" || attempt.attemptResult_attempt.length === 0) {
    throw new DomainError(
      "ATTEMPT_NOT_FINALIZED",
      "Practice attempt must be finalized before viewing review",
      409,
    );
  }

  const result = attempt.attemptResult_attempt[0];

  return {
    attemptId: attempt.id,
    subjectId: attempt.practiceSubjectId,
    mode: attempt.mode,
    status: attempt.status,
    correctCount: result.correctCount,
    incorrectCount: result.incorrectCount,
    skippedCount: result.skippedCount,
    assignedCount: result.assignedCount,
    durationSeconds: result.durationSeconds,
    finalizedAt: result.finalizedAt.toISOString(),
    items: attempt.attemptItem_attempt.map((item) => ({
      id: item.id,
      position: item.position,
      questionId: item.questionId,
      stem: item.questionVersion.stem,
      codeLanguage: item.questionVersion.codeLanguage,
      codeText: item.questionVersion.codeText,
      optionA: item.questionVersion.optionA,
      optionB: item.questionVersion.optionB,
      optionC: item.questionVersion.optionC,
      optionD: item.questionVersion.optionD,
      selectedOption: item.selectedOption,
      correctOption: item.questionVersion.correctOption,
      outcome: item.attemptItemResult_attemptItem[0]?.outcome ?? "SKIPPED",
      explanation: item.questionVersion.explanation,
    })),
  };
}
