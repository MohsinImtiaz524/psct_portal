---
name: admin-and-analytics
description: Build the admin portal, student profiles and individual reports, analytics, data tables and optional payment reporting.
---

# Admin panel and analytics
## Information architecture
One persistent admin shell, role-authorized routes, shared search/filter/table/pagination/empty/error/export components. Proposed navigation: Overview, Students, Programmes & Subjects, Question Bank, Imports, Mock Tests, Reports, Settings, Audit Logs; Payments appears only when feature is enabled and operator is authorized. Keep dashboard compact, accessible and functional; reuse layouts, don't rebuild separate shells for every page.

## Dashboard and student detail
- Overview: registered/active students (define active period), available questions, published tests, practice/mock attempts, completion rate, accuracy, trends and recent activity. Every metric has a definition, date window, numerator/denominator and data freshness. Use real DB queries; mark demo data as demo, never invent metrics. Distinguish zero from not available. Avoid misleading chart scales; provide table alternatives.
- Students: server-side paginated search by name/email/ID, programme, university, semester, status and date filters; safe sortable columns. Student detail tabs: Profile, Practice, Mock Tests, Performance, optional Payments, audit events as authorized. Show unique completed questions, total attempts, correct/incorrect/skipped, accuracy, subject/topic performance, recent attempts and mistake categories; drill into permitted historical review. Show timestamps in local timezone. Account disable confirmation, audit event and defined session revocation. Never display password hashes or auth tokens.
- Reports: programme/subject/date/test filters, comparable metrics, score distribution, attempt completion, question difficulty/accuracy with sample size, common mistakes, individual and cohort trends. Separate practice vs mock accuracy and prompt results if later enabled. Explicitly define average (per attempt or weighted by answers). Show denominator; don't classify small sample as reliable weakness. Filters consistent across charts, tables and exports. Use aggregation/grouping in PostgreSQL, preaggregate only if measured. No per-student N+1 report loops or fetching entire bank. Chart code lazy loaded.
- Question bank: searchable, filter by source/difficulty/status/subject, preview, archive/version edit; import preview, row errors and history from shared pipeline. Mock tests: draft/publish/schedule/enable/disable, assigned versions, attempt counts and result visibility. Confirm destructive actions and preserve history.

## Optional payments (not initial scope)
Feature flag off by default, enforced on server and UI. Do not install gateway or invent fees. If approved, student payments view: verified amount/currency, status, paid/refunded date, reference, entitlement and receipt link where permitted. Admin aggregates distinguish gross/refunds/net and pending from settled; reconcile provider events. Never display card details. Use separate permission and audit log, integer minor units/exact decimal, idempotent verified webhooks; no client-reported paid state.

## Gate
Role checks, correct filtered totals, empty/loading/error/success states, accurate pagination and export parity, responsive tables, verified metric definitions, no N+1 or unnecessary PII. Test disabled payment feature, individual report ownership and a realistic 1,000+ student dataset.
