import { describe, expect, it } from "vitest";
import {
  applyDailyActivity,
  rollStreakToDate,
  scheduleRestDayChange,
  type DailyProgressSnapshot,
  type StreakStateSnapshot,
} from "@/modules/arena/streaks";

function baseState(overrides: Partial<StreakStateSnapshot> = {}): StreakStateSnapshot {
  return {
    currentStreak: 0,
    bestStreak: 0,
    shields: 0,
    lastCountedDate: null,
    lastEvaluatedDate: null,
    restDayOfWeek: null,
    pendingRestDayOfWeek: null,
    pendingRestEffectiveWeek: null,
    ...overrides,
  };
}

function emptyDaily(activityDate: string): DailyProgressSnapshot {
  return {
    activityDate,
    answeredCount: 0,
    newAnsweredCount: 0,
    correctCount: 0,
    mistakesFixedCount: 0,
    topicSetCompleted: false,
    useFallbackNewQuest: false,
    useFallbackFixQuest: false,
    streakCounted: false,
    questNewAwarded: false,
    questFixAwarded: false,
    questTopicAwarded: false,
    questAllAwarded: false,
  };
}

describe("arena Daily Run & forgiving streaks", () => {
  it("counts a day at 10 questions and earns Shield + 100 XP every 7th streak day (max 2 Shields)", () => {
    const state = baseState({
      currentStreak: 6,
      bestStreak: 6,
      shields: 1,
      lastCountedDate: "2026-12-20",
      lastEvaluatedDate: "2026-12-20",
    });

    const result = applyDailyActivity(state, emptyDaily("2026-12-21"), {
      todayKey: "2026-12-21",
      deltaAnswered: 10,
      deltaNewAnswered: 10,
      deltaCorrect: 8,
      deltaMistakesFixed: 0,
      completedTopicSet: false,
      hasNoNewQuestionsLeft: false,
      oldMistakesAvailableCount: 5,
    });

    expect(result.state.currentStreak).toBe(7);
    expect(result.state.bestStreak).toBe(7);
    expect(result.state.shields).toBe(2);
    expect(result.xpAwards.some((a) => a.eventType === "STREAK_7_DAY" && a.xp === 100)).toBe(true);
  });

  it("preserves streak on chosen rest day and applies rest day changes next Monday", () => {
    // 2026-12-21 is Monday; rest day currently Sunday (7). Change to Tuesday (2) -> effective 2026-12-28.
    const initial = baseState({
      currentStreak: 5,
      bestStreak: 5,
      shields: 0,
      lastCountedDate: "2026-12-20",
      lastEvaluatedDate: "2026-12-20",
      restDayOfWeek: 7,
    });

    const scheduled = scheduleRestDayChange(initial, 2, new Date("2026-12-21T10:00:00Z"));
    expect(scheduled.restDayOfWeek).toBe(7);
    expect(scheduled.pendingRestDayOfWeek).toBe(2);
    expect(scheduled.pendingRestEffectiveWeek).toBe("2026-12-28");

    // Missed Tuesday 2026-12-22 (before effective week) with 0 shields -> resets streak
    const afterTue = rollStreakToDate(scheduled, "2026-12-23");
    expect(afterTue.currentStreak).toBe(0);

    // Next week: 2026-12-29 is Tuesday (now active rest day!) -> preserves streak
    const nextWeekState = baseState({
      currentStreak: 4,
      bestStreak: 5,
      shields: 0,
      lastCountedDate: "2026-12-28",
      lastEvaluatedDate: "2026-12-28",
      restDayOfWeek: 7,
      pendingRestDayOfWeek: 2,
      pendingRestEffectiveWeek: "2026-12-28",
    });
    const afterNextTue = rollStreakToDate(nextWeekState, "2026-12-30");
    expect(afterNextTue.restDayOfWeek).toBe(2);
    expect(afterNextTue.currentStreak).toBe(4);
  });

  it("auto-consumes a Shield on a missed non-rest day and resets when Shields run out", () => {
    const state = baseState({
      currentStreak: 8,
      bestStreak: 8,
      shields: 1,
      lastCountedDate: "2026-12-20",
      lastEvaluatedDate: "2026-12-20",
    });

    // Missed Dec 21 -> uses 1 Shield, keeps streak 8
    const dec22 = rollStreakToDate(state, "2026-12-22");
    expect(dec22.shields).toBe(0);
    expect(dec22.currentStreak).toBe(8);

    // Missed Dec 22 too -> 0 Shields left, resets streak to 0
    const dec23 = rollStreakToDate(dec22, "2026-12-23");
    expect(dec23.currentStreak).toBe(0);
  });

  it("awards all 3 Daily Run quests + 25 all-three bonus and supports fallback quests", () => {
    const state = baseState();
    const res = applyDailyActivity(state, emptyDaily("2026-12-21"), {
      todayKey: "2026-12-21",
      deltaAnswered: 15,
      deltaNewAnswered: 0,
      deltaCorrect: 10,
      deltaMistakesFixed: 0,
      completedTopicSet: true,
      hasNoNewQuestionsLeft: true,
      oldMistakesAvailableCount: 2,
    });

    expect(res.daily.useFallbackNewQuest).toBe(true);
    expect(res.daily.useFallbackFixQuest).toBe(true);
    expect(res.xpAwards.map((a) => a.eventType)).toEqual([
      "DAILY_QUEST_NEW",
      "DAILY_QUEST_FIX",
      "DAILY_QUEST_TOPIC",
      "DAILY_QUEST_ALL",
    ]);
    expect(res.xpAwards.reduce((s, a) => s + a.xp, 0)).toBe(40 + 30 + 60 + 25);
  });
});
