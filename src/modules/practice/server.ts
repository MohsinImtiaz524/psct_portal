import "server-only";

import { createHash } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/lib/server/db";
import { DomainError } from "@/lib/server/errors";
import { tableIdentifier } from "@/modules/auth/server/rate-limit";
import {
  EXERCISE_SIZE,
  type ExerciseResult,
  type ExerciseScope,
  type PracticeExerciseList,
  type PracticeReviewDTO,
  type StartPracticeInput,
  type StartPracticeResultDTO,
} from "./contracts";
import { nextExerciseSets } from "./exercise-sets";

const unavailable = () => new DomainError("SUBJECT_UNAVAILABLE", "Practice is unavailable for this selection.", 404);
const staleExercise = () => new DomainError("EXERCISE_UNAVAILABLE", "This exercise changed or is no longer available. Refresh the exercise list.", 409);

function exerciseKey(questionIds: string[]) {
  return createHash("sha256").update(questionIds.join(",")).digest("hex");
}

async function readExercises(tx: Prisma.TransactionClient, studentId: string, scope: ExerciseScope) {
  const { subjectId, topicId = null } = scope;
  const [subject, topic, saved, availableQuestions] = await Promise.all([
    tx.subject.findFirst({
      where: { id: subjectId, lifecycle: "ACTIVE" },
      select: { practiceEnabled: true },
    }),
    topicId ? tx.topic.findFirst({
      where: { id: topicId, subjectId, lifecycle: "ACTIVE" },
      select: { id: true },
    }) : Promise.resolve(null),
    tx.practiceExercise.findMany({
      where: { subjectId, topicId },
      orderBy: { number: "asc" },
      select: {
        id: true,
        number: true,
        questionIds: true,
        attempts: {
          where: { studentId, OR: [{ status: "ACTIVE" }, { attemptResult_attempt: { some: {} } }] },
          orderBy: [{ finalizedAt: { sort: "desc", nulls: "first" } }, { id: "desc" }],
          take: 2,
          select: {
            id: true,
            status: true,
            attemptResult_attempt: { select: { correctCount: true, incorrectCount: true, skippedCount: true } },
          },
        },
      },
    }),
    tx.question.findMany({
      where: {
        subjectId,
        ...(topicId ? { topicId } : {}),
        status: "PUBLISHED",
        visibility: "PRACTICE",
        currentPublishedVersion: { is: { reviewStatus: "APPROVED" } },
        OR: [{ topicId: null }, { topic: { is: { lifecycle: "ACTIVE" } } }],
      },
      orderBy: [{ practiceSequence: "asc" }, { id: "asc" }],
      select: { id: true, topicId: true, currentPublishedVersionId: true },
    }),
  ]);

  if (!subject || (topicId && !topic)) throw unavailable();

  const questions = new Map(availableQuestions.map(question => [question.id, question]));
  const drafts = subject.practiceEnabled ? nextExerciseSets(saved, [...questions.keys()]) : [];

  return {
    enabled: subject.practiceEnabled,
    questions,
    drafts,
    exercises: [
      ...saved.map(exercise => {
        const scoredAttempt = exercise.attempts.find(attempt => attempt.attemptResult_attempt.length > 0);
        const latestResult: ExerciseResult | null = scoredAttempt
          ? { attemptId: scoredAttempt.id, ...scoredAttempt.attemptResult_attempt[0] }
          : null;
        return {
          id: exercise.id,
          number: exercise.number,
          questionIds: exercise.questionIds,
          available: subject.practiceEnabled && exercise.questionIds.every(id => questions.has(id)),
          activeAttemptId: exercise.attempts.find(attempt => attempt.status === "ACTIVE")?.id ?? null,
          latestResult,
        };
      }),
      ...drafts.map(exercise => ({ ...exercise, id: null, available: true, activeAttemptId: null, latestResult: null })),
    ],
  };
}

export async function listPracticeExercises(studentId: string, scope: ExerciseScope): Promise<PracticeExerciseList> {
  const { exercises } = await readExercises(getDb(), studentId, scope);
  return {
    exercises: exercises.map(({ number, questionIds, available, activeAttemptId, latestResult }) => ({
      number,
      key: exerciseKey(questionIds),
      available,
      activeAttemptId,
      latestResult,
    })),
  };
}

export async function startOrResumePractice(
  studentId: string,
  input: StartPracticeInput,
): Promise<StartPracticeResultDTO> {
  const schema = process.env.DATABASE_SCHEMA || "public";
  return getDb().$transaction(async (tx) => {
    const users = tableIdentifier(schema, "users");
    const subjects = tableIdentifier(schema, "subjects");
    // Lock the student first, then the subject. Publishing and taxonomy changes
    // lock the subject as well, so exercise allocation uses one consistent bank.
    await tx.$queryRaw(Prisma.sql`SELECT id FROM ${users} WHERE id=${studentId}::uuid FOR NO KEY UPDATE`);
    const active = await tx.attempt.findFirst({
      where: { studentId, status: "ACTIVE" },
      orderBy: [{ lastActivityAt: "desc" }, { id: "desc" }],
      select: { id: true, kind: true, practiceSubjectId: true, topicId: true, startedAt: true, practiceExercise: { select: { number: true, questionIds: true } } },
    });

    if (active?.kind === "MOCK") {
      throw new DomainError("ACTIVE_ATTEMPT_EXISTS", "Finish your current mock assessment before starting an exercise.", 409);
    }
    if (active) {
      const matchesScope = active.practiceSubjectId === input.subjectId && active.topicId === (input.topicId ?? null);
      const matchesExercise = !input.exercise || (active.practiceExercise?.number === input.exercise.number && exerciseKey(active.practiceExercise.questionIds) === input.exercise.key);
      if (matchesScope && matchesExercise) return { attemptId: active.id, resumed: true };
    }

    if (input.mistakeRevision) {
      throw new DomainError("EXERCISE_REQUIRED", "Choose a numbered exercise to practise.", 409);
    }

    await tx.$queryRaw(Prisma.sql`SELECT id FROM ${subjects} WHERE id=${input.subjectId}::uuid FOR NO KEY UPDATE`);
    const { enabled, exercises, questions, drafts } = await readExercises(tx, studentId, input);
    if (!enabled) throw unavailable();

    const exercise = input.exercise
      ? exercises.find(item => item.number === input.exercise?.number)
      : exercises.find(item => item.available && !item.latestResult) ?? exercises.find(item => item.available);
    if (!exercise?.available || (input.exercise && exerciseKey(exercise.questionIds) !== input.exercise.key)) {
      if (!input.exercise) throw new DomainError("NO_QUESTIONS_AVAILABLE", "There are not enough published questions to start a 10-question exercise.", 404);
      throw staleExercise();
    }

    let exerciseId = exercise.id;
    if (!exerciseId) {
      const created = await tx.practiceExercise.createManyAndReturn({
        data: drafts.map(draft => ({
          ...draft,
          subjectId: input.subjectId,
          topicId: input.topicId ?? null,
        })),
        select: { id: true, number: true },
      });
      exerciseId = created.find(item => item.number === exercise.number)?.id ?? null;
      if (!exerciseId) throw staleExercise();
    }

    const profile = await tx.studentProfile.findUnique({
      where: { userId: studentId },
      select: { programmeId: true, university: { select: { name: true } }, semester: true },
    });

    // Only discard once the replacement can start. Both changes roll back if assignment fails.
    if (active) {
      const now = new Date(Math.max(Date.now(), active.startedAt.getTime()));
      const discarded = await tx.attempt.updateMany({
        where: { id: active.id, studentId, kind: "PRACTICE", status: "ACTIVE" },
        data: { status: "ABANDONED", finalizedAt: now, lastActivityAt: now },
      });
      if (discarded.count > 0) {
        await tx.assessmentLease.updateMany({
          where: { attemptId: active.id, studentId, revokedAt: null },
          data: { revokedAt: now },
        });
      }
    }

    const attempt = await tx.attempt.create({
      data: {
        studentId,
        kind: "PRACTICE",
        status: "ACTIVE",
        practiceSubjectId: input.subjectId,
        topicId: input.topicId ?? null,
        practiceExerciseId: exerciseId,
        mode: "SEQUENTIAL",
        programmeIdAtStart: profile?.programmeId ?? null,
        universityAtStart: profile?.university.name ?? null,
        semesterAtStart: profile?.semester ?? null,
        assignedCount: EXERCISE_SIZE,
        policyVersion: "1.0",
        policySnapshot: { maxIncidents: 3 },
      },
      select: { id: true },
    });

    await tx.attemptItem.createMany({
      data: exercise.questionIds.map((id, index) => {
        const question = questions.get(id);
        if (!question?.currentPublishedVersionId) throw staleExercise();
        return {
          attemptId: attempt.id,
          position: index + 1,
          questionVersionId: question.currentPublishedVersionId,
          questionId: id,
          subjectIdAtStart: input.subjectId,
          topicIdAtStart: question.topicId,
        };
      }),
    });

    return { attemptId: attempt.id, resumed: false };
  }, { timeout: 20000 });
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
      practiceExercise: { select: { number: true } },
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
  if (attempt.status === "ABANDONED") {
    throw new DomainError("ATTEMPT_DISCARDED", "This practice attempt was discarded without a score.", 409);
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
    exerciseNumber: attempt.practiceExercise?.number ?? null,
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
