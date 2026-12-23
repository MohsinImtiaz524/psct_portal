import { ARENA_CONFIG } from "./config";

export type ArenaBadgeCode =
  | "FIRST_FLAME"
  | "SHARP_MIND"
  | "UNSTOPPABLE"
  | "CONCEPT_MASTER"
  | "SUBJECT_SCHOLAR"
  | "EXAM_CONQUEROR"
  | "COMEBACK_HERO"
  | "PHOENIX";

export interface BadgeDefinition {
  code: ArenaBadgeCode;
  name: string;
  description: string;
  secret: boolean;
}

export const ARENA_BADGES: Record<ArenaBadgeCode, BadgeDefinition> = {
  FIRST_FLAME: {
    code: "FIRST_FLAME",
    name: "First Flame",
    description: "Finish a first set of 10 questions.",
    secret: false,
  },
  SHARP_MIND: {
    code: "SHARP_MIND",
    name: "Sharp Mind",
    description: "Get 20 first attempts correct in a row.",
    secret: false,
  },
  UNSTOPPABLE: {
    code: "UNSTOPPABLE",
    name: "Unstoppable",
    description: "Reach a 7-day practice streak.",
    secret: false,
  },
  CONCEPT_MASTER: {
    code: "CONCEPT_MASTER",
    name: "Concept Master",
    description: "Master your first topic.",
    secret: false,
  },
  SUBJECT_SCHOLAR: {
    code: "SUBJECT_SCHOLAR",
    name: "Subject Scholar",
    description: "Master every topic in one subject.",
    secret: false,
  },
  EXAM_CONQUEROR: {
    code: "EXAM_CONQUEROR",
    name: "Exam Conqueror",
    description: "Score 90% or more on a full mock.",
    secret: false,
  },
  COMEBACK_HERO: {
    code: "COMEBACK_HERO",
    name: "Comeback Hero",
    description: "Fix 10 missed questions, each 24+ hours later.",
    secret: false,
  },
  PHOENIX: {
    code: "PHOENIX",
    name: "Phoenix",
    description: "Score 20 points above your first full mock.",
    secret: true,
  },
};

export interface BadgeEvaluationInput {
  /** Whether the student has finished at least one set of >= 10 questions. */
  hasCompletedFirstSetOf10: boolean;
  /** Highest consecutive first-attempt correct run achieved. */
  maxConsecutiveFirstCorrect: number;
  /** Current or best streak in days. */
  bestStreakDays: number;
  /** Total topics mastered by this student. */
  masteredTopicCount: number;
  /** Whether at least one subject has all of its active topics mastered. */
  hasMasteredFullSubject: boolean;
  /** Full mock scores in chronological order (oldest first). */
  chronologicalFullMockScores: number[];
  /** Total distinct missed questions fixed >= 24 hours later. */
  mistakesFixedTotal: number;
}

export function evaluateNewBadges(
  input: BadgeEvaluationInput,
  alreadyEarned: ReadonlySet<ArenaBadgeCode>,
): ArenaBadgeCode[] {
  const earned: ArenaBadgeCode[] = [];

  const grant = (code: ArenaBadgeCode, condition: boolean) => {
    if (condition && !alreadyEarned.has(code)) earned.push(code);
  };

  grant("FIRST_FLAME", input.hasCompletedFirstSetOf10);
  grant("SHARP_MIND", input.maxConsecutiveFirstCorrect >= ARENA_CONFIG.badges.sharpMindStreak);
  grant("UNSTOPPABLE", input.bestStreakDays >= ARENA_CONFIG.badges.unstoppableStreakDays);
  grant("CONCEPT_MASTER", input.masteredTopicCount >= 1);
  grant("SUBJECT_SCHOLAR", input.hasMasteredFullSubject);

  const bestMock = input.chronologicalFullMockScores.length
    ? Math.max(...input.chronologicalFullMockScores)
    : null;
  grant(
    "EXAM_CONQUEROR",
    bestMock !== null && bestMock >= ARENA_CONFIG.badges.examConquerorMinPercent,
  );

  grant("COMEBACK_HERO", input.mistakesFixedTotal >= ARENA_CONFIG.badges.comebackHeroFixedCount);

  const firstMock = input.chronologicalFullMockScores[0];
  const hasPhoenix =
    input.chronologicalFullMockScores.length >= 2 &&
    input.chronologicalFullMockScores
      .slice(1)
      .some((score) => score - firstMock >= ARENA_CONFIG.badges.phoenixMinGainPoints);
  grant("PHOENIX", hasPhoenix);

  return earned;
}
