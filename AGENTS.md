# NSCT Practice Portal — Repository Engineering Instructions

## Read first
- Read `../prestart (1).md` for the agreed stack and `../prd (1).md` for authoritative product requirements. Read `../development-roadmap.md` for the delivery sequence and `../implementation-progress.md` once created. Inspect actual repository, existing components, services, migrations and package versions before edits.
- This file contains permanent engineering policy. Load relevant `.agents/skills/skills/<name>/SKILL.md` (12 project engineering skills; Prisma reference skills are directly under `.agents/skills/`) for task-specific workflows. Use multiple skills when a feature crosses boundaries.
- Follow Next.js App Router, TypeScript, npm, Node 22, Prisma 7/Neon PostgreSQL, Auth.js, Base UI/Nova shadcn/ui, Geist/Lucide, Tailwind, TanStack Query, Zustand where needed, Zod, React Hook Form, ExcelJS, Recharts and Vercel. Do not change stack without approval.
- Use a modular monolith: one application, one authoritative database, explicit module ownership. No microservices, separate backend, Redis, AI, payment gateway or new dependency unless justified and approved. Payments are optional and OFF by default.

## Non-negotiable rules
1. Search before creating. Reuse the existing button, input, sidebar, header, search, table, filter, pagination, dialog, status, feedback, upload and export components. Use composition and variants; no copy-paste UI or generic abstraction for its own sake.
2. One semantic design-token source (`src/app/globals.css` or existing canonical stylesheet); Tailwind consumes tokens. No page-local brand palettes, arbitrary raw colors, repeated spacing recipes or competing dark-mode implementations.
3. Keep layouts persistent, navigation SPA-like, no artificial delay or full-screen loader. Define loading, empty, error, success, disabled, pending, offline/retry and permission states. Preserve user input and exam answers.
4. One owner for each state: URL for shareable filters, React for local UI, TanStack Query for remote interactive state, Zustand for complex ephemeral state only, database for durable data. Do not duplicate remote state in stores.
5. Thin route handlers; shared contracts, server-side authentication/authorization, validation, services and targeted data access. No duplicated business logic in UI/API/server actions. No client-trusted role, grade, price, ownership or deadline.
6. PostgreSQL constraints and transactions enforce invariants. Use pooled connections, select narrow fields, batch operations, indexed pagination, measured queries and explicit concurrency control. Prevent avoidable N+1 queries, races and deadlocks; handle transient failures with bounded safe retries. Do not claim zero deadlocks or unlimited capacity.
7. Never expose answer keys before authorized review. Version published content and preserve historic scores. Mock disable blocks new attempts by default; existing attempts retain original rules. Server enforces deadlines.
8. One upload/import/export pipeline for practice questions, mock content and future supported datasets; use shared UI, contracts, validators, format adapters and domain handlers. Never build separate parallel pipelines for Excel and JSON or student/admin screens.
9. Admin reports must be permission-scoped, filterable, paginated, accurate and auditable. Never present fake metrics as real data. Payment data visible only to authorized roles when enabled.
10. Protect personal data, secrets, sessions and database URLs. No destructive resets, production migrations, real payment actions or production load tests without explicit approval.
11. Design for 1,000 simultaneous students; verify with staging k6 tests at 1,000 and 2,000. Free tier capacity is not guaranteed. Prioritize integrity over superficial speed.
12. Run relevant lint, typecheck, unit/integration/E2E tests and build. Report what was actually run, failures, limitations, migrations and assumptions. Never claim tests or features exist when they do not.

## Skill routing
| Task | Skill |
|---|---|
| Page design, accessibility, layout, design tokens | `ui-ux-design-system` |
| Components, frontend module ownership, reuse | `frontend-architecture` |
| Caching, state, loading, errors, success, forms | `state-and-feedback` |
| API, services, modular boundaries, contracts | `backend-architecture` |
| Schema, joins, indexes, query optimization | `database-performance` |
| ACID, locking, races, idempotency, retries | `transaction-integrity` |
| Login, permissions, secrets, privacy | `security-and-access` |
| Practice, exams, scoring, answer protection | `assessment-engine` |
| Admin dashboard, reporting, optional payments | `admin-and-analytics` |
| Shared Excel/JSON import and export | `data-pipeline` |
| Navigation, serverless efficiency, load | `performance-and-scalability` |
| Tests, migrations, monitoring, release | `quality-and-release` |

## Implementation workflow
Inspect → identify affected modules and skills → specify invariants and user states → reuse existing contracts/components → implement smallest coherent change → test normal and failure paths → measure affected queries/traffic when relevant → document results. Create a new shared abstraction only when it represents a stable shared responsibility; do not create speculative frameworks.

If requirements conflict, preserve user-approved business rules and security/integrity constraints; report the conflict rather than silently changing scope. `../prd (1).md` owns current product requirements/priorities; `../prestart (1).md` supplies the agreed stack/setup baseline; this file adds engineering standards. The roadmap refines delivery order without changing requirements. The actual repository has not been audited by the author of this pack.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
