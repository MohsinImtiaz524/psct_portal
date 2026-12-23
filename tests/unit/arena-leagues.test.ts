import { describe, expect, it } from "vitest";
import {
  LEAGUE_TIERS,
  applyDailyLeagueXpCap,
  formatDemotionMessage,
  formatNearPromotionMessage,
  settleWeeklyLeagueGroup,
  type LeagueParticipant,
} from "@/modules/arena/leagues";

function makeGroup(count: number, overrides: Partial<LeagueParticipant> = {}): LeagueParticipant[] {
  return Array.from({ length: count }, (_, i) => ({
    studentId: `s-${String(i + 1).padStart(2, "0")}`,
    nickname: `Learner ${i + 1}`,
    weeklyLeagueXp: (count - i) * 10,
    inactiveWeeks: 0,
    isFirstWeek: false,
    ...overrides,
  }));
}

describe("arena six leagues & weekly promotion", () => {
  it("defines the 6 custom tiers in exact order", () => {
    expect(LEAGUE_TIERS.map((t) => t.name)).toEqual([
      "Spark",
      "Quest",
      "Vector",
      "Nexus",
      "Apex",
      "Zenith",
    ]);
  });

  it("caps daily league XP at 500 without losing personal XP", () => {
    expect(applyDailyLeagueXpCap(0, 120)).toBe(120);
    expect(applyDailyLeagueXpCap(450, 120)).toBe(50);
    expect(applyDailyLeagueXpCap(500, 100)).toBe(0);
  });

  it("promotes top 5, keeps 6-20, and demotes bottom 5 in a full group of 25 (Quest+)", () => {
    const results = settleWeeklyLeagueGroup("QUEST", makeGroup(25));
    expect(results.slice(0, 5).every((r) => r.outcome === "PROMOTED" && r.toTier === "VECTOR")).toBe(true);
    expect(results.slice(5, 20).every((r) => r.outcome === "STAYED" && r.toTier === "QUEST")).toBe(true);
    expect(results.slice(20, 25).every((r) => r.outcome === "DEMOTED" && r.toTier === "SPARK")).toBe(true);
  });

  it("protects Spark tier and first-week students from demotion", () => {
    const spark = settleWeeklyLeagueGroup("SPARK", makeGroup(25));
    expect(spark.slice(20, 25).every((r) => r.outcome === "STAYED" && r.toTier === "SPARK")).toBe(true);

    const firstWeek = settleWeeklyLeagueGroup("VECTOR", makeGroup(25, { isFirstWeek: true }));
    expect(firstWeek.slice(20, 25).every((r) => r.outcome === "STAYED" && r.toTier === "VECTOR")).toBe(true);
  });

  it("sends top 5 of Zenith to the Hall of Fame", () => {
    const zenith = settleWeeklyLeagueGroup("ZENITH", makeGroup(25));
    expect(zenith.slice(0, 5).every((r) => r.outcome === "HALL_OF_FAME")).toBe(true);
  });

  it("promotes top 20% in small groups without demotion", () => {
    const small = settleWeeklyLeagueGroup("QUEST", makeGroup(10));
    expect(small.filter((r) => r.outcome === "PROMOTED")).toHaveLength(2);
    expect(small.filter((r) => r.outcome === "DEMOTED")).toHaveLength(0);
  });

  it("pauses inactive students and drops 1 league max after 4 inactive weeks", () => {
    const paused = settleWeeklyLeagueGroup("NEXUS", [
      { studentId: "a", nickname: "A", weeklyLeagueXp: 0, inactiveWeeks: 2, isFirstWeek: false },
      { studentId: "b", nickname: "B", weeklyLeagueXp: 0, inactiveWeeks: 4, isFirstWeek: false },
    ]);
    expect(paused.find((r) => r.studentId === "a")?.outcome).toBe("PAUSED");
    expect(paused.find((r) => r.studentId === "b")).toMatchObject({
      outcome: "DEMOTED",
      toTier: "VECTOR",
    });
  });

  it("formats supportive league copy", () => {
    expect(formatNearPromotionMessage(180)).toContain("180 XP");
    expect(formatDemotionMessage("QUEST")).toContain("Quest");
  });
});
