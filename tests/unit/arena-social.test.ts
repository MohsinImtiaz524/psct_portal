import { describe, expect, it } from "vitest";
import {
  evaluateDuelOutcome,
  evaluateSquadWeeklyGoal,
  evaluateTopicBadgeStage,
  isValidSquadSize,
  qualifiesForSquadHeroBadge,
} from "@/modules/arena/social";

describe("arena phase 8: squads, duels & badge evolution", () => {
  it("validates squad size (3-5), weekly goals, and Squad Hero badge", () => {
    expect(isValidSquadSize(2)).toBe(false);
    expect(isValidSquadSize(3)).toBe(true);
    expect(isValidSquadSize(5)).toBe(true);
    expect(isValidSquadSize(6)).toBe(false);

    expect(evaluateSquadWeeklyGoal([20, 30, 50], 100)).toEqual({
      totalProgress: 100,
      target: 100,
      reached: true,
      percent: 100,
    });
    expect(evaluateSquadWeeklyGoal([10, 15, 25], 100)).toEqual({
      totalProgress: 50,
      target: 100,
      reached: false,
      percent: 50,
    });

    expect(qualifiesForSquadHeroBadge(3)).toBe(false);
    expect(qualifiesForSquadHeroBadge(4)).toBe(true);
  });

  it("resolves async duels cleanly (waiting, win, time tie-break, draw)", () => {
    expect(
      evaluateDuelOutcome(
        { studentId: "a", correctCount: 8, durationSeconds: 90, completed: true },
        { studentId: "b", correctCount: 0, durationSeconds: 0, completed: false },
      ),
    ).toEqual({ status: "WAITING" });

    expect(
      evaluateDuelOutcome(
        { studentId: "a", correctCount: 9, durationSeconds: 120, completed: true },
        { studentId: "b", correctCount: 7, durationSeconds: 80, completed: true },
      ),
    ).toEqual({ status: "WIN", winnerId: "a", loserId: "b", tieBrokenByTime: false });

    expect(
      evaluateDuelOutcome(
        { studentId: "a", correctCount: 8, durationSeconds: 100, completed: true },
        { studentId: "b", correctCount: 8, durationSeconds: 85, completed: true },
      ),
    ).toEqual({ status: "WIN", winnerId: "b", loserId: "a", tieBrokenByTime: true });

    expect(
      evaluateDuelOutcome(
        { studentId: "a", correctCount: 8, durationSeconds: 85, completed: true },
        { studentId: "b", correctCount: 8, durationSeconds: 85, completed: true },
      ),
    ).toEqual({ status: "DRAW" });
  });

  it("evolves topic badges through all 4 stages", () => {
    expect(
      evaluateTopicBadgeStage({ totalQuestions: 12, correctCount: 9, heldTwoWeeksLater: false }),
    ).toBe("NONE");
    expect(
      evaluateTopicBadgeStage({ totalQuestions: 15, correctCount: 10, heldTwoWeeksLater: false }),
    ).toBe("DISCOVERY");
    expect(
      evaluateTopicBadgeStage({ totalQuestions: 20, correctCount: 14, heldTwoWeeksLater: false }),
    ).toBe("GROWTH");
    expect(
      evaluateTopicBadgeStage({ totalQuestions: 30, correctCount: 26, heldTwoWeeksLater: false }),
    ).toBe("MASTERY");
    expect(
      evaluateTopicBadgeStage({ totalQuestions: 30, correctCount: 27, heldTwoWeeksLater: false }),
    ).toBe("MASTERY");
    expect(
      evaluateTopicBadgeStage({ totalQuestions: 30, correctCount: 27, heldTwoWeeksLater: true }),
    ).toBe("EXCELLENCE");
  });
});
