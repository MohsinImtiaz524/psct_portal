import { describe, expect, it } from "vitest";
import { ARENA_CONFIG } from "@/modules/arena/config";
import { isArenaEnabled } from "@/modules/arena/flag";
import {
  addKarachiDays,
  hasElapsedHours,
  karachiDateKey,
  karachiIsoWeekday,
  karachiWeekStart,
  nextKarachiWeekStart,
} from "@/modules/arena/time";

describe("arena foundation", () => {
  it("keeps readiness weights summing to 1.0", () => {
    const { coverage, accuracy, mocks, retention } = ARENA_CONFIG.readiness.weights;
    expect(coverage + accuracy + mocks + retention).toBeCloseTo(1, 10);
  });

  it("defaults feature flag to false and enables on true/1", () => {
    expect(isArenaEnabled({})).toBe(false);
    expect(isArenaEnabled({ ARENA_ENABLED: "false" })).toBe(false);
    expect(isArenaEnabled({ ARENA_ENABLED: "true" })).toBe(true);
    expect(isArenaEnabled({ NEXT_PUBLIC_ARENA_ENABLED: "1" })).toBe(true);
  });

  it("formats Pakistan time (UTC+5) across UTC midnight", () => {
    // 2026-12-21T18:59:59Z is 2026-12-21 23:59:59 PKT
    expect(karachiDateKey(new Date("2026-12-21T18:59:59Z"))).toBe("2026-12-21");
    // 2026-12-21T19:00:00Z is 2026-12-22 00:00:00 PKT
    expect(karachiDateKey(new Date("2026-12-21T19:00:00Z"))).toBe("2026-12-22");
  });

  it("computes Monday-start weeks in Asia/Karachi", () => {
    // 2026-12-21 is Monday
    const mondayNightUtc = new Date("2026-12-21T19:30:00Z"); // Tuesday 00:30 PKT (Dec 22)
    expect(karachiIsoWeekday("2026-12-21")).toBe(1);
    expect(karachiIsoWeekday("2026-12-27")).toBe(7);
    expect(karachiWeekStart(mondayNightUtc)).toBe("2026-12-21");
    expect(nextKarachiWeekStart(mondayNightUtc)).toBe("2026-12-28");
    expect(addKarachiDays("2026-12-28", -1)).toBe("2026-12-27");
  });

  it("checks 24-hour elapsed threshold accurately", () => {
    const start = new Date("2026-12-20T10:00:00Z");
    expect(hasElapsedHours(start, new Date("2026-12-21T09:59:59Z"), 24)).toBe(false);
    expect(hasElapsedHours(start, new Date("2026-12-21T10:00:00Z"), 24)).toBe(true);
  });
});
