# NSCT Practice Portal

Next.js App Router modular monolith, TypeScript, Base UI/Nova, Prisma 7 and Neon PostgreSQL. Deploy as one full-stack Vercel project with Root Directory set to nsct-platform and Node.js 22. No deployment has been performed.

## Local setup

Use Node.js 22 and npm. On Windows PowerShell, use npm.cmd if execution policy blocks npm.ps1.

1. Run npm ci using the committed lockfile.
2. Copy .env.example to .env and configure a private development Neon pooled DATABASE_URL. Never paste credentials into logs or commits. DIRECT_DATABASE_URL is an optional migration URL; auth secret validation is enforced when configured, and auth-specific required configuration comes in Phase 04.
3. Run npm run db:generate, npm run db:validate and npm run db:check. The last command executes read-only SELECT 1, with no migrations.
4. Run npm run dev.

## Verification

- npm run lint
- npm run typecheck
- npm test
- npm run build (generates Prisma client; current Geist fonts require Google Fonts network access at build time)
- npm run test:e2e (Chromium, production server on port 3100; run build first; install browser with npx playwright install chromium if missing)
- npm run test:integration (reserved for isolated real PostgreSQL feature tests; no integration test suite exists yet, and an empty suite is not a pass)

EditorConfig defines basic formatting; ESLint checks code. No additional formatting dependency is introduced.

## Boundaries and state

AppProviders supplies an isolated QueryClient, system theme and one toast provider. URL owns filters, React owns simple local interactions, Query owns remote interactive data, DB owns durable state. Add Zustand only for a concrete complex assessment UI use case. Auth/account transitions must clear private Query data; this is required work in Phase 04.

Database access is lazy and server-only, reuses one client per runtime and bounds pool size. Never import it into client components. Configuration errors show field names only. The schema has no business models; schema design/migrations belong to Phase 02. No migrations or seed operations were performed.

## Planning

Read ../implementation-progress.md first, then ../development-roadmap.md, AGENTS.md and relevant project skills. Existing root page remains the initial scaffold until public/auth UI delivery; do not treat it as completed product UI. All product screens must use local skeletons, action-level pending, and applicable empty/error/offline/conflict/forbidden states, without artificial delays.

## Database foundation (Phase 02)

See prisma/README.md for model ownership, requirements, SQL invariants, migration safety and test/seed instructions. The initial migration is reviewed and transaction-wrapped. Never reset data or apply to production without explicit authorization. Integration tests require TEST_DATABASE_URL and ALLOW_DATABASE_TESTS=1 and create only a fresh isolated schema. Synthetic seeding is opt-in and is never performed during build or deployment.

## UI foundation (Phase 03)

Run npm run dev and open /design-system for the local component preview. It is closed by default in production; UI_PREVIEW_ENABLED is for the local Playwright fixture only and must not be set in deployed production. See src/components/README.md for tokens, component ownership, state contracts and deferred feature compositions.

## Account access (Phase 04, verification pending)

Read src/modules/auth/README.md and ../implementation-progress.md for configuration and current verification boundaries. Gmail SMTP fields are in .env.example; never commit credentials. The auth rate-limit migration must be applied to the confirmed development target before local account requests work. Public signup also requires active programme records and verified email delivery.

After reviewing the migration and confirming the development database, run npm run db:migrate:deploy. Then npm run build and npm run test:e2e:auth -- --confirmed-development for the isolated SMTP/browser suite. Do not apply these commands to production without separate authorization. Service tests require TEST_DATABASE_URL plus ALLOW_DATABASE_TESTS=1.
