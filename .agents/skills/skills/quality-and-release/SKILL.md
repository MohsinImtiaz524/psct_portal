---
name: quality-and-release
description: Verify code changes, tests, migrations, observability, staging and safe production readiness.
---

# Quality, testing and release
## Verification workflow
Inspect `package.json`, configs, tests and git diff. Use existing scripts; no bypass flags or deleting tests to pass. Add targeted tests for changed business rules, normal paths and failures. Run lint, `npx tsc --noEmit`, `npx vitest run`, applicable `npx playwright test`, and `npm run build` as available. Vitest + Testing Library for components/services; integration against isolated real PostgreSQL for constraints, SQL and concurrency; Playwright for signup, practice, mock, admin, mobile and recovery; k6 for capacity. Use synthetic users/fixtures; never seed unverified official questions or real personal data. Test accessibility via keyboard and relevant automated checks; report gaps.

## Migration workflow
Review Prisma schema and generated SQL, constraints/indexes, version/backfill and lock implications. Test against disposable dev/staging database/branch; never run destructive reset or production migrate dev. Use production `migrate deploy` only approved controlled workflow. Plan backwards-compatible expand/backfill/contract for changes touching live data, batching backfill and considering index creation locks. Backup and test restore; verify actual Neon retention plan. Document rollback/recovery (not all migrations reversible). Do not claim production readiness from successful local build.

## Observability and release
Use structured request ID, module, duration, result, safe error code; avoid secrets, answer keys, raw student payloads or payment details. Track failed requests, latency, DB connections/slow queries, retry/conflict/timeout counts, import failures, overdue attempts, storage and quota consumption. Alert on sustained error rates or reconciliation backlog when monitoring is configured. Include operational runbook: how to investigate slow DB, recover job, disable mock safely, resolve expired attempts, rollback deployment, restore database. Verify deployment secrets, region, plan eligibility and limits. Preview/staging before production; no production tests/migrations/payment without approval.

## Definition of done
Changed files and module ownership; reusable components/contracts; no data-integrity regression; auth and state handling; tests with actual commands/results; migration notes; performance measurements where relevant; unresolved issues, assumptions and next steps. State clearly when tests are not run, environment unavailable, or dependency/configuration still missing. No mock data represented as production. Skills are guidance; automated tests and reviews enforce it.
