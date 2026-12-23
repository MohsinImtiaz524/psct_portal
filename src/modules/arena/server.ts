import "server-only";
import type { Prisma } from "@/generated/prisma/client";

import { getDb } from "@/lib/server/db";
import { isArenaEnabled } from "./flag";
import { karachiDateKey } from "./time";
import {
  applyDailyActivity,
  rollStreakToDate,
  scheduleRestDayChange,
  type DailyProgressSnapshot,
  type StreakStateSnapshot,
} from "./streaks";
import { deduplicateXpAwards, type XpAwardCandidate } from "./xp";
import { evaluateNewBadges, type ArenaBadgeCode, type BadgeEvaluationInput } from "./badges";

export async function getOrInitArenaState(studentId: string, now: Date = new Date()) {
  if (!isArenaEnabled()) return null;
  const db = getDb();
  const todayKey = karachiDateKey(now);

  return db.$transaction(async (tx) => {
    const existing = await tx.arenaStudentState.upsert({
      where: { studentId },
      create: { studentId, lastEvaluatedDate: todayKey },
      update: {},
    });

    const rolled = rollStreakToDate(existing, todayKey);
    if (
      rolled.currentStreak !== existing.currentStreak ||
      rolled.shields !== existing.shields ||
      rolled.restDayOfWeek !== existing.restDayOfWeek ||
      rolled.lastEvaluatedDate !== existing.lastEvaluatedDate
    ) {
      return tx.arenaStudentState.update({
        where: { studentId },
        data: {
          currentStreak: rolled.currentStreak,
          shields: rolled.shields,
          restDayOfWeek: rolled.restDayOfWeek,
          pendingRestDayOfWeek: rolled.pendingRestDayOfWeek,
          pendingRestEffectiveWeek: rolled.pendingRestEffectiveWeek,
          lastEvaluatedDate: rolled.lastEvaluatedDate,
        },
      });
    }
    return existing;
  });
}

export async function updateRestDay(studentId: string, dayOfWeek: number, now: Date = new Date()) {
  if (!isArenaEnabled()) return null;
  const db = getDb();
  const todayKey = karachiDateKey(now);

  return db.$transaction(async (tx) => {
    const current = await tx.arenaStudentState.upsert({
      where: { studentId },
      create: { studentId, lastEvaluatedDate: todayKey },
      update: {},
    });
    const next = scheduleRestDayChange(current, dayOfWeek, now);
    return tx.arenaStudentState.update({
      where: { studentId },
      data: {
        restDayOfWeek: next.restDayOfWeek,
        pendingRestDayOfWeek: next.pendingRestDayOfWeek,
        pendingRestEffectiveWeek: next.pendingRestEffectiveWeek,
      },
    });
  });
}

/**
 * Atomically records XP awards (idempotent via unique studentId + idempotencyKey)
 * and updates totalXp, daily progress, and streak state.
 */
export async function recordArenaProgressAndXp(input: {
  studentId: string;
  now?: Date;
  deltaAnswered: number;
  deltaNewAnswered: number;
  deltaCorrect: number;
  deltaMistakesFixed: number;
  completedTopicSet: boolean;
  hasNoNewQuestionsLeft: boolean;
  oldMistakesAvailableCount: number;
  answerAndSetAwards: XpAwardCandidate[];
}, transaction?: Prisma.TransactionClient) {
  if (!isArenaEnabled()) return null;
  const db = getDb();
  const now = input.now ?? new Date();
  const todayKey = karachiDateKey(now);

  const write = async (tx: Prisma.TransactionClient) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${input.studentId}::uuid FOR UPDATE`;
    const stateRow = await tx.arenaStudentState.upsert({
      where: { studentId: input.studentId },
      create: { studentId: input.studentId, lastEvaluatedDate: todayKey },
      update: {},
    });

    const dailyRow = await tx.arenaDailyProgress.upsert({
      where: { studentId_activityDate: { studentId: input.studentId, activityDate: todayKey } },
      create: { studentId: input.studentId, activityDate: todayKey },
      update: {},
    });

    const stateSnapshot: StreakStateSnapshot = {
      currentStreak: stateRow.currentStreak,
      bestStreak: stateRow.bestStreak,
      shields: stateRow.shields,
      lastCountedDate: stateRow.lastCountedDate,
      lastEvaluatedDate: stateRow.lastEvaluatedDate,
      restDayOfWeek: stateRow.restDayOfWeek,
      pendingRestDayOfWeek: stateRow.pendingRestDayOfWeek,
      pendingRestEffectiveWeek: stateRow.pendingRestEffectiveWeek,
    };

    const dailySnapshot: DailyProgressSnapshot = {
      activityDate: dailyRow.activityDate,
      answeredCount: dailyRow.answeredCount,
      newAnsweredCount: dailyRow.newAnsweredCount,
      correctCount: dailyRow.correctCount,
      mistakesFixedCount: dailyRow.mistakesFixedCount,
      topicSetCompleted: dailyRow.topicSetCompleted,
      useFallbackNewQuest: dailyRow.useFallbackNewQuest,
      useFallbackFixQuest: dailyRow.useFallbackFixQuest,
      streakCounted: dailyRow.streakCounted,
      questNewAwarded: Boolean(dailyRow.questNewAwardedAt),
      questFixAwarded: Boolean(dailyRow.questFixAwardedAt),
      questTopicAwarded: Boolean(dailyRow.questTopicAwardedAt),
      questAllAwarded: Boolean(dailyRow.questAllAwardedAt),
    };

    const { state, daily, xpAwards: streakAndQuestAwards } = applyDailyActivity(
      stateSnapshot,
      dailySnapshot,
      {
        todayKey,
        deltaAnswered: input.deltaAnswered,
        deltaNewAnswered: input.deltaNewAnswered,
        deltaCorrect: input.deltaCorrect,
        deltaMistakesFixed: input.deltaMistakesFixed,
        completedTopicSet: input.completedTopicSet,
        hasNoNewQuestionsLeft: input.hasNoNewQuestionsLeft,
        oldMistakesAvailableCount: input.oldMistakesAvailableCount,
      },
    );

    const allCandidates = [...input.answerAndSetAwards, ...streakAndQuestAwards];
    const candidateKeys = allCandidates.map((c) => c.idempotencyKey);
    const existingAwards = candidateKeys.length
      ? await tx.arenaXpAward.findMany({
          where: { studentId: input.studentId, idempotencyKey: { in: candidateKeys } },
          select: { idempotencyKey: true },
        })
      : [];

    const existingKeys = new Set(existingAwards.map((a) => a.idempotencyKey));
    const toInsert = deduplicateXpAwards(allCandidates, existingKeys);

    let paidXp = 0;
    if (toInsert.length > 0) {
      const inserted = await tx.arenaXpAward.createManyAndReturn({
        data: toInsert.map((award) => ({
          studentId: input.studentId,
          eventType: award.eventType,
          xp: award.xp,
          idempotencyKey: award.idempotencyKey,
          activityDate: award.activityDate,
          questionId: award.questionId ?? null,
          topicId: award.topicId ?? null,
          attemptId: award.attemptId ?? null,
          awardedAt: now,
        })),
        skipDuplicates: true,
      });
      paidXp = inserted.reduce((sum, a) => sum + a.xp, 0);
    }

    const updatedState = await tx.arenaStudentState.update({
      where: { studentId: input.studentId },
      data: {
        totalXp: { increment: paidXp },
        currentStreak: state.currentStreak,
        bestStreak: state.bestStreak,
        shields: state.shields,
        lastCountedDate: state.lastCountedDate,
        lastEvaluatedDate: state.lastEvaluatedDate,
        restDayOfWeek: state.restDayOfWeek,
        pendingRestDayOfWeek: state.pendingRestDayOfWeek,
        pendingRestEffectiveWeek: state.pendingRestEffectiveWeek,
      },
    });

    await tx.arenaDailyProgress.update({
      where: { studentId_activityDate: { studentId: input.studentId, activityDate: todayKey } },
      data: {
        answeredCount: daily.answeredCount,
        newAnsweredCount: daily.newAnsweredCount,
        correctCount: daily.correctCount,
        mistakesFixedCount: daily.mistakesFixedCount,
        topicSetCompleted: daily.topicSetCompleted,
        useFallbackNewQuest: daily.useFallbackNewQuest,
        useFallbackFixQuest: daily.useFallbackFixQuest,
        streakCounted: daily.streakCounted,
        questNewAwardedAt: daily.questNewAwarded ? dailyRow.questNewAwardedAt ?? now : null,
        questFixAwardedAt: daily.questFixAwarded ? dailyRow.questFixAwardedAt ?? now : null,
        questTopicAwardedAt: daily.questTopicAwarded ? dailyRow.questTopicAwardedAt ?? now : null,
        questAllAwardedAt: daily.questAllAwarded ? dailyRow.questAllAwardedAt ?? now : null,
      },
    });

    return {
      state: updatedState,
      paidXp,
      awardedEvents: toInsert,
      daily: {
        newQuestCompleted: daily.questNewAwarded,
        fixQuestCompleted: daily.questFixAwarded,
        topicQuestCompleted: daily.questTopicAwarded,
        allQuestsCompleted: daily.questAllAwarded,
      },
    };
  };
  return transaction ? write(transaction) : db.$transaction(write);
}

export async function awardEligibleBadges(
  studentId: string,
  input: BadgeEvaluationInput,
  transaction?: Prisma.TransactionClient,
): Promise<ArenaBadgeCode[]> {
  if (!isArenaEnabled()) return [];
  const db = getDb();

  const write = async (tx: Prisma.TransactionClient) => {
    const existing = await tx.arenaBadgeAward.findMany({
      where: { studentId },
      select: { badgeCode: true },
    });
    const alreadyEarned = new Set<ArenaBadgeCode>(
      existing.map((b) => b.badgeCode as ArenaBadgeCode),
    );
    const newlyEarned = evaluateNewBadges(input, alreadyEarned);
    if (newlyEarned.length > 0) {
      await tx.arenaBadgeAward.createMany({
        data: newlyEarned.map((badgeCode) => ({ studentId, badgeCode })),
        skipDuplicates: true,
      });
    }
    return newlyEarned;
  };
  return transaction ? write(transaction) : db.$transaction(write);
}
