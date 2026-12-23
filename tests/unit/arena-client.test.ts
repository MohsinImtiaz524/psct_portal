import { expect, it } from "vitest";
import { ArenaLoadError, retryArenaOverview } from "@/modules/arena/client";

it("does not repeatedly request Arena with an invalid session or role", () => {
  expect(retryArenaOverview(0, new ArenaLoadError(401))).toBe(false);
  expect(retryArenaOverview(0, new ArenaLoadError(403))).toBe(false);
});

it("allows only one automatic retry for network and service failures", () => {
  expect(retryArenaOverview(0, new ArenaLoadError(503))).toBe(true);
  expect(retryArenaOverview(1, new ArenaLoadError(503))).toBe(false);
  expect(retryArenaOverview(0, new TypeError("Network error"))).toBe(true);
  expect(retryArenaOverview(1, new TypeError("Network error"))).toBe(false);
});
