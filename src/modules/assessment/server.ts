import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { Prisma, type AttemptStatus, type IncidentOutcome, type Outcome } from "@/generated/prisma/client";
import { getDb } from "@/lib/server/db";
import { DomainError } from "@/lib/server/errors";
import { tableIdentifier } from "@/modules/auth/server/rate-limit";
import { awardEligibleBadges, recordArenaProgressAndXp } from "@/modules/arena/server";
import { evaluateAnswerXp, type XpAwardCandidate } from "@/modules/arena/xp";
import { karachiDateKey } from "@/modules/arena/time";
import { isArenaEnabled } from "@/modules/arena/flag";
import type {
  AssessmentAttemptDTO,
  FinalizeAttemptInput,
  FinalizeAttemptResultDTO,
  IncidentReportResultDTO,
  LeaseClaimInput,
  LeaseStateDTO,
  ReportIncidentInput,
  SaveAnswersInput,
  SaveAnswersResultDTO,
} from "./contracts";

const LEASE_TTL_MS = 5 * 60 * 1000;
const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;
const DEFAULT_MAX_INCIDENTS = 3;

function hashToken(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function hashRequest(payload: unknown): string {
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

async function lockAttempt(tx: Prisma.TransactionClient, studentId: string, attemptId: string) {
  const attempts = tableIdentifier(process.env.DATABASE_SCHEMA || "public", "attempts");
  const [attempt] = await tx.$queryRaw<{ status: AttemptStatus }[]>`
    SELECT status FROM ${attempts} WHERE id=${attemptId}::uuid AND student_id=${studentId}::uuid
    FOR NO KEY UPDATE
  `;
  if (!attempt) throw new DomainError("NOT_FOUND", "Attempt not found", 404);
  if (attempt.status === "ABANDONED") {
    throw new DomainError("ATTEMPT_DISCARDED", "This practice attempt was discarded without a score.", 409);
  }
}

async function writeAnswers(
  tx: Prisma.TransactionClient,
  attemptId: string,
  items: SaveAnswersInput["items"],
  now: Date,
) {
  const schema = process.env.DATABASE_SCHEMA || "public";
  const attemptItems = tableIdentifier(schema, "attempt_items");
  const option = Prisma.raw(`"${schema}"."Option"`);
  const latest = new Map(items.map(item => [item.attemptItemId, item]));
  const changes = [...latest.values()].map(item =>
    Prisma.sql`(${item.attemptItemId}::uuid, ${item.selectedOption}::${option}, ${item.flagged ?? null}::boolean)`,
  );
  return tx.$executeRaw`
    UPDATE ${attemptItems} AS item
    SET selected_option = incoming.answer,
        answer_updated_at = ${now},
        flagged = COALESCE(incoming.flagged, item.flagged)
    FROM (VALUES ${Prisma.join(changes)}) AS incoming(id, answer, flagged)
    WHERE item.id = incoming.id AND item.attempt_id = ${attemptId}::uuid
  `;
}

async function assertValidLease(
  tx: Prisma.TransactionClient,
  studentId: string,
  attemptId: string,
  leaseToken: string,
  sessionBinding: string,
) {
  const lease = await tx.assessmentLease.findUnique({
    where: { attemptId },
  });

  if (!lease || lease.studentId !== studentId) {
    throw new DomainError("FORBIDDEN", "Assessment lease not found", 403);
  }
  if (lease.revokedAt !== null) {
    throw new DomainError("LEASE_REVOKED", "Assessment session was superseded by another tab or device", 409);
  }
  if (lease.expiresAt <= new Date()) {
    throw new DomainError("LEASE_EXPIRED", "Assessment lease expired; reclaim session to continue", 409);
  }
  if (lease.tokenHash !== hashToken(leaseToken)) {
    throw new DomainError("LEASE_MISMATCH", "Invalid assessment lease token", 409);
  }
  if (lease.sessionBindingHash !== hashToken(sessionBinding)) {
    throw new DomainError("SESSION_MISMATCH", "Assessment lease does not match current session", 403);
  }

  return lease;
}

export async function claimOrReclaimLease(
  studentId: string,
  attemptId: string,
  input: LeaseClaimInput,
  sessionBinding: string,
): Promise<LeaseStateDTO> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + LEASE_TTL_MS);
  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const sessionBindingHash = hashToken(sessionBinding);

  return getDb().$transaction(async (tx) => {
    await lockAttempt(tx, studentId, attemptId);
    const attempt = await tx.attempt.findFirst({
      where: { id: attemptId, studentId },
      select: { id: true, status: true, expiresAt: true },
    });

    if (!attempt) {
      throw new DomainError("NOT_FOUND", "Attempt not found", 404);
    }
    if (attempt.status !== "ACTIVE") {
      throw new DomainError("ATTEMPT_CLOSED", "Attempt is already finalized", 409);
    }
    if (attempt.expiresAt && attempt.expiresAt <= now) {
      throw new DomainError("ATTEMPT_EXPIRED", "Attempt deadline has passed", 409);
    }

    const existing = await tx.assessmentLease.findUnique({
      where: { attemptId },
      select: { generation: true },
    });

    const nextGeneration = (existing?.generation ?? 0) + 1;

    await tx.assessmentLease.upsert({
      where: { attemptId },
      create: {
        attemptId,
        studentId,
        tokenHash,
        generation: nextGeneration,
        ownerInstanceId: input.ownerInstanceId,
        sessionBindingHash,
        expiresAt,
        lastSeenAt: now,
        revokedAt: null,
      },
      update: {
        tokenHash,
        generation: nextGeneration,
        ownerInstanceId: input.ownerInstanceId,
        sessionBindingHash,
        expiresAt,
        lastSeenAt: now,
        revokedAt: null,
      },
    });

    return {
      attemptId,
      leaseToken: rawToken,
      generation: nextGeneration,
      expiresAt: expiresAt.toISOString(),
    };
  });
}

export async function getActiveAttempt(
  studentId: string,
  attemptId: string,
): Promise<AssessmentAttemptDTO> {
  const attempt = await getDb().attempt.findFirst({
    where: { id: attemptId, studentId },
    select: {
      id: true,
      kind: true,
      status: true,
      practiceSubjectId: true,
      topicId: true,
      mode: true,
      mockTestId: true,
      startedAt: true,
      expiresAt: true,
      finalizedAt: true,
      answerRevision: true,
      assignedCount: true,
      policyVersion: true,
      terminationReason: true,
      attemptItem_attempt: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          position: true,
          questionId: true,
          subjectIdAtStart: true,
          topicIdAtStart: true,
          optionOrder: true,
          selectedOption: true,
          flagged: true,
          answerUpdatedAt: true,
          questionVersion: {
            select: {
              stem: true,
                codeLanguage: true,
                codeText: true,
              optionA: true,
              optionB: true,
              optionC: true,
              optionD: true,
            },
          },
        },
      },
    },
  });

  if (!attempt) {
    throw new DomainError("NOT_FOUND", "Attempt not found", 404);
  }

  return {
    id: attempt.id,
    kind: attempt.kind,
    status: attempt.status,
    practiceSubjectId: attempt.practiceSubjectId,
    topicId: attempt.topicId,
    mode: attempt.mode,
    mockTestId: attempt.mockTestId,
    startedAt: attempt.startedAt.toISOString(),
    expiresAt: attempt.expiresAt ? attempt.expiresAt.toISOString() : null,
    finalizedAt: attempt.finalizedAt ? attempt.finalizedAt.toISOString() : null,
    answerRevision: attempt.answerRevision,
    assignedCount: attempt.assignedCount,
    policyVersion: attempt.policyVersion,
    terminationReason: attempt.terminationReason,
    items: attempt.attemptItem_attempt.map((item) => ({
      id: item.id,
      position: item.position,
      questionId: item.questionId,
      subjectIdAtStart: item.subjectIdAtStart,
      topicIdAtStart: item.topicIdAtStart,
      stem: item.questionVersion.stem,
      codeLanguage: item.questionVersion.codeLanguage,
      codeText: item.questionVersion.codeText,
      optionA: item.questionVersion.optionA,
      optionB: item.questionVersion.optionB,
      optionC: item.questionVersion.optionC,
      optionD: item.questionVersion.optionD,
      optionOrder: item.optionOrder,
      selectedOption: item.selectedOption,
      flagged: item.flagged,
      answerUpdatedAt: item.answerUpdatedAt ? item.answerUpdatedAt.toISOString() : null,
    })),
  };
}

export async function saveAnswers(
  studentId: string,
  attemptId: string,
  input: SaveAnswersInput,
  sessionBinding: string,
): Promise<SaveAnswersResultDTO> {
  const now = new Date();

  return getDb().$transaction(async (tx) => {
    await lockAttempt(tx, studentId, attemptId);
    await assertValidLease(tx, studentId, attemptId, input.leaseToken, sessionBinding);

    const attempt = await tx.attempt.findFirst({
      where: { id: attemptId, studentId },
      select: { id: true, status: true, expiresAt: true, answerRevision: true },
    });

    if (!attempt) {
      throw new DomainError("NOT_FOUND", "Attempt not found", 404);
    }
    if (attempt.status !== "ACTIVE") {
      throw new DomainError("ATTEMPT_CLOSED", "Attempt is already finalized", 409);
    }
    if (attempt.expiresAt && attempt.expiresAt <= now) {
      throw new DomainError("ATTEMPT_EXPIRED", "Attempt deadline has passed", 409);
    }
    if (attempt.answerRevision !== input.expectedRevision) {
      throw new DomainError(
        "STALE_REVISION",
        "Attempt has newer saved state; refresh before saving",
        409,
      );
    }

    const savedCount = await writeAnswers(tx, attemptId, input.items, now);

    const updatedAttempt = await tx.attempt.update({
      where: { id: attemptId },
      data: {
        answerRevision: { increment: 1 },
        lastActivityAt: now,
      },
      select: { answerRevision: true, lastActivityAt: true },
    });

    await tx.assessmentLease.update({
      where: { attemptId },
      data: { lastSeenAt: now, expiresAt: new Date(now.getTime() + LEASE_TTL_MS) },
    });

    return {
      attemptId,
      answerRevision: updatedAttempt.answerRevision,
      savedCount,
      lastActivityAt: updatedAttempt.lastActivityAt.toISOString(),
    };
  }, { maxWait: 10000, timeout: 20000 });
}

export async function finalizeAttempt(
  studentId: string,
  attemptId: string,
  input: FinalizeAttemptInput,
  sessionBinding: string,
  targetStatus: Extract<AttemptStatus, "SUBMITTED" | "EXPIRED" | "INTEGRITY_ENDED"> = "SUBMITTED",
  terminationReason?: string,
): Promise<FinalizeAttemptResultDTO> {
  const now = new Date();
  const reqHash = hashRequest({ attemptId, targetStatus });
  let arenaFeedback: FinalizeAttemptResultDTO["arena"];

  return getDb().$transaction(async (tx) => {
    // Use the same lock order as starting an exercise. Finalization may award XP.
    const users = tableIdentifier(process.env.DATABASE_SCHEMA || "public", "users");
    await tx.$queryRaw`SELECT id FROM ${users} WHERE id=${studentId}::uuid FOR NO KEY UPDATE`;
    await lockAttempt(tx, studentId, attemptId);
    const existingIdem = await tx.idempotencyRecord.findUnique({
      where: {
        actorId_operation_scopeId_idempotencyKey: {
          actorId: studentId,
          operation: "FINALIZE_ATTEMPT",
          scopeId: attemptId,
          idempotencyKey: input.idempotencyKey,
        },
      },
    });

    if (existingIdem && existingIdem.requestHash !== reqHash) {
      throw new DomainError("IDEMPOTENCY_CONFLICT", "Idempotency key reused with different payload", 409);
    }

    const attempt = await tx.attempt.findFirst({
      where: { id: attemptId, studentId },
      select: {
        id: true,
        kind: true,
        status: true,
        startedAt: true,
        finalizedAt: true,
        assignedCount: true,
        attemptResult_attempt: {
          select: {
            correctCount: true,
            incorrectCount: true,
            skippedCount: true,
            assignedCount: true,
            finalizedAt: true,
            reason: true,
            durationSeconds: true,
          },
        },
        attemptItem_attempt: {
          select: {
            id: true,
            questionId: true,
            selectedOption: true,
            subjectIdAtStart: true,
            topicIdAtStart: true,
            questionVersion: {
              select: { correctOption: true },
            },
          },
        },
      },
    });

    if (!attempt) {
      throw new DomainError("NOT_FOUND", "Attempt not found", 404);
    }

    const existingResult = attempt.status !== "ACTIVE" ? attempt.attemptResult_attempt[0] : undefined;
    if (targetStatus === "SUBMITTED" && !(existingIdem && existingResult)) {
      await assertValidLease(tx, studentId, attemptId, input.leaseToken, sessionBinding);
    }
    if (existingResult) {
      return {
        attemptId: attempt.id,
        status: attempt.status,
        finalizedAt: existingResult.finalizedAt.toISOString(),
        correctCount: existingResult.correctCount,
        incorrectCount: existingResult.incorrectCount,
        skippedCount: existingResult.skippedCount,
        assignedCount: existingResult.assignedCount,
        durationSeconds: existingResult.durationSeconds,
        streakDayEarned: false,
      };
    }

    const submitted = new Map<string, NonNullable<FinalizeAttemptInput["items"]>[number]>();
    if (targetStatus === "SUBMITTED" && input.items?.length) {
      await writeAnswers(tx, attemptId, input.items, now);
      for (const item of input.items) submitted.set(item.attemptItemId, item);
    }

    let correctCount = 0;
    let incorrectCount = 0;
    let skippedCount = 0;

    const itemResults: Array<{
      attemptItemId: string;
      outcome: Outcome;
      selectedOptionSnapshot: typeof attempt.attemptItem_attempt[number]["selectedOption"];
      awardedMarks: number;
    }> = [];

    for (const item of attempt.attemptItem_attempt) {
      const answer = submitted.get(item.id);
      const selectedOption = answer ? answer.selectedOption : item.selectedOption;
      if (selectedOption === null) {
        skippedCount += 1;
        itemResults.push({
          attemptItemId: item.id,
          outcome: "SKIPPED",
          selectedOptionSnapshot: null,
          awardedMarks: 0,
        });
      } else if (selectedOption === item.questionVersion.correctOption) {
        correctCount += 1;
        itemResults.push({
          attemptItemId: item.id,
          outcome: "CORRECT",
          selectedOptionSnapshot: selectedOption,
          awardedMarks: 1,
        });
      } else {
        incorrectCount += 1;
        itemResults.push({
          attemptItemId: item.id,
          outcome: "INCORRECT",
          selectedOptionSnapshot: selectedOption,
          awardedMarks: 0,
        });
      }
    }

    const durationSeconds = Math.max(
      0,
      Math.floor((now.getTime() - attempt.startedAt.getTime()) / 1000),
    );

    await tx.attempt.update({
      where: { id: attemptId },
      data: {
        status: targetStatus,
        finalizedAt: now,
        lastActivityAt: now,
        ...(terminationReason ? { terminationReason } : {}),
      },
    });

    await tx.attemptResult.create({
      data: {
        attemptId,
        correctCount,
        incorrectCount,
        skippedCount,
        assignedCount: attempt.assignedCount,
        finalizedAt: now,
        reason: targetStatus,
        durationSeconds,
      },
    });

    let streakDayEarned = false;
    const answeredQuestionCount = correctCount + incorrectCount;
    if (attempt.kind === "PRACTICE" && answeredQuestionCount >= 5) {
      const days = tableIdentifier(process.env.DATABASE_SCHEMA || "public", "student_practice_days");
      const [day] = await tx.$queryRaw<{ first: boolean }[]>`
        INSERT INTO ${days} AS saved (student_id, activity_date, qualifying_attempt_count, answered_question_count)
        VALUES (${studentId}::uuid, (${now}::timestamptz AT TIME ZONE 'Asia/Karachi')::date, 1, ${answeredQuestionCount})
        ON CONFLICT (student_id, activity_date) DO UPDATE SET
          qualifying_attempt_count = saved.qualifying_attempt_count + 1,
          answered_question_count = saved.answered_question_count + EXCLUDED.answered_question_count
        RETURNING qualifying_attempt_count = 1 AS first
      `;
      streakDayEarned = day.first;
    }

    await tx.attemptItemResult.createMany({
      data: itemResults,
    });

    // Practice progress and Arena rewards are committed with the assessment
    // result. A replay of the same finalizer sees the terminal result above;
    // the XP ledger's unique idempotency keys also protect concurrent retries.
    if (attempt.kind === "PRACTICE") {
      const questionIds = attempt.attemptItem_attempt.map((item) => item.questionId);
      const arenaEnabled = isArenaEnabled();
      const previous = arenaEnabled ? await tx.studentQuestionProgress.findMany({
        where: { studentId, questionId: { in: questionIds } },
        select: { questionId: true, lastOutcome: true, lastFinalizedAt: true },
      }) : [];
      const schema = process.env.DATABASE_SCHEMA || "public";
      const progress = tableIdentifier(schema, "student_question_progress");
      const outcome = Prisma.raw(`"${schema}"."Outcome"`);
      const rows = attempt.attemptItem_attempt.map((item, index) => {
        const result = itemResults[index];
        const answered = result.outcome !== "SKIPPED";
        return Prisma.sql`(${studentId}::uuid, ${item.questionId}::uuid, ${item.subjectIdAtStart}::uuid,
          ${targetStatus === "SUBMITTED" || answered}, ${attemptId}::uuid, ${result.outcome}::${outcome},
          ${answered ? 1 : 0}, ${result.outcome === "CORRECT" ? 1 : 0}, ${now})`;
      });
      await tx.$executeRaw`
        INSERT INTO ${progress} AS saved (student_id, question_id, subject_id, covered,
          last_practice_attempt_id, last_outcome, times_answered, times_correct, last_finalized_at)
        VALUES ${Prisma.join(rows)}
        ON CONFLICT (student_id, question_id) DO UPDATE SET
          covered = saved.covered OR EXCLUDED.covered,
          last_practice_attempt_id = EXCLUDED.last_practice_attempt_id,
          last_outcome = EXCLUDED.last_outcome,
          times_answered = saved.times_answered + EXCLUDED.times_answered,
          times_correct = saved.times_correct + EXCLUDED.times_correct,
          last_finalized_at = EXCLUDED.last_finalized_at
      `;

      if (arenaEnabled) {
        const previousByQuestion = new Map(previous.map((row) => [row.questionId, row]));
        const activityDate = karachiDateKey(now);
        const arenaAwards: XpAwardCandidate[] = [];
        let newAnsweredCount = 0;
        let mistakesFixedCount = 0;
        let sameTopicId: string | null = null;
        let sameTopic = true;

        for (const [index, item] of attempt.attemptItem_attempt.entries()) {
          const result = itemResults[index];
          const old = previousByQuestion.get(item.questionId);
          const isFirstEverAttempt = !old;
          if (isFirstEverAttempt) newAnsweredCount += result.outcome === "SKIPPED" ? 0 : 1;
          if (sameTopicId === null) sameTopicId = item.topicIdAtStart;
          else if (sameTopicId !== item.topicIdAtStart) sameTopic = false;

          if (result.outcome === "CORRECT") {
            const award = evaluateAnswerXp({
              questionId: item.questionId,
              attemptId,
              activityDate,
              isFirstEverAttempt,
              isCorrect: true,
              latestMissAt: old?.lastOutcome === "INCORRECT" || old?.lastOutcome === "SKIPPED" ? old.lastFinalizedAt : null,
              alreadyAwardedMistakeFix: false,
              answeredAt: now,
            });
            if (award) {
              arenaAwards.push(award);
              if (award.eventType === "MISTAKE_FIXED") mistakesFixedCount += 1;
            }
          }
        }

        const arenaResult = await recordArenaProgressAndXp({
          studentId,
          now,
          deltaAnswered: answeredQuestionCount,
          deltaNewAnswered: newAnsweredCount,
          deltaCorrect: correctCount,
          deltaMistakesFixed: mistakesFixedCount,
          completedTopicSet: sameTopic && Boolean(sameTopicId) && attempt.assignedCount >= 10 && answeredQuestionCount >= attempt.assignedCount,
          hasNoNewQuestionsLeft: false,
          oldMistakesAvailableCount: previous.filter((row) => row.lastOutcome === "INCORRECT" || row.lastOutcome === "SKIPPED").length,
          answerAndSetAwards: arenaAwards,
        }, tx);

        const awards = tableIdentifier(schema, "arena_xp_awards");
        const [badgeCounts] = await tx.$queryRaw<{ covered: number; fixed: number; mastered: number }[]>`
          SELECT (SELECT count(*)::int FROM ${progress} WHERE student_id = ${studentId}::uuid AND covered) AS covered,
            count(*) FILTER (WHERE event_type = 'MISTAKE_FIXED')::int AS fixed,
            count(*) FILTER (WHERE event_type = 'TOPIC_MASTERED')::int AS mastered
          FROM ${awards} WHERE student_id = ${studentId}::uuid
        `;
        const newlyEarnedBadges = await awardEligibleBadges(studentId, {
          hasCompletedFirstSetOf10: badgeCounts.covered >= 10,
          maxConsecutiveFirstCorrect: 0,
          bestStreakDays: arenaResult?.state.bestStreak ?? 0,
          masteredTopicCount: badgeCounts.mastered,
          hasMasteredFullSubject: false,
          chronologicalFullMockScores: [],
          mistakesFixedTotal: badgeCounts.fixed,
        }, tx);
        arenaFeedback = {
          xpEarned: arenaResult?.paidXp ?? 0,
          badges: newlyEarnedBadges,
          quests: [
            ...(arenaResult?.awardedEvents.some((event) => event.eventType === "DAILY_QUEST_NEW") ? ["DAILY_QUEST_NEW"] : []),
            ...(arenaResult?.awardedEvents.some((event) => event.eventType === "DAILY_QUEST_FIX") ? ["DAILY_QUEST_FIX"] : []),
            ...(arenaResult?.awardedEvents.some((event) => event.eventType === "DAILY_QUEST_TOPIC") ? ["DAILY_QUEST_TOPIC"] : []),
            ...(arenaResult?.awardedEvents.some((event) => event.eventType === "DAILY_QUEST_ALL") ? ["DAILY_QUEST_ALL"] : []),
          ],
        };
      }
    }

    if (!existingIdem) {
      await tx.idempotencyRecord.create({
        data: {
          actorId: studentId,
          operation: "FINALIZE_ATTEMPT",
          scopeId: attemptId,
          idempotencyKey: input.idempotencyKey,
          requestHash: reqHash,
          outcomeReference: attemptId,
          expiresAt: new Date(now.getTime() + IDEMPOTENCY_TTL_MS),
        },
      });
    }

    return {
      attemptId,
      status: targetStatus,
      finalizedAt: now.toISOString(),
      correctCount,
      incorrectCount,
      skippedCount,
      assignedCount: attempt.assignedCount,
      durationSeconds,
      streakDayEarned,
      arena: arenaFeedback,
    };
  }, { maxWait: 10000, timeout: 45000 });
}

export async function reportIntegrityIncident(
  studentId: string,
  attemptId: string,
  input: ReportIncidentInput,
  sessionBinding: string,
): Promise<IncidentReportResultDTO> {
  return getDb().$transaction(async (tx) => {
    await lockAttempt(tx, studentId, attemptId);
    const lease = await assertValidLease(
      tx,
      studentId,
      attemptId,
      input.leaseToken,
      sessionBinding,
    );

    const attempt = await tx.attempt.findFirst({
      where: { id: attemptId, studentId },
      select: { id: true, kind: true, status: true, policySnapshot: true },
    });

    if (!attempt) {
      throw new DomainError("NOT_FOUND", "Attempt not found", 404);
    }

    if (attempt.kind === "PRACTICE") {
      throw new DomainError("PRACTICE_MONITORING_DISABLED", "Practice exercises do not use integrity monitoring.", 409);
    }

    const existing = await tx.integrityEvent.findUnique({
      where: {
        attemptId_leaseGeneration_incidentId: {
          attemptId,
          leaseGeneration: lease.generation,
          incidentId: input.incidentId,
        },
      },
    });

    if (existing) {
      return {
        eventId: existing.id,
        outcome: existing.outcome,
        attemptStatus: attempt.status,
        terminated: attempt.status === "INTEGRITY_ENDED",
      };
    }

    const totalIncidents = await tx.integrityEvent.count({
      where: { attemptId },
    });

    const maxIncidents =
      typeof (attempt.policySnapshot as { maxIncidents?: unknown })?.maxIncidents === "number"
        ? ((attempt.policySnapshot as { maxIncidents: number }).maxIncidents)
        : DEFAULT_MAX_INCIDENTS;

    const shouldTerminate = attempt.status === "ACTIVE" && totalIncidents + 1 >= maxIncidents;
    const outcome: IncidentOutcome = shouldTerminate ? "TERMINATED" : "RECORDED";

    const created = await tx.integrityEvent.create({
      data: {
        attemptId,
        leaseGeneration: lease.generation,
        incidentId: input.incidentId,
        signalType: input.signalType,
        clientObservedAt: input.clientObservedAt ? new Date(input.clientObservedAt) : null,
        outcome,
        metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });

    if (shouldTerminate) {
      await tx.attempt.update({
        where: { id: attemptId },
        data: {
          status: "INTEGRITY_ENDED",
          finalizedAt: new Date(),
          terminationReason: `INTEGRITY_${input.signalType}`,
        },
      });
    }

    return {
      eventId: created.id,
      outcome,
      attemptStatus: shouldTerminate ? "INTEGRITY_ENDED" : attempt.status,
      terminated: shouldTerminate,
    };
  });
}
