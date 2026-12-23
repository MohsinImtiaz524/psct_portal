import { describe, expect, it } from "vitest";
import {
  calculateReadinessScore,
  computeReadinessFromParts,
  readinessBandForScore,
} from "@/modules/arena/readiness";

describe("arena Readiness Score", () => {
  it("matches the plan test case: 40, 70, 60, 50 -> 57", () => {
    expect(
      computeReadinessFromParts({ coverage: 40, accuracy: 70, mocks: 60, retention: 50 }),
    ).toBe(57);
    expect(readinessBandForScore(57)).toBe("Building");
  });

  it("treats missing data as 0 and returns unlock hints", () => {
    const empty = calculateReadinessScore({
      topicsPracticedCount: 0,
      totalTopicsCount: 20,
      last100FirstAttemptCorrect: [],
      last3MockScores: [],
      last50RetentionCorrect: [],
    });

    expect(empty.total).toBe(0);
    expect(empty.band).toBe("Warming Up");
    expect(empty.coverage.hasData).toBe(false);
    expect(empty.coverage.unlockHint).toBeTruthy();
    expect(empty.accuracy.unlockHint).toBeTruthy();
    expect(empty.mocks.unlockHint).toBeTruthy();
    expect(empty.retention.unlockHint).toBeTruthy();
  });

  it("matches hand calculations for three sample students", () => {
    // Student A: Warming Up (coverage 20%, accuracy 50%, no mocks, retention 40%)
    // 0.25*20 + 0.30*50 + 0.30*0 + 0.15*40 = 5 + 15 + 0 + 6 = 26
    const studentA = calculateReadinessScore({
      topicsPracticedCount: 4,
      totalTopicsCount: 20,
      last100FirstAttemptCorrect: [true, false, true, false],
      last3MockScores: [],
      last50RetentionCorrect: [true, true, false, false, false],
    });
    expect(studentA.total).toBe(26);
    expect(studentA.band).toBe("Warming Up");

    // Student B: Strong (coverage 60%, accuracy 75%, mocks [60, 70, 80] avg 70%, retention 80%)
    // 0.25*60 + 0.30*75 + 0.30*70 + 0.15*80 = 15 + 22.5 + 21 + 12 = 70.5 -> 71
    const studentB = calculateReadinessScore({
      topicsPracticedCount: 12,
      totalTopicsCount: 20,
      last100FirstAttemptCorrect: [true, true, true, false],
      last3MockScores: [60, 70, 80],
      last50RetentionCorrect: [true, true, true, true, false],
    });
    expect(studentB.total).toBe(71);
    expect(studentB.band).toBe("Strong");

    // Student C: Exam Ready (coverage 90%, accuracy 90%, mocks [85, 90, 95] avg 90%, retention 80%)
    // 0.25*90 + 0.30*90 + 0.30*90 + 0.15*80 = 22.5 + 27 + 27 + 12 = 88.5 -> 89
    const studentC = calculateReadinessScore({
      topicsPracticedCount: 18,
      totalTopicsCount: 20,
      last100FirstAttemptCorrect: Array.from({ length: 10 }, (_, i) => i < 9),
      last3MockScores: [85, 90, 95],
      last50RetentionCorrect: Array.from({ length: 5 }, (_, i) => i < 4),
    });
    expect(studentC.total).toBe(89);
    expect(studentC.band).toBe("Exam Ready");
  });
});
