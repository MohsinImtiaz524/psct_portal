import { ARENA_CONFIG } from "./config";
import { hasElapsedHours } from "./time";

export type XpEventType =
  | "FIRST_ATTEMPT_CORRECT"
  | "MISTAKE_FIXED"
  | "TOPIC_SET_COMPLETED"
  | "TOPIC_MASTERED"
  | "MOCK_COMPLETED"
  | "STREAK_7_DAY"
  | "DAILY_QUEST_NEW"
  | "DAILY_QUEST_FIX"
  | "DAILY_QUEST_TOPIC"
  | "DAILY_QUEST_ALL";

export interface XpAwardCandidate {
  eventType: XpEventType;
  xp: number;
  idempotencyKey: string;
  activityDate: string;
  questionId?: string;
  topicId?: string;
  attemptId?: string;
}

export const xpKey = {
  firstAttemptCorrect: (questionId: string) => `first_correct:${questionId}`,
  mistakeFixed: (questionId: string) => `mistake_fix:${questionId}`,
  topicSet: (topicId: string, activityDate: string) => `topic_set:${topicId}:${activityDate}`,
  topicMastery: (topicId: string) => `topic_mastery:${topicId}`,
  mockCompleted: (mockKey: string) => `mock:${mockKey}`,
  streak7Day: (activityDate: string) => `streak_7day:${activityDate}`,
  dailyQuestNew: (activityDate: string) => `daily_quest_new:${activityDate}`,
  dailyQuestFix: (activityDate: string) => `daily_quest_fix:${activityDate}`,
  dailyQuestTopic: (activityDate: string) => `daily_quest_topic:${activityDate}`,
  dailyQuestAll: (activityDate: string) => `daily_quest_all:${activityDate}`,
};

export interface AnswerXpInput {
  questionId: string;
  attemptId?: string;
  activityDate: string;
  isFirstEverAttempt: boolean;
  isCorrect: boolean;
  latestMissAt: Date | null;
  alreadyAwardedMistakeFix: boolean;
  answeredAt: Date;
}

export function evaluateAnswerXp(input: AnswerXpInput): XpAwardCandidate | null {
  if (!input.isCorrect) return null;

  if (input.isFirstEverAttempt) {
    return {
      eventType: "FIRST_ATTEMPT_CORRECT",
      xp: ARENA_CONFIG.xp.firstAttemptCorrect,
      idempotencyKey: xpKey.firstAttemptCorrect(input.questionId),
      activityDate: input.activityDate,
      questionId: input.questionId,
      attemptId: input.attemptId,
    };
  }

  if (
    !input.alreadyAwardedMistakeFix &&
    input.latestMissAt !== null &&
    hasElapsedHours(input.latestMissAt, input.answeredAt, ARENA_CONFIG.xp.mistakeFixCooldownHours)
  ) {
    return {
      eventType: "MISTAKE_FIXED",
      xp: ARENA_CONFIG.xp.mistakeFixedAfter24h,
      idempotencyKey: xpKey.mistakeFixed(input.questionId),
      activityDate: input.activityDate,
      questionId: input.questionId,
      attemptId: input.attemptId,
    };
  }

  return null;
}

export function evaluateTopicSetXp(input: {
  topicId: string;
  attemptId?: string;
  activityDate: string;
  totalQuestions: number;
  answeredQuestions: number;
}): XpAwardCandidate | null {
  if (
    input.totalQuestions < ARENA_CONFIG.xp.topicSetMinQuestions ||
    input.answeredQuestions < input.totalQuestions
  ) {
    return null;
  }

  return {
    eventType: "TOPIC_SET_COMPLETED",
    xp: ARENA_CONFIG.xp.topicSetCompleted,
    idempotencyKey: xpKey.topicSet(input.topicId, input.activityDate),
    activityDate: input.activityDate,
    topicId: input.topicId,
    attemptId: input.attemptId,
  };
}

/**
 * Evaluates topic mastery: 85% correct on the last 30 different qualifying questions
 * in the topic (first attempts + answers given >=24h after the previous attempt).
 */
export function evaluateTopicMasteryXp(input: {
  topicId: string;
  activityDate: string;
  /** Most recent qualifying outcomes per distinct question, ordered newest-first. */
  recentQualifyingCorrectFlags: boolean[];
}): XpAwardCandidate | null {
  const window = input.recentQualifyingCorrectFlags.slice(0, ARENA_CONFIG.topicMastery.minDistinctQuestions);
  if (window.length < ARENA_CONFIG.topicMastery.minDistinctQuestions) return null;

  const correct = window.filter(Boolean).length;
  if (correct / window.length < ARENA_CONFIG.topicMastery.minAccuracyShare) return null;

  return {
    eventType: "TOPIC_MASTERED",
    xp: ARENA_CONFIG.xp.topicMastered,
    idempotencyKey: xpKey.topicMastery(input.topicId),
    activityDate: input.activityDate,
    topicId: input.topicId,
  };
}

export function evaluateMockCompletedXp(input: {
  mockKey: string;
  attemptId: string;
  activityDate: string;
  attemptedCount: number;
  assignedCount: number;
}): XpAwardCandidate | null {
  if (input.assignedCount <= 0) return null;
  if (input.attemptedCount / input.assignedCount < ARENA_CONFIG.xp.mockMinAttemptedShare) {
    return null;
  }

  return {
    eventType: "MOCK_COMPLETED",
    xp: ARENA_CONFIG.xp.mockCompleted,
    idempotencyKey: xpKey.mockCompleted(input.mockKey),
    activityDate: input.activityDate,
    attemptId: input.attemptId,
  };
}

/** Filters out candidates already paid or duplicated in the same batch. */
export function deduplicateXpAwards(
  candidates: XpAwardCandidate[],
  existingKeys: ReadonlySet<string>,
): XpAwardCandidate[] {
  const seen = new Set(existingKeys);
  const result: XpAwardCandidate[] = [];
  for (const item of candidates) {
    if (item.xp <= 0 || seen.has(item.idempotencyKey)) continue;
    seen.add(item.idempotencyKey);
    result.push(item);
  }
  return result;
}
