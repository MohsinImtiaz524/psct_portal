import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { finalizeAttempt, reportIntegrityIncident } from "@/modules/assessment/server";

const { getDb } = vi.hoisted(() => ({ getDb: vi.fn() }));
vi.mock("@/lib/server/db", () => ({ getDb }));
vi.mock("@/modules/arena/flag", () => ({ isArenaEnabled: () => false }));

const studentId = "student";
const attemptId = "attempt";
const leaseToken = "lease-token-for-test";
const sessionBinding = "test-session-binding";
const idempotencyKey = "finalize-attempt";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

function fixture() {
  const items = ["A", "A", "B"].map((selectedOption, index) => ({
    id: `item-${index}`,
    questionId: `question-${index}`,
    selectedOption,
    subjectIdAtStart: "subject",
    topicIdAtStart: null,
    questionVersion: { correctOption: "A" },
  }));
  const active = {
    id: attemptId,
    kind: "PRACTICE",
    status: "ACTIVE",
    startedAt: new Date(0),
    assignedCount: items.length,
    attemptItem_attempt: items,
    attemptResult_attempt: [],
  };
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([{ status: "ACTIVE" }]),
    $executeRaw: vi.fn().mockResolvedValue(items.length),
    assessmentLease: {
      findUnique: vi.fn().mockResolvedValue({
        studentId,
        revokedAt: null,
        expiresAt: new Date("2100-01-01"),
        tokenHash: hash(leaseToken),
        sessionBindingHash: hash(sessionBinding),
      }),
    },
    idempotencyRecord: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn() },
    attempt: { findFirst: vi.fn().mockResolvedValue(active), update: vi.fn() },
    attemptResult: { create: vi.fn() },
    attemptItemResult: { createMany: vi.fn() },
    integrityEvent: { create: vi.fn() },
  };
  getDb.mockReturnValue({ $transaction: (work: (client: typeof tx) => unknown) => work(tx) });
  return { tx, active };
}

describe("practice submission", () => {
  beforeEach(() => {
    getDb.mockReset();
  });

  it("batches answer changes and progress while scoring submitted overrides and cleared answers", async () => {
    const { tx } = fixture();
    await expect(finalizeAttempt(studentId, attemptId, {
      leaseToken,
      idempotencyKey,
      items: [
        { attemptItemId: "item-0", selectedOption: "B" },
        { attemptItemId: "item-2", selectedOption: null },
      ],
    }, sessionBinding)).resolves.toMatchObject({ correctCount: 1, incorrectCount: 1, skippedCount: 1 });
    expect(tx.$executeRaw).toHaveBeenCalledTimes(2);
    expect(tx.attemptItemResult.createMany.mock.calls[0][0].data).toMatchObject([
      { outcome: "INCORRECT", selectedOptionSnapshot: "B" },
      { outcome: "CORRECT", selectedOptionSnapshot: "A" },
      { outcome: "SKIPPED", selectedOptionSnapshot: null },
    ]);
  });

  it("replays a committed submission without writing answers again", async () => {
    const { tx, active } = fixture();
    tx.idempotencyRecord.findUnique.mockResolvedValue({ requestHash: hash(JSON.stringify({ attemptId, targetStatus: "SUBMITTED" })) });
    tx.attempt.findFirst.mockResolvedValue({
      ...active,
      status: "SUBMITTED",
      attemptResult_attempt: [{ correctCount: 2, incorrectCount: 0, skippedCount: 1, assignedCount: 3, finalizedAt: new Date(0), durationSeconds: 20 }],
    });
    await expect(finalizeAttempt(studentId, attemptId, {
      leaseToken,
      idempotencyKey,
      items: [{ attemptItemId: "item-0", selectedOption: "D" }],
    }, sessionBinding)).resolves.toMatchObject({ correctCount: 2, status: "SUBMITTED" });
    expect(tx.$executeRaw).not.toHaveBeenCalled();
    expect(tx.attemptResult.create).not.toHaveBeenCalled();
  });

  it("rejects browser monitoring events for practice without recording an incident", async () => {
    const { tx } = fixture();
    await expect(reportIntegrityIncident(studentId, attemptId, {
      signalType: "HIDDEN",
      incidentId: "hidden",
      leaseToken,
    }, sessionBinding)).rejects.toMatchObject({ code: "PRACTICE_MONITORING_DISABLED" });
    expect(tx.integrityEvent.create).not.toHaveBeenCalled();
  });
});
