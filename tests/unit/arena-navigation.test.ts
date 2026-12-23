import { describe, expect, it } from "vitest";
import { accountNavigation } from "@/components/layouts/navigation";

describe("Arena navigation eligibility", () => {
  it("exposes Arena only to enabled students", () => {
    expect(accountNavigation("STUDENT", true).some(item => item.href === "/arena")).toBe(true);
    expect(accountNavigation("STUDENT", false).some(item => item.href === "/arena")).toBe(false);
    expect(accountNavigation("STUDENT").some(item => item.href === "/arena")).toBe(false);
    expect(accountNavigation("ADMIN", true).some(item => item.href === "/arena")).toBe(false);
  });
});
