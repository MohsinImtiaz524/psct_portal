import { describe, expect, it } from "vitest";
import { startPracticeSchema } from "@/modules/practice/contracts";

describe("practice contracts", () => {
  it("validates startPracticeSchema with defaults", () => {
    const parsed = startPracticeSchema.parse({
      subjectId: "550e8400-e29b-41d4-a716-446655440000",
    });
    expect(parsed.mode).toBe("SEQUENTIAL");
    expect(parsed.mistakeRevision).toBe(false);
  });

  it("rejects invalid subjectId", () => {
    expect(() => startPracticeSchema.parse({ subjectId: "not-a-uuid" })).toThrow();
  });
});
