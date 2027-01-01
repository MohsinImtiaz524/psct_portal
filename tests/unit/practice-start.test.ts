import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { startOrResumePractice } from "@/modules/practice/server";

const { getDb } = vi.hoisted(() => ({ getDb: vi.fn() }));
vi.mock("@/lib/server/db", () => ({ getDb }));

describe("switching practice exercises", () => {
  const studentId = "student";
  const subjectId = "subject";
  const questionIds = Array.from({ length: 10 }, (_, index) => `question-${index}`);
  const key = createHash("sha256").update(questionIds.join(",")).digest("hex");
  const input = { subjectId, mode: "SEQUENTIAL" as const, mistakeRevision: false, exercise: { number: 2, key } };

  function fixture(kind: "PRACTICE" | "MOCK" = "PRACTICE", activeNumber = 1) {
    const tx = {
      $queryRaw: vi.fn(),
      attempt: {
        findFirst: vi.fn().mockResolvedValue({
          id: "old",
          kind,
          practiceSubjectId: subjectId,
          topicId: null,
          startedAt: new Date(0),
          practiceExercise: { number: activeNumber, questionIds },
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        create: vi.fn().mockResolvedValue({ id: "new" }),
      },
      assessmentLease: { updateMany: vi.fn() },
      subject: { findFirst: vi.fn().mockResolvedValue({ practiceEnabled: true }) },
      practiceExercise: { findMany: vi.fn().mockResolvedValue([{ id: "exercise-two", number: 2, questionIds, attempts: [] }]) },
      question: { findMany: vi.fn().mockResolvedValue(questionIds.map(id => ({ id, currentPublishedVersionId: `version-${id}`, topicId: null }))) },
      studentProfile: { findUnique: vi.fn().mockResolvedValue(null) },
      attemptItem: { createMany: vi.fn() },
    };
    getDb.mockReturnValue({ $transaction: (work: (client: typeof tx) => unknown) => work(tx) });
    return tx;
  }

  beforeEach(() => {
    getDb.mockReset();
  });

  it("discards the previous practice and revokes its lease before starting the selected exercise", async () => {
    const tx = fixture();
    await expect(startOrResumePractice(studentId, input)).resolves.toEqual({ attemptId: "new", resumed: false });
    expect(tx.attempt.updateMany).toHaveBeenCalledWith({
      where: { id: "old", studentId, kind: "PRACTICE", status: "ACTIVE" },
      data: { status: "ABANDONED", finalizedAt: expect.any(Date), lastActivityAt: expect.any(Date) },
    });
    expect(tx.assessmentLease.updateMany).toHaveBeenCalledWith({
      where: { attemptId: "old", studentId, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(tx.attempt.updateMany.mock.invocationCallOrder[0]).toBeLessThan(tx.attempt.create.mock.invocationCallOrder[0]);
    expect(tx.attemptItem.createMany.mock.calls[0][0].data).toHaveLength(10);
  });

  it("keeps the unfinished practice when the requested exercise is stale", async () => {
    const tx = fixture();
    await expect(startOrResumePractice(studentId, { ...input, exercise: { ...input.exercise, key: "0".repeat(64) } }))
      .rejects.toMatchObject({ code: "EXERCISE_UNAVAILABLE" });
    expect(tx.attempt.updateMany).not.toHaveBeenCalled();
    expect(tx.attempt.create).not.toHaveBeenCalled();
  });

  it("resumes the same exercise and leaves a running mock alone", async () => {
    const practice = fixture("PRACTICE", 2);
    await expect(startOrResumePractice(studentId, input)).resolves.toEqual({ attemptId: "old", resumed: true });
    expect(practice.attempt.updateMany).not.toHaveBeenCalled();

    const mock = fixture("MOCK");
    await expect(startOrResumePractice(studentId, input)).rejects.toMatchObject({ code: "ACTIVE_ATTEMPT_EXISTS" });
    expect(mock.attempt.updateMany).not.toHaveBeenCalled();
  });
});
