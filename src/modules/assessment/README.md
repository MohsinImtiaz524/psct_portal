# Assessment Engine Module (Phase 10)

Shared backend engine and UI primitives for Practice (Phase 11) and Mock Tests (Phase 12).

## Responsibilities
- **Contracts (`contracts.ts`):** Zod validation schemas and safe `AssessmentAttemptDTO` / `AssessmentItemDTO` projections (never exposing `correctOption` or `explanation` during an active attempt).
- **Server (`server.ts`):**
  - `claimOrReclaimLease`: Single-active-writer lease with generation increment and SHA-256 token/session binding.
  - `getActiveAttempt`: Safe DTO projection for active attempts.
  - `saveAnswers`: Lease-verified, `expectedRevision`-guarded batch answer saving.
  - `finalizeAttempt`: Idempotent (`IdempotencyRecord`) server-side scoring and `AttemptResult` / `AttemptItemResult` creation.
  - `reportIntegrityIncident`: Deduplicated `IntegrityEvent` logging with configurable threshold termination.
- **Components (`components/`):** `AssessmentPrecheck` and `BrowserGuard`.
