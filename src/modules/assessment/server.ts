import "server-only";

import { createHash, randomBytes } from "node:crypto";
import type { AttemptStatus, IncidentOutcome, Outcome, Prisma } from "@/generated/prisma/client";
import { getDb } from "@/lib/server/db";
import { DomainError } from "@/lib/server/errors";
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

    const updates = await Promise.all(
      input.items.map((item) =>
        tx.attemptItem.updateMany({
          where: { id: item.attemptItemId, attemptId },
          data: {
            selectedOption: item.selectedOption,
            answerUpdatedAt: now,
            ...(item.flagged !== undefined ? { flagged: item.flagged } : {}),
          },
        }),
      ),
    );
    const savedCount = updates.reduce((sum, res) => sum + res.count, 0);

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

  return getDb().$transaction(async (tx) => {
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

    if (targetStatus === "SUBMITTED") {
      await assertValidLease(tx, studentId, attemptId, input.leaseToken, sessionBinding);
      if (input.items && input.items.length > 0) {
        await Promise.all(
          input.items.map((item) =>
            tx.attemptItem.updateMany({
              where: { id: item.attemptItemId, attemptId },
              data: {
                selectedOption: item.selectedOption,
                answerUpdatedAt: now,
                ...(item.flagged !== undefined ? { flagged: item.flagged } : {}),
              },
            }),
          ),
        );
      }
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
            selectedOption: true,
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

    if (attempt.status !== "ACTIVE" && attempt.attemptResult_attempt.length > 0) {
      const existingResult = attempt.attemptResult_attempt[0];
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
      if (item.selectedOption === null) {
        skippedCount += 1;
        itemResults.push({
          attemptItemId: item.id,
          outcome: "SKIPPED",
          selectedOptionSnapshot: null,
          awardedMarks: 0,
        });
      } else if (item.selectedOption === item.questionVersion.correctOption) {
        correctCount += 1;
        itemResults.push({
          attemptItemId: item.id,
          outcome: "CORRECT",
          selectedOptionSnapshot: item.selectedOption,
          awardedMarks: 1,
        });
      } else {
        incorrectCount += 1;
        itemResults.push({
          attemptItemId: item.id,
          outcome: "INCORRECT",
          selectedOptionSnapshot: item.selectedOption,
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
      const insertedDay = await tx.$queryRaw<{ activityDate: string }[]>`
        INSERT INTO student_practice_days (
          student_id, activity_date, qualifying_attempt_count, answered_question_count
        ) VALUES (
          ${studentId}::uuid,
          (${now}::timestamptz AT TIME ZONE 'Asia/Karachi')::date,
          1,
          ${answeredQuestionCount}
        )
        ON CONFLICT (student_id, activity_date) DO NOTHING
        RETURNING to_char(activity_date, 'YYYY-MM-DD') AS "activityDate"
      `;
      streakDayEarned = insertedDay.length === 1;
      if (!streakDayEarned) await tx.$executeRaw`
        UPDATE student_practice_days SET
          qualifying_attempt_count = student_practice_days.qualifying_attempt_count + 1,
          answered_question_count = student_practice_days.answered_question_count + ${answeredQuestionCount}
        WHERE student_id = ${studentId}::uuid
          AND activity_date = (${now}::timestamptz AT TIME ZONE 'Asia/Karachi')::date
      `;
    }

    await tx.attemptItemResult.createMany({
      data: itemResults,
    });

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
    };
  }, { maxWait: 10000, timeout: 20000 });
}

export async function reportIntegrityIncident(
  studentId: string,
  attemptId: string,
  input: ReportIncidentInput,
  sessionBinding: string,
): Promise<IncidentReportResultDTO> {
  return getDb().$transaction(async (tx) => {
    const lease = await assertValidLease(
      tx,
      studentId,
      attemptId,
      input.leaseToken,
      sessionBinding,
    );

    const attempt = await tx.attempt.findFirst({
      where: { id: attemptId, studentId },
      select: { id: true, status: true, policySnapshot: true },
    });

    if (!attempt) {
      throw new DomainError("NOT_FOUND", "Attempt not found", 404);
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
