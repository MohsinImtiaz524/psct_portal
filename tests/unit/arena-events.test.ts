import { describe, expect, it } from "vitest";
import {
  FRIDAY_BOSS_BATTLES,
  getBossForWeek,
  isFridayInKarachi,
  rankCampusCup,
} from "@/modules/arena/events";

describe("arena phase 9: friday boss battles & campus cup", () => {
  it("detects Friday in Asia/Karachi and rotates themed bosses", () => {
    // 2026-12-25 is a Friday in PKT
    expect(isFridayInKarachi(new Date("2026-12-24T19:00:00Z"))).toBe(true); // Fri 00:00 PKT
    expect(isFridayInKarachi(new Date("2026-12-24T18:59:59Z"))).toBe(false); // Thu 23:59 PKT

    expect(FRIDAY_BOSS_BATTLES.map((b) => b.name)).toEqual([
      "Deadlock Dragon",
      "Null Pointer",
      "Tangled Join",
    ]);
    expect(getBossForWeek(0).id).toBe("deadlock-dragon");
    expect(getBossForWeek(1).id).toBe("null-pointer");
    expect(getBossForWeek(2).id).toBe("tangled-join");
    expect(getBossForWeek(3).id).toBe("deadlock-dragon");
  });

  it("ranks Campus Cup by average improvement and filters below min participants", () => {
    const standings = rankCampusCup([
      { universityId: "u1", universityName: "Campus Alpha", studentImprovements: [4, 6, 5, 5, 5] }, // avg 5.0
      { universityId: "u2", universityName: "Campus Beta", studentImprovements: [10, 8, 9, 7, 11] }, // avg 9.0
      { universityId: "u3", universityName: "Tiny College", studentImprovements: [50, 50] }, // excluded (<5)
    ]);

    expect(standings).toHaveLength(2);
    expect(standings[0]).toMatchObject({ rank: 1, universityId: "u2", averageImprovement: 9 });
    expect(standings[1]).toMatchObject({ rank: 2, universityId: "u1", averageImprovement: 5 });
  });
});
