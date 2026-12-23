import { describe, expect, it } from "vitest";
import {
  auditRewardHealth,
  buildPreExamRevisionPath,
  buildShareCardText,
} from "@/modules/arena/launch";

describe("arena phase 10: share cards, revision path & reward audit", () => {
  it("builds privacy-safe share card copy", () => {
    const text = buildShareCardText({
      nickname: "RisingStar",
      readinessScore: 74,
      streakDays: 12,
      league: "VECTOR",
      mistakesFixed: 9,
    });
    expect(text).toContain("RisingStar");
    expect(text).toContain("74/100");
    expect(text).toContain("12-day streak");
    expect(text).toContain("Vector League");
    expect(text).toContain("9 old mistakes fixed");
  });

  it("orders weakest topics first in the pre-exam revision path", () => {
    const path = buildPreExamRevisionPath(
      [
        { topicId: "t1", topicName: "Trees", subjectName: "DSA", accuracyPercent: 75, attemptedCount: 20 },
        { topicId: "t2", topicName: "Joins", subjectName: "DBMS", accuracyPercent: 40, attemptedCount: 15 },
        { topicId: "t3", topicName: "Paging", subjectName: "OS", accuracyPercent: 55, attemptedCount: 6 },
      ],
      2,
    );
    expect(path).toHaveLength(2);
    expect(path[0]).toMatchObject({ day: 1, topicId: "t2" });
    expect(path[1]).toMatchObject({ day: 2, topicId: "t3", focusReason: "Needs more practice coverage" });
  });

  it("flags XP inflation when XP rises sharply while accuracy stays flat", () => {
    expect(auditRewardHealth({ xpGrowthPercent: 40, accuracyChangePoints: 0 })).toMatchObject({
      healthy: false,
      flag: "XP_INFLATION_WARNING",
    });
    expect(auditRewardHealth({ xpGrowthPercent: 40, accuracyChangePoints: 5 })).toMatchObject({
      healthy: true,
      flag: "OK",
    });
  });
});
