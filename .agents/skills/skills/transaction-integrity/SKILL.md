---
name: transaction-integrity
description: Implement ACID transactions, concurrent writes, attempt limits, autosaves, submission, retries or payment consistency.
---

# Transaction integrity and concurrency
## Invariants and ACID
Atomicity: all changes for one business transition commit or roll back. Consistency: enforce valid relations, uniqueness, permitted state transitions and scores in DB constraints plus service rules. Isolation: choose the least isolation level that protects the invariant; PostgreSQL Read Committed is not protection against every read-check-write race. Durability: commit before acknowledging success; verify backups/restore and never trust browser memory. ACID is not a substitute for application invariants.

## Concurrency playbook
- Express invariant before code: one answer per assigned question, one accepted final result per attempt, attempt limit, immutable test version, no late writes. Use unique constraints as final arbiters, conditional updates (`WHERE status = ... AND revision = ...`), atomic increment or conflict-safe upsert. Check affected row count; handle conflict with explicit policy.
- Avoid read-then-write without protection. For competing attempt starts, lock stable parent/counter row or use serializable transaction with retry and unique attempt sequence; do not use `count + 1` outside a protected boundary. Check test availability and allocate attempt in same transaction. Design publish/disable/start ordering explicitly.
- Use short transactions. Acquire locks in deterministic order (e.g. attempt first, assigned answers ordered by ID). Never perform HTTP, email, payment provider calls, Excel parsing or user interactions inside transactions. Prefer row-level locks only when needed. Do not lock whole tables casually. Use bounded batches. Document lock order across modules. PostgreSQL can still detect deadlocks; no zero-deadlock guarantee.
- For stale autosaves, use per-attempt revision or per-answer sequence with validated assigned question IDs. Reject outdated writes; enforce deadline/status in transaction. Serialize finalization and autosave against the same attempt row or equivalent guarded update. Finalize using saved valid answers plus permissible final payload in one atomic transition. Repeated submission returns the same result; never recompute against edited question data.
- Use idempotency keys scoped to actor/operation and payload hash where useful; same key with different payload is conflict. Persist outcome atomically with mutation. Database unique constraint handles parallel replay. Never implement solely in process memory.
- On PostgreSQL serialization failure (`40001`) or deadlock (`40P01`) / corresponding verified Prisma error (e.g. P2034 when applicable), roll back and retry the whole safe transaction with bounded exponential backoff and jitter (e.g. 3 attempts subject to request budget). Distinguish constraint violation, timeout, authorization and invalid input; do not retry permanent errors. Do not blindly retry uncertain commit or external side effect; reconcile by idempotency key. Return retryable conflict/service error if exhausted.

## Example acceptance scenarios
Parallel start: limit 1 → exactly one accepted attempt. Parallel submit: same result ID and score, no duplicate result. Autosave vs final submit: no post-final change; documented winner. Stale revisions: newest accepted answer preserved. Expiry: server time rejects late edits; reconciliation finalizes saved answers. Import collision: unique source ID or explicit version/update policy. Optional payments: provider event ID unique, state transition verified, receipt/entitlement atomic, reconciliation handles provider/database boundary.

## Gate
Use real isolated PostgreSQL integration tests with synchronized parallel clients, not mocks alone. Inject failure halfway and confirm rollback; test deadlock/serialization recovery and idempotency. Keep transactions and lock ordering documented. Never sacrifice integrity for latency.
