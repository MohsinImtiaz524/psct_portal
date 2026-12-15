---
name: security-and-access
description: Implement authentication, authorization, session lifecycle, privacy, secure API and abuse controls.
---

# Security and access control
- Public signup always creates STUDENT; admin accounts provisioned separately. Enforce role and ownership on every protected server operation, including nested records, imports, exports and results. Deny by default. Never trust `userId`, role or entitlement from browser. If JWT sessions are used, define revocation/disabled-account behavior and check authoritative state for sensitive operations.
- Auth.js with installed adapter; credentials login requires explicit signup/password hashing, validation, safe verification/recovery and appropriate session strategy. Hash with approved bcryptjs settings and benchmark; respect bcrypt byte-length limitation without silent truncation. Use secure HTTP-only cookies, HTTPS, appropriate SameSite/CSRF protections and session expiry; no password or token logging. Rate-limit auth and abuse-prone actions with a shared mechanism when distributed. Avoid email enumeration.
- Zod server validation, allowlisted fields, payload/file size limits, output DTO allowlists. Prevent IDOR, SQL injection (parameterized queries), XSS (escape/sanitize markdown; no uploaded code execution), CSRF, mass assignment and open redirects. Answer keys, rationale, restricted mock content and payment secrets never in public cache, client bundles or pre-submission payload.
- Least privilege DB credentials, separate staging/prod, `.env.example` only placeholders, secrets in environment variables, rotate exposed credentials. Keep dependencies locked and review advisories; no unapproved major upgrades. Restrict admin logs/exports; redact PII and sensitive request bodies. Audit critical admin changes with actor, target, time and request ID; define retention. Export minimal necessary data, protect against formula injection, prevent unauthorized direct file URLs.
- Optional payments: off by default. Do not collect card details, store PAN/CVV, introduce payment SDK or grant access from a client redirect. If approved, use hosted provider checkout, signed webhook verification, unique event IDs, idempotent state changes, verified amount/currency and reconciliation; use least-privilege payment reporting permissions. No live payment testing without approval.

## Gate
Test student A cannot read/edit student B; students cannot access admin APIs or answer keys; disabled accounts/session revocation work; invalid IDs and requests fail safely; rate limiting, import validation and exports checked. Inspect generated response/browser payloads. Report remaining risks rather than claim perfect security.
