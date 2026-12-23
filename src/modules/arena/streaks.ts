import { ARENA_CONFIG } from "./config";
import { addKarachiDays, karachiIsoWeekday, karachiWeekStart, nextKarachiWeekStart } from "./time";
import { xpKey, type XpAwardCandidate } from "./xp";

export interface StreakStateSnapshot {
  currentStreak: number;
  bestStreak: number;
  shields: number;
  lastCountedDate: string | null;
  lastEvaluatedDate: string | null;
  restDayOfWeek: number | null;
  pendingRestDayOfWeek: number | null;
  pendingRestEffectiveWeek: string | null;
}

export interface DailyProgressSnapshot {
  activityDate: string;
  answeredCount: number;
  newAnsweredCount: number;
  correctCount: number;
  mistakesFixedCount: number;
  topicSetCompleted: boolean;
  useFallbackNewQuest: boolean;
  useFallbackFixQuest: boolean;
  streakCounted: boolean;
  questNewAwarded: boolean;
  questFixAwarded: boolean;
  questTopicAwarded: boolean;
  questAllAwarded: boolean;
}

/**
 * Schedules a rest day change to take effect on the following Monday (`Asia/Karachi`).
 * If the student has never set a rest day before, it takes effect immediately this week.
 */
export function scheduleRestDayChange(
  state: StreakStateSnapshot,
  newRestDayOfWeek: number,
  now: Date = new Date(),
): StreakStateSnapshot {
  if (newRestDayOfWeek < 1 || newRestDayOfWeek > 7 || !Number.isInteger(newRestDayOfWeek)) {
    throw new Error("Rest day must be an integer between 1 (Mon) and 7 (Sun).");
  }
  if (state.restDayOfWeek === null) {
    return {
      ...state,
      restDayOfWeek: newRestDayOfWeek,
      pendingRestDayOfWeek: null,
      pendingRestEffectiveWeek: null,
    };
  }
  return {
    ...state,
    pendingRestDayOfWeek: newRestDayOfWeek,
    pendingRestEffectiveWeek: nextKarachiWeekStart(now),
  };
}

function applyPendingRestDayForDate(state: StreakStateSnapshot, dateKey: string): StreakStateSnapshot {
  if (
    state.pendingRestDayOfWeek !== null &&
    state.pendingRestEffectiveWeek !== null &&
    dateKey >= state.pendingRestEffectiveWeek
  ) {
    return {
      ...state,
      restDayOfWeek: state.pendingRestDayOfWeek,
      pendingRestDayOfWeek: null,
      pendingRestEffectiveWeek: null,
    };
  }
  return state;
}

/**
 * Advances streak state through yesterday relative to `todayKey`,
 * processing missed days with rest-day protection and automatic Shield usage.
 */
export function rollStreakToDate(state: StreakStateSnapshot, todayKey: string): StreakStateSnapshot {
  let next = applyPendingRestDayForDate({ ...state }, todayKey);
  const yesterdayKey = addKarachiDays(todayKey, -1);
  if (!next.lastEvaluatedDate) {
    return { ...next, lastEvaluatedDate: yesterdayKey };
  }
  if (next.lastEvaluatedDate >= yesterdayKey) {
    return next;
  }

  let cursor = addKarachiDays(next.lastEvaluatedDate, 1);
  while (cursor < todayKey) {
    next = applyPendingRestDayForDate(next, cursor);
    const countedThatDay = next.lastCountedDate === cursor;
    if (!countedThatDay && next.currentStreak > 0) {
      const weekday = karachiIsoWeekday(cursor);
      if (next.restDayOfWeek === weekday) {
        // Rest day preserves streak without spending a Shield.
      } else if (next.shields > 0) {
        next.shields -= 1;
      } else {
        next.currentStreak = 0;
      }
    }
    cursor = addKarachiDays(cursor, 1);
  }

  next = applyPendingRestDayForDate(next, todayKey);
  next.lastEvaluatedDate = yesterdayKey;
  return next;
}

export interface DailyProgressUpdateInput {
  todayKey: string;
  deltaAnswered: number;
  deltaNewAnswered: number;
  deltaCorrect: number;
  deltaMistakesFixed: number;
  completedTopicSet: boolean;
  hasNoNewQuestionsLeft: boolean;
  oldMistakesAvailableCount: number;
}

export function applyDailyActivity(
  rawState: StreakStateSnapshot,
  rawDaily: DailyProgressSnapshot,
  input: DailyProgressUpdateInput,
): {
  state: StreakStateSnapshot;
  daily: DailyProgressSnapshot;
  xpAwards: XpAwardCandidate[];
} {
  let state = rollStreakToDate(rawState, input.todayKey);
  const daily: DailyProgressSnapshot = { ...rawDaily };
  const xpAwards: XpAwardCandidate[] = [];

  daily.answeredCount += input.deltaAnswered;
  daily.newAnsweredCount += input.deltaNewAnswered;
  daily.correctCount += input.deltaCorrect;
  daily.mistakesFixedCount += input.deltaMistakesFixed;
  if (input.completedTopicSet) daily.topicSetCompleted = true;

  if (!daily.questNewAwarded && input.hasNoNewQuestionsLeft) {
    daily.useFallbackNewQuest = true;
  }
  if (
    !daily.questFixAwarded &&
    input.oldMistakesAvailableCount < ARENA_CONFIG.dailyRun.fixMistakesTarget
  ) {
    daily.useFallbackFixQuest = true;
  }

  // 1. Streak threshold (>= 10 questions in a day)
  if (!daily.streakCounted && daily.answeredCount >= ARENA_CONFIG.streaks.minQuestionsPerDay) {
    daily.streakCounted = true;
    state = {
      ...state,
      currentStreak: state.currentStreak + 1,
      bestStreak: Math.max(state.bestStreak, state.currentStreak + 1),
      lastCountedDate: input.todayKey,
      lastEvaluatedDate: input.todayKey,
    };

    if (state.currentStreak > 0 && state.currentStreak % ARENA_CONFIG.streaks.shieldIntervalDays === 0) {
      state.shields = Math.min(ARENA_CONFIG.streaks.maxShields, state.shields + 1);
      xpAwards.push({
        eventType: "STREAK_7_DAY",
        xp: ARENA_CONFIG.xp.sevenDayStreakBonus,
        idempotencyKey: xpKey.streak7Day(input.todayKey),
        activityDate: input.todayKey,
      });
    }
  }

  // 2. Daily Run Quest 1: 15 new questions (or any 15 when none left)
  const newProgress = daily.useFallbackNewQuest ? daily.answeredCount : daily.newAnsweredCount;
  if (!daily.questNewAwarded && newProgress >= ARENA_CONFIG.dailyRun.newQuestionsTarget) {
    daily.questNewAwarded = true;
    xpAwards.push({
      eventType: "DAILY_QUEST_NEW",
      xp: ARENA_CONFIG.dailyRun.newQuestionsBonusXp,
      idempotencyKey: xpKey.dailyQuestNew(input.todayKey),
      activityDate: input.todayKey,
    });
  }

  // 3. Daily Run Quest 2: Fix 5 old mistakes (or get 10 correct fallback)
  const fixDone = daily.useFallbackFixQuest
    ? daily.correctCount >= ARENA_CONFIG.dailyRun.fixMistakesFallbackCorrectTarget
    : daily.mistakesFixedCount >= ARENA_CONFIG.dailyRun.fixMistakesTarget;
  if (!daily.questFixAwarded && fixDone) {
    daily.questFixAwarded = true;
    xpAwards.push({
      eventType: "DAILY_QUEST_FIX",
      xp: ARENA_CONFIG.dailyRun.fixMistakesBonusXp,
      idempotencyKey: xpKey.dailyQuestFix(input.todayKey),
      activityDate: input.todayKey,
    });
  }

  // 4. Daily Run Quest 3: Finish one topic set
  if (!daily.questTopicAwarded && daily.topicSetCompleted) {
    daily.questTopicAwarded = true;
    xpAwards.push({
      eventType: "DAILY_QUEST_TOPIC",
      xp: ARENA_CONFIG.dailyRun.topicSetBonusXp,
      idempotencyKey: xpKey.dailyQuestTopic(input.todayKey),
      activityDate: input.todayKey,
    });
  }

  // 5. All three quests bonus (+25 XP)
  if (
    !daily.questAllAwarded &&
    daily.questNewAwarded &&
    daily.questFixAwarded &&
    daily.questTopicAwarded
  ) {
    daily.questAllAwarded = true;
    xpAwards.push({
      eventType: "DAILY_QUEST_ALL",
      xp: ARENA_CONFIG.dailyRun.allThreeBonusXp,
      idempotencyKey: xpKey.dailyQuestAll(input.todayKey),
      activityDate: input.todayKey,
    });
  }

  return { state, daily, xpAwards };
}

/** Helper to check if a week key is in the current or future Karachi week. */
export function isCurrentOrFutureWeek(weekStartKey: string, now: Date = new Date()): boolean {
  return weekStartKey >= karachiWeekStart(now);
}
