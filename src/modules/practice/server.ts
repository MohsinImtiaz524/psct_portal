import "server-only";

import { randomInt } from "node:crypto";
import { getDb } from "@/lib/server/db";
import { DomainError } from "@/lib/server/errors";
import type {
  PracticeReviewDTO,
  StartPracticeInput,
  StartPracticeResultDTO,
} from "./contracts";

const PRACTICE_BATCH_SIZE = 10;

function shuffle<T>(items: T[]): T[] {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const swapIndex = randomInt(index + 1);
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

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
      select: { id: true, lifecycle: true, practiceEnabled: true },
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
    const randomCandidateCount =
      input.mode === "RANDOM" ? await tx.question.count({ where: questionWhere }) : 0;
    const randomOffset = randomCandidateCount > PRACTICE_BATCH_SIZE
      ? randomInt(randomCandidateCount)
      : 0;
    const candidateOrder = [
      { practiceSequence: "asc" as const },
      { createdAt: "asc" as const },
      { id: "asc" as const },
    ];
    let candidates = await tx.question.findMany({
      where: questionWhere,
      orderBy: candidateOrder,
      ...(input.mode === "RANDOM"
        ? {
            ...(randomOffset > 0 ? { skip: randomOffset } : {}),
            take: Math.min(PRACTICE_BATCH_SIZE, randomCandidateCount),
          }
        : { take: PRACTICE_BATCH_SIZE }),
      select: {
        id: true,
        topicId: true,
        currentPublishedVersionId: true,
      },
    });

    if (input.mode === "RANDOM" && randomCandidateCount > PRACTICE_BATCH_SIZE && candidates.length < PRACTICE_BATCH_SIZE) {
      const wrapped = await tx.question.findMany({
        where: {
          ...questionWhere,
          id: {
            ...(input.mistakeRevision ? { in: questionIds } : {}),
            notIn: candidates.map((candidate) => candidate.id),
          },
        },
        orderBy: candidateOrder,
        take: PRACTICE_BATCH_SIZE - candidates.length,
        select: {
          id: true,
          topicId: true,
          currentPublishedVersionId: true,
        },
      });
      candidates = [...candidates, ...wrapped];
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

    const selected =
      input.mode === "RANDOM"
        ? shuffle(candidates).slice(0, PRACTICE_BATCH_SIZE)
        : candidates.slice(0, PRACTICE_BATCH_SIZE);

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
