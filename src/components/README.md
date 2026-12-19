# UI system

Use the existing Base UI/Nova shadcn primitives in ui/. Do not create a second button, input, dialog, sidebar, toast or skeleton. Composition lives in shared/, feedback/ and forms/. Feature-specific services and components stay in modules/.

## Visual foundation

Canonical source: src/app/globals.css. Neutral surfaces and ink primary, Geist/Geist Mono, Lucide, a 4px Tailwind spacing scale, central radii, semantic status/surface pairs, input/focus colors and chart tokens. Page/section type sizes and reading/content widths are theme tokens. Primary controls are 44px; compact primitive variants remain opt-in. Overlay color/z-index and fast/standard motion are centralized. Reduced motion disables non-essential movement. ThemeProvider is owned once by AppProviders.

Colors remain adjustable; this phase does not lock branding or claim full WCAG conformance. Browser checks measure selected text/status/input/focus contrasts and keyboard behavior, not every possible composition. Future charts need labels, sample sizes and table alternatives.

## Component inventory

| Need | Owner / contract |
|---|---|
| Basic interactive primitives | ui/: existing Button, Input, Select, Checkbox, RadioGroup, Dialog, Sheet, Tabs, Table, Pagination, etc. |
| Local initial loading | feedback/LoadingState composes existing Skeleton; one named status region; no full-screen overlay or timer |
| Agent progress | feedback/AgentLoader exposes typed Thinking, Reading, Analyzing, Searching, Reasoning, Churning, Drafting, Checking, Refining and Finalizing states; decorative animation is announced once and respects reduced motion |
| Pending action | feedback/AsyncButton; pending belongs to the actual mutation owner; prevents duplicate activation; no optimistic submission/success |
| Empty / no matches | feedback/EmptyState; callers supply distinct text and the useful next action |
| Failed query / retry | feedback/ErrorState; safe message and explicit retry callback; never replace errors with zero metrics |
| Forbidden / expired session | feedback/ForbiddenState; caller supplies safe explanation and recovery action; server authorization remains mandatory |
| Success / warning / offline / error / conflict | feedback/Notice; visible icon, heading and message; error uses alert, other changes use polite status; preserve draft and expose an appropriate action |
| Status label | shared/StatusBadge; label required, semantic tone selected by domain status; no color-only meaning |
| Page title / actions | shared/PageHeader; one h1, bounded description, wrapping actions |
| Controlled search | shared/SearchField; labelled input, clear/focus recovery; caller owns URL, debounce and data fetching |
| Form label / hint / error | forms/FormField render prop supplies id, required, aria-invalid/describedby; compose existing Input/Select as appropriate; caller owns RHF/Zod validation and preserves input |
| Confirm mutation | shared/ConfirmDialog composes existing Dialog and AsyncButton; initial focus Cancel, single in-flight promise, keep open on failure, close only on fulfilled promise, safe generic error, return focus to trigger |
| Theme switch | shared/ThemeToggle uses the existing single provider and static accessible name |
| Toast | existing ui/sonner; exactly one Toaster in AppProviders; no duplicate toast at component and hook layers |

## State contract

Keep cached data visible during refresh; a local loading region is for missing content. Errors, empty lists, no filter matches, offline, permissions and conflicts are different states. Loading indicators end on real request outcomes. Drafts/answers survive failures according to feature privacy/recovery policy. Success is shown only after acknowledgment. A timer must not announce every second. Use form error text associated with the actual control, not color alone.

ConfirmDialog receives a Promise-returning operation. The caller must use a bounded request and reject on failure; never fire-and-forget. While confirming, dismissal is prevented to avoid an ambiguous action. It never catches and displays raw server exceptions. Before starting destructive assessment/content work, the feature must supply precise impact text and enforce authorization/idempotency server-side.

## Preview and verification

/design-system is an internal development fixture, not a sitemap product route. It is available in development and returns the not-found UI in production unless UI_PREVIEW_ENABLED=1 is explicitly set. Do not set that flag in deployed production. Playwright starts two local production servers to verify both preview interactions and the default-closed gate. Metadata disables indexing. The preview uses only clearly labelled local state; it does not write data or pretend to implement auth/practice.

Use npm run build, then npm run test:e2e. Tests cover validation/input retention, search recovery, controlled pending, offline notice, confirmation keyboard/failure/retry/focus, light/dark contrast, 360/768/1440px layouts and reduced motion. Screenshots are generated in ignored test-results/. Visual inspection and future whole-product accessibility testing remain necessary.

## Deferred until actual use

Persistent student/admin shells belong to Phase 05. A typed server-paginated DataTable, URL FilterBar and shared pagination composition belong with the first real list, reusing ui/Table/Pagination. The one dataset-driven upload/export wizard belongs to Phase 08; do not add a decorative upload dialog or duplicate format-specific pipeline now. An assessment save indicator, timer, navigator and specialized skeletons belong with the shared engine. P0 feature state handling must be integrated and tested there, not inferred from this preview.

## Persistent application shell (Phase 05)

layouts/AppShell composes existing Sidebar/SidebarProvider and Sheet primitives. accountNavigation is the single ready-route registry; role chooses Overview destination. Sidebar and mobile drawer share links, aria-current and route semantics. Desktop sidebar persists; mobile drawer closes after link activation, supports Escape/focus restoration, and uses a solid rounded surface without blur. Header owns breadcrumbs/theme/account actions and a browser online/offline notice; connectivity is advisory, not proof of saved data. Skip-to-content targets the focusable main region. Server layout/page/service guards remain authoritative; client role navigation is presentation only.

Only Overview, Profile and Security are ready. Add practice/mocks/history and admin content/report links when those vertical modules ship. Do not publish dead routes. Feature pages retain their own Suspense and empty/error/conflict/permission states; the shell does not invent metrics. Assessment workspace remains separate and must not inherit this sidebar.
