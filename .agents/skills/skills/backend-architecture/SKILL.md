---
name: backend-architecture
description: Design or implement route handlers, domain services, contracts, repositories and modular backend workflows.
---

# Backend architecture — modular monolith
## Ownership
One Next.js application and Neon PostgreSQL. Route handlers/server actions are transport adapters, not domain logic. Each module owns its use cases, contracts and data access. Prefer explicit dependency direction over a framework within a framework.
```text
modules/<feature>/
  contracts/   # Zod request/response schemas, safe DTOs
  server/
    service.ts # use cases, authorization, invariants, transaction orchestration
    queries.ts # focused Prisma reads and writes; repository only when useful
    policy.ts  # feature permissions / rules if substantial
  components/  # feature UI
  hooks/       # client query/mutation integrations
lib/server/    # Prisma client, auth context, error mapping, logging
app/api/.../route.ts # parse, auth, call service, response
```
Avoid forced layers for trivial reads. Keep business rules in one callable service for API routes and server components; do not duplicate in client or call self HTTP from server. Cross-module orchestration invokes public server interfaces; transactions passed explicitly where consistency requires. No client imports of DB client, secrets or server DTOs containing keys.

## Request lifecycle
Authenticate → authorize role/resource/operation → validate body/query/size → normalize explicit fields → execute bounded use case → transaction when required → project safe response DTO → map errors → log request ID, duration and outcome. Enforce identity from trusted session, not payload. Fail closed. Return consistent error shape (e.g. `code`, safe `message`, optional `fieldErrors`, `requestId`) and meaningful HTTP status 400/401/403/404/409/422/429/500/503 as appropriate. Avoid leaking record existence if sensitive. No stack traces or raw Prisma errors in client.

## Efficiency and reliability
- Use one configured Prisma client per runtime instance; global reuse during dev where appropriate. Neon pooled runtime URL; migrations use correct direct configuration per installed adapter. No connect/disconnect on every request.
- Bounded pagination, narrow select, batch DB operations, deterministic sorting, no unbounded `Promise.all`, no N+1; use query plan evidence before introducing raw SQL.
- Idempotent mutation keys and transaction constraints for duplicate attempts, imports and submission. Use deadlines/versions and DB state, not memory across serverless calls. Timeouts and bounded safe retries; do not retry non-idempotent external side effects blindly.
- Durable work for imports/reconciliation where required; persist job state, use approved reliable scheduling/worker mechanism. Never assume fire-and-forget promises survive a Vercel request. Do not add infrastructure without approval.
- Central request logger, safe validation/error helpers, explicit cache policy and rate-limit policy. Avoid unnecessary generic CRUD endpoints and mass assignment. Handle partial external failures deliberately.

## Gate
Verify request contract, unauthorized access, invalid data, duplicate/replay, failure rollback, resource limits, safe response and relevant query counts. Document module owner, transaction boundary and new endpoints.
