import { describe, expect, it } from "vitest";
import {
  finalizeAttemptSchema,
  leaseClaimSchema,
  reportIncidentSchema,
  saveAnswersSchema,
} from "@/modules/assessment/contracts";

describe("assessment contracts", () => {
  it("validates leaseClaimSchema", () => {
    expect(leaseClaimSchema.parse({ ownerInstanceId: "tab-instance-1234" })).toEqual({
      ownerInstanceId: "tab-instance-1234",
    });
    expect(() => leaseClaimSchema.parse({ ownerInstanceId: "short" })).toThrow();
  });

  it("validates saveAnswersSchema with expectedRevision and items", () => {
    const valid = saveAnswersSchema.parse({
      expectedRevision: 0,
      leaseToken: "a".repeat(32),
      items: [
        {
          attemptItemId: "550e8400-e29b-41d4-a716-446655440000",
          selectedOption: "B",
          flagged: true,
        },
      ],
    });
    expect(valid.expectedRevision).toBe(0);
    expect(valid.items).toHaveLength(1);

    expect(() =>
      saveAnswersSchema.parse({
        expectedRevision: -1,
        leaseToken: "a".repeat(32),
        items: [],
      }),
    ).toThrow();
  });

  it("validates finalizeAttemptSchema and reportIncidentSchema", () => {
    expect(
      finalizeAttemptSchema.parse({
        leaseToken: "b".repeat(32),
        idempotencyKey: "idem-key-1234",
      }),
    ).toBeTruthy();

    expect(
      reportIncidentSchema.parse({
        leaseToken: "b".repeat(32),
        incidentId: "inc-001",
        signalType: "FOCUS_LOSS",
      }),
    ).toBeTruthy();
  });
});
