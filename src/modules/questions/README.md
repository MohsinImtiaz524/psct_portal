# Question bank

Owns manual topic MCQ creation, immutable revision editing, review, publication, archive/restore, admin previews, bounded search and version history. Excel/JSON adapters belong to the shared Phase 08 pipeline and must call the same normalization/domain policies rather than duplicate them.

## Contracts and integrity

- Manual creation requires an active subject and an active topic belonging to it. Four distinct options, one key, explanation, difficulty and source are required. Optional code and academic tags are plain text, never HTML or executable code.
- New questions are DRAFT. Editing always appends a new DRAFT version; the previous published pointer remains available until explicit approval/publication of the new version. Approval freezes a version under the existing PostgreSQL immutability trigger.
- Publish only the latest APPROVED version under active subject/topic parents. Practice publication allocates a stable append-only subject sequence; mock-only content never receives a practice sequence. Publication never enables subject practice.
- Archive excludes new selection; existing assigned attempts and published mock-paper references remain unchanged. Restore appends a new unapproved draft, clears the live pointer and preserves the stable sequence and all history. It never auto-publishes.
- Expected latest-version identity rejects competing draft edits. Same-state approve/publish/archive requests are safe no-ops. Subject locks serialize duplicate checks and sequence allocation across administrators. Lock order: actor user, subject, question. Taxonomy topic changes use the same subject lock. Future import/publish/start flows must observe this order and admission rules.
- **Publish all** previews eligible versions across the current filters. Confirmation attests to their review, approves matching draft versions, and publishes up to 400 versions per transaction. Changed versions and inactive academic records are skipped. A retry reports already published versions without allocating another sequence or adding another audit entry.
- Duplicate identity normalizes the stem, option set and code content, ignoring answer/difficulty/explanation metadata. Matching content in another question's historical/archived versions in the same subject is rejected. This detects normalized exact duplicates, not semantic paraphrases. Future imports must use `server/content.ts`; legacy arbitrary hashes are not retroactively rewritten.
- All mutations and an audit event commit atomically. Audit metadata contains IDs, not answer content. No hard deletion, sequence reset or historical result recomputation.

## Transport and UI

Admin-only `/api/v1/admin/questions`: GET filtered/paginated latest-version summaries, POST draft creation. `/:id`: GET details/usage, PATCH explicit edit/approve/publish/archive/restore. `/:id/history`: GET paginated full versions. `/context`: GET exact subject/topic metadata, including targets beyond the first selector page. Sensitive responses use existing private/no-store headers; mutations use origin checks, shared durable rate limiting and bounded 64 KiB JSON bodies. Every service operation also verifies the current administrator account.

`/publish-all` provides a paginated preview of question and version IDs. POST accepts reviewed batches of those IDs. The browser sends one batch at a time and shows progress. Committed batches survive a pause, and a fresh preview selects the remaining eligible versions.

Lists filter by programme mapping, subject, topic, difficulty, source, latest review, publication and visibility. A lateral indexed latest-version lookup prevents matching stale historical difficulty/stem. Lists return at most 50 short summaries; history returns at most 50 versions per page (UI 10). Usage counts count assigned attempt items and mock-paper/draft items, not unique students. Academic dropdowns explicitly show the first 100 choices; all taxonomy records remain reachable through paginated Subjects and topic MCQ links. A question may belong to a subject shared by several programmes; no false single programme parent is stored.

Uses shared AccountForm (now with optional fields/textareas), FormDialog, DataTable, filters, confirmations, feedback and the persistent shell. Pending/error/offline input retention follows shared form/network handling. Code uses escaped React text in a scrollable `pre/code`. Answer content/history is never exposed by a student route.

## Boundaries

No migration/dependency added. Existing version-number/FK/sequence/immutable-history constraints are reused. Duplicate hash lookups currently scan matching version hashes; representative query-plan/index tuning and large-bank/load measurements remain release work. No verified capacity claim. Practice selection, scoring and mock configuration are later phases; they must exclude archived/unapproved/mock-only content as appropriate and retain immutable assignments. Faculty review remains a human responsibility; the approval UI is an explicit administrator attestation.
