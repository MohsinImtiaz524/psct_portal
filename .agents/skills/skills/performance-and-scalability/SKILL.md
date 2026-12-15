---
name: performance-and-scalability
description: Optimize SPA-like navigation, requests, caching, serverless resource use and 1,000+ concurrent student capacity.
---

# Performance and scalability
## Design targets, not guarantees
Support 1,000 simultaneous students and test 2,000 headroom; use 100/500 baseline/ramp. Free Neon/Vercel quotas and institutional eligibility must be verified at release. No claim of unlimited concurrency. Align Vercel function and Neon regions. Measure cold starts, DB compute, connections, egress/storage and cost; do not add Redis/microservices without demonstrated bottleneck and approval.

## Client and network
Persistent layouts, `next/link`, targeted prefetch, batched question payloads, local answer navigation, no full-screen loader or artificial delay. Cache remote lists by filters/user; avoid duplicate queries and mass prefetch. Lazy-load charts and admin-only heavy code (Excel parsing server-side by default). Limit bundle/client boundary, optimize fonts/images, paginate tables, virtualize only if useful. Never cache restricted exams/PII globally. Keep old list during refresh and local skeleton for uncached content. Measure p75 LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 as goals; cached navigation ~100ms and local question switching ~50ms as targets, not promises.

## Server and database
Use pooled Neon connections, bounded client lifecycle/concurrency, short transactions, targeted select/joins and batch writes. Avoid N+1, overfetch, repeated session lookup without safe revocation plan, polling every second, synchronous expensive analytics or per-user full-bank loads. Stagger autosave with jitter and only send changed answers; retry bounded and idempotently. Keep timestamps authoritative and reconciliation durable. Limit request payloads, page sizes, import job size and abuse. Cache public metadata only with explicit invalidation and safe visibility. Profile before optimizing; no speculative caching of results.

## Load scenarios
k6 against approved staging with realistic seeded data and synthetic accounts. Ramp 100→500→1,000→2,000 concurrent virtual users; optional approved 5,000 stress. Model think time, actual requests/sec, normal practice, synchronized login/start and final submission bursts, periodic autosaves, reconnection and background report/import traffic. Test cold and warm paths. Run sustained load plus burst; record p50/p95/p99, error rate, DB CPU/latency, connections, query counts, memory, storage and egress. Proposed routine p95 <500ms where feasible; agree separate start/submit thresholds and <1% unexpected request errors before launch. Expected validation/authorization responses tracked separately. Require zero lost answers, duplicate final results, invalid scores or unauthorized exposure. Correctness takes precedence.

## Gate
Baseline and after metrics, actual test duration/concurrency, errors, quota/cost evidence and known limitations. If capacity fails, identify bottleneck, optimize and retest or upgrade plan before launch. Never load-test production without explicit permission.
