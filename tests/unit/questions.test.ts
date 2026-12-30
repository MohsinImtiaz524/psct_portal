import { expect, it } from "vitest";
import { questionContentSchema, questionCreateSchema, questionActionSchema, questionListSchema, questionPublishBatchSchema, questionPublishBatchSize } from "../../src/modules/questions/contracts";
import { contentHash } from "../../src/modules/questions/server/content";
const content = questionContentSchema.parse({ stem: "What is one plus one?", optionA: "One", optionB: "Two", optionC: "Three", optionD: "Four", correctOption: "B", explanation: "Addition gives two.", difficulty: "EASY", sourceLabel: "Synthetic" });
it("rejects equivalent options, blank explanations, oversize content and privilege fields", () => {
  expect(questionContentSchema.safeParse({ ...content, optionB: " ONE " }).success).toBe(false);
  expect(questionContentSchema.safeParse({ ...content, explanation: " " }).success).toBe(false);
  expect(questionContentSchema.safeParse({ ...content, stem: "a".repeat(8001) }).success).toBe(false);
  expect(questionCreateSchema.safeParse({ subjectId: crypto.randomUUID(), topicId: crypto.randomUUID(), content, visibility: "PRACTICE", createdBy: crypto.randomUUID() }).success).toBe(false);
  expect(questionActionSchema.safeParse({ action: "publish", expectedVersionId: crypto.randomUUID(), reviewStatus: "APPROVED" }).success).toBe(false);
  expect(questionListSchema.safeParse({ limit: 500 }).success).toBe(false);
});
it("detects normalized/reordered duplicates regardless of corrected answers or explanations", () => {
  expect(contentHash({ ...content, stem: "  WHAT IS ONE PLUS ONE? ", optionA: content.optionD, optionD: content.optionA, correctOption: "A", explanation: "Changed" })).toBe(contentHash(content));
  expect(contentHash({ ...content, codeText: "print(1)" })).not.toBe(contentHash(content));
});

it("requires review confirmation and unique versioned targets in a bounded publishing batch", () => {
  const target = () => ({ id: crypto.randomUUID(), versionId: crypto.randomUUID() });
  const row = target();
  expect(questionPublishBatchSchema.safeParse({ reviewed: true, questions: [row] }).success).toBe(true);
  expect(questionPublishBatchSchema.safeParse({ reviewed: false, questions: [row] }).success).toBe(false);
  expect(questionPublishBatchSchema.safeParse({ reviewed: true, questions: [row, row] }).success).toBe(false);
  expect(questionPublishBatchSchema.safeParse({ reviewed: true, questions: [{ id: row.id }] }).success).toBe(false);
  expect(questionPublishBatchSchema.safeParse({ reviewed: true, questions: Array.from({ length: questionPublishBatchSize + 1 }, target) }).success).toBe(false);
});
