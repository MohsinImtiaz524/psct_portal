import { describe, expect, it } from "vitest";
import { evaluateNewBadges, type ArenaBadgeCode, type BadgeEvaluationInput } from "@/modules/arena/badges";

function baseInput(overrides: Partial<BadgeEvaluationInput> = {}): BadgeEvaluationInput {
  return {
    hasCompletedFirstSetOf10: false,
    maxConsecutiveFirstCorrect: 0,
    bestStreakDays: 0,
    masteredTopicCount: 0,
    hasMasteredFullSubject: false,
    chronologicalFullMockScores: [],
    mistakesFixedTotal: 0,
    ...overrides,
  };
}

describe("arena 8 badges", () => {
  it("awards every badge when its exact condition is met", () => {
    const all = evaluateNewBadges(
      baseInput({
        hasCompletedFirstSetOf10: true,
        maxConsecutiveFirstCorrect: 20,
        bestStreakDays: 7,
        masteredTopicCount: 1,
        hasMasteredFullSubject: true,
        chronologicalFullMockScores: [65, 90], // >=90 (Exam Conqueror) and 90-65=25 >= 20 (Phoenix)
        mistakesFixedTotal: 10,
      }),
      new Set(),
    );

    expect(all).toEqual<ArenaBadgeCode[]>([
      "FIRST_FLAME",
      "SHARP_MIND",
      "UNSTOPPABLE",
      "CONCEPT_MASTER",
      "SUBJECT_SCHOLAR",
      "EXAM_CONQUEROR",
      "COMEBACK_HERO",
      "PHOENIX",
    ]);
  });

  it("never awards badges twice and respects thresholds strictly", () => {
    const below = evaluateNewBadges(
      baseInput({
        maxConsecutiveFirstCorrect: 19,
        bestStreakDays: 6,
        chronologicalFullMockScores: [70, 89], // 89 < 90, 89-70=19 < 20
        mistakesFixedTotal: 9,
      }),
      new Set(),
    );
    expect(below).toEqual([]);

    const already = new Set<ArenaBadgeCode>(["FIRST_FLAME", "UNSTOPPABLE"]);
    const secondRun = evaluateNewBadges(
      baseInput({
        hasCompletedFirstSetOf10: true,
        bestStreakDays: 10,
      }),
      already,
    );
    expect(secondRun).toEqual([]);
  });
});
