---
name: data-pipeline
description: Implement or extend the shared Excel/JSON upload, validation, preview, commit, reporting and export pipeline.
---

# Unified import/export pipeline
## One pipeline, multiple data types
Use one shared UploadDialog/FilePicker, ImportWizard, progress/results display, import history table, template download and ExportAction. Domain configuration supplies dataset name, supported format, required fields, permissions, limits and policy. Do not duplicate front/backend flows for practice vs mock, Excel vs JSON, or future student import. File format adapters differ only in parsing/serialization; domain handlers define validation and persistence. Frontend checks are convenience; authoritative validation is server-side, using shared contracts where possible.

```text
UI wizard → authenticated import API/service → format adapter (ExcelJS/JSON)
→ normalized canonical row DTOs → Zod + domain/reference validation
→ duplicate detection / preview → explicit confirm → bounded transactional commit
→ job result + audit + cache invalidation
Export: authorized filter/DTO → same dataset contract → format serializer → output
```
Suggested modules: `modules/import-export/{contracts,components,server}`; `server/adapters/{excel,json}`, `server/datasets/{practice-questions,mock-questions,...}`. Registry of supported dataset handlers, not arbitrary table names from client. Do not force unrelated payment transactions through generic CRUD imports.

## Workflow
1. Template has schema version, documented fields, sample row, encoding and duplicate policy. Stable identifiers for programmes/subjects/questions. Excel and JSON normalize to the same typed fields; optional columns explicit. Use four distinct valid options and exactly one valid answer; verify subject/topic references, rationale, difficulty and source/review tags. Reject malformed rows and unsupported schemas. Never execute formulas, macros or uploaded code; treat cell content as data.
2. Validate extension AND content as feasible; limit bytes, row count, cell length, nesting, sheets and decompressed XLSX size; guard against zip bombs, malformed files and resource exhaustion. No unbounded parse in request. Keep original files private and retention bounded if storage required. Do not store arbitrary large files in Neon by default.
3. Preview valid/invalid/duplicate counts and row-level errors (sheet/row/field/code). Define duplicates within file and database (stable source ID and optional normalized content fingerprint). Admin selects approved reject/skip/version update policy; never silently overwrite published question versions. Preview token/job binds normalized digest, actor, dataset, policy and expiry. Revalidate permission, references and conflicts at commit; preview is not a lock.
4. Use persisted job status and idempotency, bounded batches, explicit all-or-nothing vs partial policy. If all-or-nothing required and large payload, stage then promote atomically where feasible. Partial batches report exact committed/failed rows and resume safely. Do not claim successful import until committed. Avoid DB calls per row; resolve references in batches, use bulk inserts/upserts as safe and unique constraints for concurrent imports. For oversized serverless work, use bounded chunks or approved durable worker/object storage; do not rely on process memory or fire-and-forget.
5. Export authorized filtered data using narrow selects, bounded pages/streaming where supported; define snapshot/as-of consistency for large exports. Excel cells containing untrusted formula-like prefixes (`=`, `+`, `-`, `@`, tabs, carriage returns) must be emitted safely as text; don't corrupt legitimate typed numeric data. JSON valid and versioned. Never export hidden answer keys or unauthorized student data. Audit actor, dataset, count and status; redact raw PII in logs.

## Gate
Same canonical input produces equivalent Excel/JSON results. Test invalid files, missing fields, duplicate rows, oversized payloads, stale preview, concurrent/replayed commit, rollback/partial recovery, formula injection and permission denial. Verify row counts and reported status against database.
