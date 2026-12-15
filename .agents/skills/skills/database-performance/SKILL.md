---
name: database-performance
description: Design Prisma/PostgreSQL schemas, indexes, joins, aggregates and query-efficient reporting or review slow queries.
---

# PostgreSQL and Prisma performance
## Model for correctness first
Use normalized relations, stable primary keys, foreign keys with deliberate delete actions, unique constraints and appropriate NOT NULL/check constraints (review SQL migrations if Prisma cannot express them). Store times in UTC; use integer minor units or exact decimal for optional money, never floats. Keep versioned exam content immutable. Avoid wide JSON blobs for frequently filtered/related fields. JSON is useful for validated flexible payloads, not a substitute for relational constraints. Archive referenced records, define retention and measure growth.

## Query design
1. Write expected access patterns, cardinality, sort order, selectivity and projected fields. Choose paginated indexed queries; stable keyset `(createdAt,id)` for large sequential result lists where suitable; offset is acceptable for small bounded admin pages.
2. Avoid N+1: never query each student's results or each question's subject in a loop. Use bounded nested select/include, `IN` batch reads, relation filters, aggregate/groupBy or explicit joins according to required cardinality. Inspect generated SQL and query counts; `include` does not guarantee one efficient SQL statement. Prevent fanout double counting by aggregating child relations before joining. Avoid joining tables not required for the result. Avoid `SELECT *`, large explanation payloads before review and per-row network round trips.
3. Use database `COUNT`, `SUM`, `AVG`, grouping and conditional aggregation for reporting; define denominator and filters. Use `COUNT(DISTINCT ...)` only where logically necessary; consider bounded preaggregation only after measuring. Never load all attempts into JS for dashboards. Separate list/count/summary queries if appropriate; no per-row counts.
4. Use indexed predicates, parameterized SQL and safe allowlisted sort/search; avoid leading wildcard scans for large datasets unless justified by appropriate search index. Avoid wrapping indexed columns in functions when range predicates suffice. No `queryRawUnsafe` for user input; parameterized tagged templates or safe query builders.

## Candidate indexes (adapt to actual schema and queries)
| Access pattern | Candidate |
|---|---|
| Subject question listing | `(subjectId, status, id)` |
| Programme subject membership | unique `(programmeId, subjectId)`, reverse index if needed |
| Student practice history | `(studentId, createdAt, id)` |
| Attempt answer lookup | unique `(attemptId, assignedQuestionId)` |
| Mock student attempt history | `(mockTestId, studentId, startedAt)` |
| Expired active attempts | `(status, expiresAt)` or suitable partial index |
| Admin student reports | indexes matching actual programme/date filters |
| Import replay | unique scoped idempotency key / source ID as applicable |

Index FK columns used in joins/deletes when not covered; PostgreSQL does not automatically index referencing FK columns. Order composite columns by actual equality/range/sort needs. Avoid redundant/unused indexes, excessive indexes on hot writes, and blanket indexing all fields. Use partial indexes only with matching predicates and reviewed migrations.

## Evidence workflow
Capture query count, p95, rows and response size. On safe staging representative data, use `EXPLAIN (ANALYZE, BUFFERS)` for read queries, inspect scans, estimates, sort spill and join strategy. ANALYZE executes the query: do not run write plans on real data casually. Review stats and index usage; benchmark before/after. Use pooled connections, small bounded transactions and batch sizes. Measure storage, compute and egress; free Neon is not unlimited.

## Gate
Correctness at realistic cardinality, no N+1, deterministic pagination, constraint/index migration reviewed, query plan or measurement for expensive changes, no private fields fetched unnecessarily. Record tradeoffs and measured evidence rather than asserting optimization.
