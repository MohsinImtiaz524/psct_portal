# Database foundation

Phase 02 implements persistence, not authentication or assessment UI/services. The 35 Prisma models share one PostgreSQL database and one attempt/answer/result pipeline for practice and mocks. IDs are UUIDs; timestamps use timestamptz(3). No payment/AI/Part B tables exist.

## Domain map and requirements

| Models | Requirements |
|---|---|
| User, Account, Session, VerificationToken, AuthToken, StudentProfile | AUTH-02/03/04, STU-03; Auth.js-compatible model fields; separate hashed single-use verification/recovery token records |
| Programme, Subject, ProgrammeSubject, Topic | ADM-04, STU-02, LIFE-01-04; subjects default active with practice disabled |
| Question, QuestionVersion | ADM-05, PRA-01/08, LIFE-05; stable source identity, immutable approved versions, independent practice/mock visibility |
| MockTest, MockDraft, MockDraftSet/Item/Programme, MockTestVersion, MockVersionQuestion/Programme, MockStudentCounter | MOCK-01-06/10, LIFE-06/07; editable draft vs immutable publication, whole-set activation, stable test quota, mutable score/answer release |
| Attempt, AttemptItem, AttemptResult, AttemptItemResult | PRA-03-08, MOCK-06-09, NFR-05; shared assignments/answers, fixed rules, atomic single-result finalization |
| StudentQuestionProgress, Bookmark | PRA-08, STU-04; rebuildable unique coverage/mistake projection and P1 bookmarks |
| AssessmentLease, IntegrityEvent, IdempotencyRecord | INT-03-07; owner/generation/revision and durable replay identity |
| ImportJob/Row, ExportJob | ADM-06/08; bounded canonical staging, explicit target/policy, worker lease and resumable outcomes |
| AuditLog, AppSetting | ADM-09/10; append-only audit and revisioned non-secret settings |

## Migration safety

Initial migration: migrations/20261214000100_initial_foundation/migration.sql. It creates new objects, never resets existing data. Prisma-generated SQL is followed by reviewed CHECKs, partial indexes and triggers. Compound foreign keys are represented in schema.prisma. Preserve hand-written SQL protections in future migrations; do not use db push or accept-data-loss to replace them.

The initial application target must be empty (or already managed by this migration history). Review SQL before deployment. The owner confirmed the configured database is development on 2026-12-14. No production access is authorized by that confirmation. Future production rollout still requires staging/backup review and explicit authorization.

Use npm run db:validate, npm run db:generate and npm run db:migrate:status. npm run db:migrate:deploy applies reviewed migrations only to an explicitly approved target. It does not generate schema changes or use a shadow/reset workflow. The CLI uses DIRECT_DATABASE_URL if configured, otherwise DATABASE_URL. Runtime traffic uses DATABASE_URL; use a Neon pooled URL for production runtime.

Recovery: initial migration is transactional (BEGIN/COMMIT); a failure rolls back its DDL. Never modify a migration after successful application. Use a reviewed forward repair migration. Do not drop an application schema as a rollback; create a new isolated development database if a clean environment is needed.

## Database-enforced invariants

- Normalized unique email; bounded semester, positive sequences/settings, archive forces subject/mock admission off.
- Matching subject/topic, stable question/version, mock/version and assignment-owner pairs via compound FKs.
- Exactly one ACTIVE attempt per student across modes via partial unique index; indexed mock expiry queue.
- Practice is untimed, subject-scoped, up to ten; mock requires a test/version and deadline, cannot abandon; terminal timestamps required.
- Fixed assignment identity/options; approved versions only; answer updates rejected after terminal state or mock deadline. Revision decrease rejected; expected-revision compare-and-swap remains service work.
- Result counts nonnegative and sum to assigned; deferred checks require complete assignments and terminal result/item consistency in the same transaction. Correctness checked against accepted selections and immutable keys.
- Published papers, approved/used question versions, terminal attempts/results, audit and integrity records cannot be rewritten. Ready draft-set membership cannot change; replacement uses a fresh staging set.
- Mock paper completeness and restricted-programme membership validated before commit; publication flags remain independently mutable on MockTest.
- Hash-only auth/lease token storage; bounded JSON payloads and job counters; immutable historical references use RESTRICT, never cascading result deletion.

Trigger functions capture the migration session search_path and execute as the caller (not SECURITY DEFINER). Isolated tests set a dedicated schema before installing them. Production DB roles must be least-privilege; do not grant browser access or public schema creation rights.

## Service invariants for later phases

The database does not replace authorization or complete domain workflows. Later modules must enforce current account/role/resource rights, new-start lifecycle/programme/window/quota rules, canonical option shuffling, expected revisions/idempotent replay, lease secret/generation/expiry checks, policy approval, reviewed academic tags/blueprint, import reference checks and audit writes. Public/student DTOs must omit keys, password hashes and tokens. Release checks apply on every result/history/export request. No UI or assessment capacity claim follows from schema tests.

Transaction lock order follows architecture: account -> subject/mock -> quota -> attempt -> lease -> sorted items -> sorted progress -> results/audit. New mock authoring obtains sorted subject share locks before draft/mock locks as documented. Reconciliation/import workers are bounded and authenticated future work; schema alone does not run jobs. No business service may make network/file-processing calls while holding locks. Retry only safe deadlock/serialization failures, bounded; test those paths with actual services later.

## Tests

Set TEST_DATABASE_URL to a confirmed development database and ALLOW_DATABASE_TESTS=1, then npm run test:integration. It never falls back to DATABASE_URL. Each run creates a random nsct_test_<32 hex> schema, installs the actual migration transactionally with schema-scoped functions, uses synthetic fixtures, and drops only the exact schema that run created. No real user fixtures or application-table cleanup. The DB account needs create/drop rights for that isolated test schema; prefer a dedicated test branch in CI.

Tests cover migration, foreign keys/CHECKs, 10+10 content retention, concurrent starts/finalization, rollback, late edits, immutable history, release toggles, independent subject/mock availability, audit and seed replay. These are foundation checks; later services still need state-machine, stale-save, quotas, worker, deadlock/retry, query-budget and end-to-end journey tests. No load test has been run.

## Seed policy

No verified framework PDFs are currently available in this workspace; no guessed official programme mappings or official question content is seeded. Faculty-approved content remains a dependency.

Optional explicit synthetic seed: npm run db:seed:development -- --confirmed-development (only against a confirmed development database; rejects NODE_ENV=production). It creates a clearly labelled synthetic student without password/admin privileges, synthetic taxonomy and a draft example question; subject practice stays disabled. Replays are idempotent and do not overwrite edited records. No secrets are generated or printed. It is never run as part of build, deployment or migration. Secure real admin provisioning belongs to Phase 04.
