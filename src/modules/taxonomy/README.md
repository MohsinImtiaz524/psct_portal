# Academic management

Routes: /admin/programmes, /admin/subjects, /admin/subjects/[subjectId]. Only authorized current ADMIN accounts may use the pages/APIs. Dynamic records are created by administrators, not seeded from guessed syllabus mappings. Student signup remains independent; students choose from active programmes later in Profile.

## Ownership

contracts.ts defines allowlisted request schemas. server/service.ts owns taxonomy reads, authorization, locks, lifecycle and atomic audit. Runtime uses the shared server-only Prisma client. Route handlers parse/authenticate and call those services; no duplicated UI business rules. components/workspace.tsx composes existing shared UI. No schema change in Phase 06.

## Operations

- Programmes: unique stable code, editable name, active/archive/restore. Archive hides future profile selection but keeps mappings and historic references.
- Subjects: unique stable code, editable name/description, create ACTIVE with practice disabled. Enable/disable affects new practice starts only. Archive forces disabled; restore ACTIVE but disabled. Questions, topics, mappings, progress and published mocks do not cascade.
- Topics: subject-scoped code, editable name, archive/restore. All topic mutations require an active parent and verify nested ownership.
- Mappings: choose active programme, CORE/DOMAIN and display order; save existing pair to change classification/order, remove current relationship without deleting history. An archived subject cannot change mappings.

New practice/import/publication services must lock/recheck subject lifecycle according to the architecture. These future services are not implemented by taxonomy availability flags alone. Existing published mocks and accepted attempts remain independent.

## Concurrency and audit

Every write validates the current enabled/verified ADMIN and authVersion in the transaction. Lock order: actor account -> optional programme -> subject -> topic/mapping writes -> audit. Subject configRevision is required for subject actions/mappings/topic creation; topic mutations increment the parent revision. Programme/topic operations require exact updatedAt for stale-write rejection; codes are immutable in the DB. Concurrent actor writes serialize under actor lock; subject revision remains the canonical cross-admin conflict check. Unique DB constraints handle duplicate codes; no hard delete or broad cascade. Same-state subject lifecycle operations with the current revision are safe no-ops. Audit logs contain actor/action/entity and redacted academic before/after metadata, never auth secrets.

## Lists and states

Lists use URL search/lifecycle/page, bounded server pagination (default 25, max 100), deterministic name+id ordering and user-scoped Query keys. Published practice, total bank, topic and mapping counts use bounded group queries for the current subject page, avoiding per-row count loops. Mapping selector uses searchable active programme options capped at 100; subject detail shows first 100 mappings and the full mapping count explicitly. Offset pagination is intended for the bounded administrative catalogue, not an unlimited attempt/report dataset.

Initial content uses local skeleton; cached lists remain during refresh; failures are distinct from empty search results. Forms retain validation/error input, pending actions prevent duplicates, confirmations explain lifecycle impact. Revision conflicts refresh canonical queries without overwriting typed draft fields. Server remains authoritative over role/lifecycle even if cached UI is stale. Offline notice comes from the shared shell; failures preserve forms.

## Verification

Unit contracts and navigation tests; real PostgreSQL isolated-schema service cases for permissions/revocation, duplicate/default state, list filtering, topic ownership, mapping retention, independent subjects, stale revisions and parallel edits, plus atomic audit. Isolated browser test uses the existing synthetic admin fixture to create a programme/subject/topic, map CORE, enable practice, archive/restore, and verify retained records. No real application records or external SMTP messages are used. See implementation-progress.md for exact outcomes and limitations.

Future question-bank/import/student-assessment/report features remain separate delivery phases. Query plans at production cardinality and whole-system load are not claimed by these feature tests. No academic content seed or production deployment is performed.
