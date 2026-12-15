# Authentication and account access

Phase 04 implements credentials authentication using installed Auth.js with JWT sessions and Prisma persistence. Email/password signup is explicit application logic; the Prisma adapter does not automatically implement credential signup or credential database sessions. Google is used for SMTP delivery, not Google OAuth login.

## Private configuration

Copy SMTP_HOST=smtp.gmail.com, SMTP_PORT=465, SMTP_SECURE=true, SMTP_USER and SMTP_PASSWORD from .env.example to private .env. SMTP_PASSWORD is a Google app password, not the normal account password. AUTH_SECRET must be at least 32 characters. APP_URL must exactly match the browser origin; use HTTPS on Vercel. Keep all credentials server-only. Gmail SMTP connection/authentication was verified without sending email during this session.

PUBLIC_REGISTRATION_ENABLED=true is necessary but not sufficient: a working SMTP configuration and optional app setting registration.enabled must allow signup. Do not invent official programme taxonomy. SMTP acceptance is not proof of inbox delivery; perform a controlled delivery verification before public launch. Generic email acknowledgments say request received and do not claim a message was sent; failures revoke the issued token and write a redacted failure audit. No real email was sent in automated tests.

## Routes and ownership

Public: /, /login, /signup, /verify-email, /forgot-password, /reset-password.
Authenticated account: /dashboard or /admin by role, /profile and /settings. Dashboard/admin currently provide the account landing only; assessment dashboard and operational admin features remain their scheduled phases.
Auth.js: /api/auth/[...nextauth]. Account API: POST /api/v1/auth/signup, verify-email, recovery, reset-password, resend-verification. GET/PATCH /api/v1/me; POST /api/v1/me/password; PATCH /api/v1/admin/students/:studentId/status (admin only, expectedAuthVersion required).

services own validation and business transactions; routes add request-size/content/origin checks, network rate limits and safe error envelopes. Server pages read current principal behind Suspense. Secrets/keys/raw exceptions never enter DTOs. Request-time private results are no-store. No role or user identity is accepted from public signup/profile inputs. Disabled accounts and stale authVersion are checked on every JWT/session read and sensitive write. Password resets/changes and status transitions increment authVersion and revoke active writer leases; reactivation does not restore old sessions.

Verification/reset links contain random tokens in fragments, not query strings. Tokens are stored only as SHA-256 hashes, expire and are atomically consumed once under user lock. Verification consumes an explicit POST, not link GET. Reset revokes sibling reset tokens. Token fragments are cleared after success. Passwords use bcrypt cost 12 and a strict 72 UTF-8-byte upper bound, never silent truncation. Existing-user signup responses remain generic. Rate limiting is a PostgreSQL atomic fixed-window upsert keyed by HMAC of scope plus email/network identity; no plaintext emails/IPs in buckets. Vercel-sanitized forwarded header is trusted only on Vercel; local/unknown-network traffic shares a conservative bucket.

Expired rate-limit rows can be reused in place. Before public scale, add bounded scheduled deletion of old unused buckets to the operations job workflow and monitor cardinality. Do not run a cleanup on every login. Limits are proposed tuning defaults; verify abuse behavior under representative staging traffic.

## Admin provisioning

npm run admin:create -- --confirmed-target reads ADMIN_EMAIL, ADMIN_NAME and ADMIN_PASSWORD from private process environment. It refuses an existing email rather than silently promoting/resetting an account, hashes the password, marks the intentionally provisioned admin verified and audits creation. Remove temporary ADMIN_PASSWORD after use. Production provisioning requires separate authorization. This script was created but not run against the application database; no actual admin credentials were created or printed.

## Tests

npm test covers auth contracts, password hashing/byte bounds, config redaction and network identity trust. Real service tests replay every migration into a fresh schema and cover signup, replay/parallel verification, expiry/purpose, reset/revocation, profile mass assignment, admin status/revision, distributed rate-limit races and mail failure. They require the explicit development test opt-in documented in prisma/README.md.

npm run test:e2e:auth -- --confirmed-development builds on an existing production build. It creates one isolated schema, seeds synthetic accounts, starts a loopback-only authenticated SMTP sink restricted to @example.invalid, and runs the real browser flows through Nodemailer/Auth.js. It does not use configured Gmail credentials. Browser runner receives a private test schema and fresh secret. Cleanup drops only that run's validated schema. Do not enable the test SMTP flags on Vercel. The ordinary browser suite skips these account tests unless launched with the isolated fixture.

## Interface

Shared solid rounded surfaces/control/popup/sheet tokens implement the owner-approved iOS-inspired direction. Mobile confirmation is a bottom sheet; desktop is centered. No backdrop glass/blur. Short motion and reduced-motion support remain centralized. Forms use React Hook Form and shared Zod schemas; validation/network failures retain input, success follows acknowledgment and logout clears private query data. Same-origin tabs receive logout invalidation via BroadcastChannel; server session checks remain the authority.

## Current release boundaries

Read implementation-progress.md for exact evidence and pending reruns/migration. SMTP auth is verified, but no live end-to-end inbox delivery has been tested. Existing dependency advisories remain; no forced dependency downgrade was applied. Header/CSP hardening, load/abuse capacity, broader browser/accessibility verification and whole-product privacy/retention remain final-release gates. Account status UI is wired into future student management, with service/API already present.

Owner update: signup requests name, email and password/confirmation only. No StudentProfile row is created during signup. Students add university/programme/semester later in /profile; programme-restricted assessments must require those details before admission in their owning phase.
