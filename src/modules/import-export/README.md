# Unified import/export

One practice-question dataset contract, ExcelJS/JSON adapters, persisted preview and transactional commit service. `/admin/imports` reuses shared form fields, search, tables, status/notice/loading, buttons and confirmations. `DownloadAction` is reusable by future report datasets. Mock-paper replacement will connect when the mock draft/publish module exists; it must reuse these adapters and supply its own atomic dataset handler.

## Operator flow

1. Download the version 1 JSON or XLSX template. Replace the synthetic sample and `REPLACE_TOPIC` with a real active topic code in the selected subject. Namespace + external ID is the stable source identity. Do not represent prepared material as official.
2. Select an active subject, file and REJECT/SKIP duplicate policy. Upload up to 3 MiB and 1,000 questions per file. XLSX must contain only Schema and Questions sheets with unchanged headers; values are plain text/numbers. JSON uses `{schemaVersion:1,dataset:"PRACTICE_QUESTIONS",rows:[...]}`. The 3 MiB file cap keeps the base64 JSON request below Vercel's default 4.5 MB function request-body limit.
3. Preview valid/invalid/duplicate counts and row diagnostics. Invalid rows always block commitment. REJECT also blocks duplicates; SKIP ignores duplicate identities/content without overwriting existing versions. Fix invalid files and upload a new preview. No implicit partial-valid or version-update policy.
4. Explicit confirmation imports accepted rows atomically as unapproved PRACTICE drafts. Approval/publication remain in Question bank; publication allocates sequences. Existing questions, sequences, progress and attempts remain untouched.
5. Resume a preview from actor-scoped paginated history. Retry confirmation after a network error; committed jobs return their original outcome. Previews expire after 24 hours. A rollback leaves the preview retryable; changed taxonomy/references require a fresh upload. Cancel affects only an uncommitted preview.

## Integrity/security

Every server service checks current verified active ADMIN and authVersion, with actor ownership on jobs. Mutation routes reuse origin/rate guards and a bounded JSON body. Upload base64 is transient; originals are not persisted. Canonical rows and diagnostics are in existing ImportJob/ImportRow tables. Digest binds actor/subject/policy/preview rows; client sends digest on confirmation. Recheck subject configRevision, active topic references, namespace/external-ID collisions and normalized historical content hashes at commit.

Lock order: actor user → subject → import job. Question-bank writes and taxonomy changes share subject locking. Cross-subject source-identity races also have the existing database unique constraint; P2002 rolls back the entire import with a safe conflict. Bulk question/version insertion and one bulk row-reference update avoid per-row writes. Success counts and audit commit atomically. No background fire-and-forget work or in-memory job state; no destructive reset or application migration.

Excel ZIP directory is checked before decompression: <=100 entries, <=24 MiB per entry, <=36 MiB total, bounded expansion ratio, no encryption/macros/external-links/path traversal. XML workbook parse is bounded by these limits, then 1,000-row/cell limits. Reject formula/hyperlink/object cells. JSON nesting, byte count, row count, canonical field sizes and strict schema are bounded. Both formats pass the same canonical validation, including distinct answer options. XLSX output uses explicit string cell values and text number format; it never creates formula objects from user text. React renders diagnostics as escaped text.

## Downloads

Templates and error reports use the same serializers. Question bank exports only the current filtered page (default 20, maximum 50), with explicit page/filter semantics rather than an unbounded bank dump. Concurrent edits may occur between summary and version reads; selected immutable version IDs identify the content exported. Exports are admin-only/private/no-store with audit and ExportJob metadata. Original source identity, topic code, answer/explanation and visibility are included. MOCK_ONLY rows retain that label and cannot be imported by the practice handler. Archived/draft exports reimport only as drafts; status is never restored by upload. Questions without a topic need an active topic code before import. Larger files must be split into supported batches. Student/cohort reports are later domain adapters.

## Limits and verification

No new dependencies or migrations. File/row/work limits are deliberate for bounded Vercel requests; files larger than 1,000 questions or 3 MiB use multiple atomic jobs. Retention cleanup of staged canonical rows and import/export metadata still needs a scheduled operational policy before production; preview expiry prevents commitment but does not itself delete stored rows. No load/capacity or parser-security certification claimed.

Owner requested implementation without test execution. Only TypeScript checking was performed; unit, integration, browser and build checks were not run for this phase. Manually check JSON/XLSX parity, invalid files, duplicates and source collisions, append preservation, stale previews, concurrent/repeated confirmation, rollback, permission denial, download text safety and mobile UI before release.
