import { describe, expect, it } from "vitest";
import {
  deduplicateXpAwards,
  evaluateAnswerXp,
  evaluateMockCompletedXp,
  evaluateTopicMasteryXp,
  evaluateTopicSetXp,
  xpKey,
} from "@/modules/arena/xp";

describe("arena XP rules", () => {
  const date = "2026-12-21";

  it("awards +10 for first-ever correct attempt and 0 for wrong or repeat", () => {
    const first = evaluateAnswerXp({
      questionId: "q1",
      activityDate: date,
      isFirstEverAttempt: true,
      isCorrect: true,
      latestMissAt: null,
      alreadyAwardedMistakeFix: false,
      answeredAt: new Date("2026-12-21T10:00:00Z"),
    });
    expect(first?.xp).toBe(10);
    expect(first?.eventType).toBe("FIRST_ATTEMPT_CORRECT");

    const wrong = evaluateAnswerXp({
      questionId: "q2",
      activityDate: date,
      isFirstEverAttempt: true,
      isCorrect: false,
      latestMissAt: null,
      alreadyAwardedMistakeFix: false,
      answeredAt: new Date("2026-12-21T10:00:00Z"),
    });
    expect(wrong).toBeNull();
  });

  it("awards +6 for fixing a missed question >=24h later, once per question", () => {
    const missTime = new Date("2026-12-20T10:00:00Z");

    const tooSoon = evaluateAnswerXp({
      questionId: "q1",
      activityDate: date,
      isFirstEverAttempt: false,
      isCorrect: true,
      latestMissAt: missTime,
      alreadyAwardedMistakeFix: false,
      answeredAt: new Date("2026-12-21T09:59:59Z"),
    });
    expect(tooSoon).toBeNull();

    const eligible = evaluateAnswerXp({
      questionId: "q1",
      activityDate: date,
      isFirstEverAttempt: false,
      isCorrect: true,
      latestMissAt: missTime,
      alreadyAwardedMistakeFix: false,
      answeredAt: new Date("2026-12-21T10:00:00Z"),
    });
    expect(eligible?.xp).toBe(6);
    expect(eligible?.eventType).toBe("MISTAKE_FIXED");

    const alreadyPaid = evaluateAnswerXp({
      questionId: "q1",
      activityDate: date,
      isFirstEverAttempt: false,
      isCorrect: true,
      latestMissAt: missTime,
      alreadyAwardedMistakeFix: true,
      answeredAt: new Date("2026-12-22T10:00:00Z"),
    });
    expect(alreadyPaid).toBeNull();
  });

  it("awards +30 for topic set >=10 all answered, once per topic per day", () => {
    expect(
      evaluateTopicSetXp({ topicId: "t1", activityDate: date, totalQuestions: 9, answeredQuestions: 9 }),
    ).toBeNull();
    expect(
      evaluateTopicSetXp({ topicId: "t1", activityDate: date, totalQuestions: 10, answeredQuestions: 9 }),
    ).toBeNull();

    const awarded = evaluateTopicSetXp({
      topicId: "t1",
      activityDate: date,
      totalQuestions: 10,
      answeredQuestions: 10,
    });
    expect(awarded?.xp).toBe(30);
    expect(awarded?.idempotencyKey).toBe(xpKey.topicSet("t1", date));
  });

  it("awards +100 for topic mastery at 85% of last 30 distinct qualifying questions", () => {
    // 25/30 = 83.3% -> not mastered
    const below = Array.from({ length: 30 }, (_, i) => i < 25);
    expect(
      evaluateTopicMasteryXp({ topicId: "t1", activityDate: date, recentQualifyingCorrectFlags: below }),
    ).toBeNull();

    // 26/30 = 86.7% -> mastered
    const above = Array.from({ length: 30 }, (_, i) => i < 26);
    const mastered = evaluateTopicMasteryXp({
      topicId: "t1",
      activityDate: date,
      recentQualifyingCorrectFlags: above,
    });
    expect(mastered?.xp).toBe(100);
    expect(mastered?.eventType).toBe("TOPIC_MASTERED");
  });

  it("awards +75 for mock with >=80% attempted", () => {
    expect(
      evaluateMockCompletedXp({
        mockKey: "m1",
        attemptId: "a1",
        activityDate: date,
        attemptedCount: 79,
        assignedCount: 100,
      }),
    ).toBeNull();

    const mock = evaluateMockCompletedXp({
      mockKey: "m1",
      attemptId: "a1",
      activityDate: date,
      attemptedCount: 80,
      assignedCount: 100,
    });
    expect(mock?.xp).toBe(75);
  });

  it("never pays twice on refresh, double-click, or duplicate batch entries", () => {
    const c1 = evaluateAnswerXp({
      questionId: "q1",
      activityDate: date,
      isFirstEverAttempt: true,
      isCorrect: true,
      latestMissAt: null,
      alreadyAwardedMistakeFix: false,
      answeredAt: new Date("2026-12-21T10:00:00Z"),
    })!;

    const firstPass = deduplicateXpAwards([c1, c1], new Set());
    expect(firstPass).toHaveLength(1);

    const secondPass = deduplicateXpAwards([c1], new Set([c1.idempotencyKey]));
    expect(secondPass).toHaveLength(0);
  });
});
