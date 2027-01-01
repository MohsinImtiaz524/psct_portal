import { describe, expect, it } from "vitest";
import { startPracticeSchema } from "@/modules/practice/contracts";
import { nextExerciseSets } from "@/modules/practice/exercise-sets";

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

describe("fixed exercise sets", () => {
  const ids = Array.from({ length: 24 }, (_, index) => String(index + 1));

  it("uses the bank order and waits for ten questions before creating a set", () => {
    expect(nextExerciseSets([], ids.slice(0, 9))).toEqual([]);
    expect(nextExerciseSets([], ids)).toEqual([
      { number: 1, questionIds: ids.slice(0, 10) },
      { number: 2, questionIds: ids.slice(10, 20) },
    ]);
  });

  it("leaves an existing exercise intact when a question is removed and new questions are published", () => {
    const exercise = { number: 1, questionIds: ids.slice(0, 10) };
    const second = { number: 2, questionIds: ids.slice(10, 20) };
    expect(nextExerciseSets([exercise], ids.filter(id => id !== "4"))).toEqual([second]);
    expect(exercise.questionIds).toEqual(ids.slice(0, 10));
    expect(nextExerciseSets([exercise, second], ids)).toEqual([]);
  });
});
