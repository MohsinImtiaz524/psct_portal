import type { LeagueTierId } from "./leagues";

export interface ShareCardInput {
  nickname: string;
  readinessScore: number;
  streakDays: number;
  league: LeagueTierId;
  mistakesFixed: number;
}

/** Generates concise, privacy-safe copy for WhatsApp or LinkedIn share cards. */
export function buildShareCardText(input: ShareCardInput): string {
  const leagueName = input.league.charAt(0) + input.league.slice(1).toLowerCase();
  return [
    `${input.nickname} on NSCT Learning Arena`,
    `Readiness: ${Math.round(input.readinessScore)}/100 · ${input.streakDays}-day streak · ${leagueName} League`,
    `${input.mistakesFixed} old mistakes fixed. Practice. Progress. Conquer.`,
  ].join("\n");
}

export interface TopicWeaknessInput {
  topicId: string;
  topicName: string;
  subjectName: string;
  accuracyPercent: number;
  attemptedCount: number;
}

export interface RevisionPathItem {
  day: number;
  topicId: string;
  topicName: string;
  subjectName: string;
  focusReason: string;
}

/**
 * Turns a student's weakest topics into a focused pre-exam revision path
 * ordered by lowest accuracy first.
 */
export function buildPreExamRevisionPath(
  topics: TopicWeaknessInput[],
  daysRemaining: number,
): RevisionPathItem[] {
  const maxDays = Math.max(1, Math.min(daysRemaining, 30));
  const sorted = [...topics].sort((a, b) => {
    if (a.accuracyPercent !== b.accuracyPercent) return a.accuracyPercent - b.accuracyPercent;
    return a.attemptedCount - b.attemptedCount;
  });

  return sorted.slice(0, maxDays).map((t, idx) => ({
    day: idx + 1,
    topicId: t.topicId,
    topicName: t.topicName,
    subjectName: t.subjectName,
    focusReason:
      t.attemptedCount < 10
        ? "Needs more practice coverage"
        : `${Math.round(t.accuracyPercent)}% accuracy — high improvement potential`,
  }));
}

export interface RewardHealthInput {
  xpGrowthPercent: number;
  accuracyChangePoints: number;
}

export interface RewardHealthResult {
  healthy: boolean;
  flag: "OK" | "XP_INFLATION_WARNING";
  message: string;
}

/**
 * Core Arena trust check: if XP climbs sharply while accuracy stays flat or drops,
 * flag the reward tuning for review.
 */
export function auditRewardHealth(input: RewardHealthInput): RewardHealthResult {
  if (input.xpGrowthPercent >= 25 && input.accuracyChangePoints <= 0) {
    return {
      healthy: false,
      flag: "XP_INFLATION_WARNING",
      message: "XP is rising while accuracy is flat or falling. Review quest and XP incentives.",
    };
  }
  return {
    healthy: true,
    flag: "OK",
    message: "Reward growth aligns with learning progress.",
  };
}
