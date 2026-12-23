export const SOCIAL_RULES = {
  squad: {
    minMembers: 3,
    maxMembers: 5,
    heroWeeklyGoalsRequired: 4,
  },
  duel: {
    questionCount: 10,
  },
  topicBadge: {
    discoveryMinCorrect: 10,
    growthMinQuestions: 20,
    growthMinAccuracy: 0.7,
    masteryMinQuestions: 30,
    masteryMinAccuracy: 0.85,
    excellenceMinQuestions: 30,
    excellenceMinAccuracy: 0.9,
    excellenceHoldDays: 14,
  },
} as const;

/* ---------------- Squads ---------------- */

export function isValidSquadSize(memberCount: number): boolean {
  return (
    Number.isInteger(memberCount) &&
    memberCount >= SOCIAL_RULES.squad.minMembers &&
    memberCount <= SOCIAL_RULES.squad.maxMembers
  );
}

export interface SquadGoalStatus {
  totalProgress: number;
  target: number;
  reached: boolean;
  percent: number;
}

export function evaluateSquadWeeklyGoal(
  memberContributions: number[],
  weeklyTarget: number,
): SquadGoalStatus {
  const safeTarget = Math.max(1, weeklyTarget);
  const totalProgress = memberContributions.reduce((sum, n) => sum + Math.max(0, n), 0);
  const reached = totalProgress >= safeTarget;
  const percent = Math.min(100, Math.round((totalProgress / safeTarget) * 100));
  return { totalProgress, target: safeTarget, reached, percent };
}

export function qualifiesForSquadHeroBadge(weeklyGoalsReached: number): boolean {
  return weeklyGoalsReached >= SOCIAL_RULES.squad.heroWeeklyGoalsRequired;
}

/* ---------------- Duels ---------------- */

export interface DuelPlayerResult {
  studentId: string;
  correctCount: number;
  durationSeconds: number;
  completed: boolean;
}

export type DuelOutcome =
  | { status: "WAITING" }
  | { status: "DRAW" }
  | { status: "WIN"; winnerId: string; loserId: string; tieBrokenByTime: boolean };

export function evaluateDuelOutcome(
  playerA: DuelPlayerResult,
  playerB: DuelPlayerResult,
): DuelOutcome {
  if (!playerA.completed || !playerB.completed) {
    return { status: "WAITING" };
  }

  if (playerA.correctCount !== playerB.correctCount) {
    const aWins = playerA.correctCount > playerB.correctCount;
    return {
      status: "WIN",
      winnerId: aWins ? playerA.studentId : playerB.studentId,
      loserId: aWins ? playerB.studentId : playerA.studentId,
      tieBrokenByTime: false,
    };
  }

  if (playerA.durationSeconds !== playerB.durationSeconds) {
    const aFaster = playerA.durationSeconds < playerB.durationSeconds;
    return {
      status: "WIN",
      winnerId: aFaster ? playerA.studentId : playerB.studentId,
      loserId: aFaster ? playerB.studentId : playerA.studentId,
      tieBrokenByTime: true,
    };
  }

  return { status: "DRAW" };
}

/* ---------------- Topic Badge Evolution ---------------- */

export type TopicBadgeStage = "NONE" | "DISCOVERY" | "GROWTH" | "MASTERY" | "EXCELLENCE";

export interface TopicBadgeInput {
  totalQuestions: number;
  correctCount: number;
  /** True when the student maintained >=90% in a review at least 14 days later. */
  heldTwoWeeksLater: boolean;
}

export function evaluateTopicBadgeStage(input: TopicBadgeInput): TopicBadgeStage {
  const accuracy = input.totalQuestions > 0 ? input.correctCount / input.totalQuestions : 0;
  const r = SOCIAL_RULES.topicBadge;

  if (
    input.totalQuestions >= r.excellenceMinQuestions &&
    accuracy >= r.excellenceMinAccuracy &&
    input.heldTwoWeeksLater
  ) {
    return "EXCELLENCE";
  }

  if (input.totalQuestions >= r.masteryMinQuestions && accuracy >= r.masteryMinAccuracy) {
    return "MASTERY";
  }

  if (input.totalQuestions >= r.growthMinQuestions && accuracy >= r.growthMinAccuracy) {
    return "GROWTH";
  }

  if (input.correctCount >= r.discoveryMinCorrect) {
    return "DISCOVERY";
  }

  return "NONE";
}
