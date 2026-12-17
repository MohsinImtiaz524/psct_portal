# Mobile app experience plan

## Goal

Make the authenticated portal feel complete and comfortable on a phone, with a persistent, lifted six-item bottom navigation: five useful destinations and **More** as the sixth item. Keep desktop navigation and the current Next.js/PWA foundation. This is an app-like responsive web experience, not a separate native application.

## What the source review found

- The authenticated shell currently switches from a desktop sidebar to a hamburger and left-side sheet below `lg`. There is no persistent bottom navigation.
- The account main region uses fixed horizontal and vertical padding but has no reserved space for a fixed bottom bar. A bar added without changing the shell would cover the last content, pagination, or form actions.
- The shared `DataTable` uses a horizontally scrollable table and its cells use `whitespace-nowrap`. This is useful for some admin records, but makes history, reports, university management, and import previews hard to scan on narrow screens.
- The active practice screen puts ten 32px question-number controls beside a Save action, then shows a padded question card and Previous/Next/Submit controls. The layout needs a focused, smaller-screen assessment mode.
- Profile, settings, import forms, result explanations, and admin edit dialogs have long content and nested padding that can consume much of a 320px viewport.
- The current responsive work is mostly breakpoint-based. A change to the shell must also account for safe-area insets, the on-screen keyboard, landscape phones, enlarged text, and the PWA standalone display mode.
- `docs/ux-review.md` is a useful source audit, but it is dated 15 December 2026 and predates some current destinations such as the streak card and university management. Recheck each finding during implementation.

This is a code and prior review audit, not a live device/browser visual inspection. The viewport checks in the acceptance section are required before calling the mobile experience complete.

## Navigation design

Show the bottom navigation on authenticated pages below the desktop-sidebar breakpoint. Retain the desktop sidebar at `lg` and above. Do not show the authenticated bar on public or sign-in routes.

The bar contains exactly six evenly sized targets, with short mobile labels and icons:

| Student | Admin |
|---|---|
| Overview | Overview |
| Subjects | Programmes |
| History | Subjects |
| Progress | Questions |
| Profile | Reports |
| More | More |

The destinations above already exist. Student More contains Performance if it is not promoted in a future navigation iteration, Settings/security, theme, and sign out. Admin More contains Universities, Import & export, Profile, Settings/security, theme, and sign out. This keeps the primary bar to five direct destinations plus More while preserving links to every shipped route. If usage data later shows Performance or Imports are more frequent than one of the primary destinations, adjust the role-specific five-item set without changing the six-slot shell.

### Lifted pill behavior

- Position the bar above the bottom safe area, inset from both screen edges, with a solid semantic surface, border, and restrained shadow. Use the existing surface/control radius tokens and motion settings.
- Do not use backdrop blur, translucency, or a glass surface. The portal's visual direction calls for solid readable surfaces.
- Each item has a visible icon and a short label, a 44px minimum touch target, a clear active state, and `aria-current="page"` on the active link. Keep labels short enough to fit at 320px.
- A More tap opens the existing Base UI `Sheet` from the bottom. It lists only secondary destinations and account actions, closes after navigation, supports Escape/backdrop dismissal, restores focus, and respects the bottom safe area.
- The selected More destination should also make More visibly active while the user is on that secondary route.
- Route matching must keep parent destinations active on detail paths: e.g. `/subjects/:id` highlights Subjects, and admin question/topic details highlight the appropriate parent.
- Hide the More sheet and restore the triggering More button's focus when it closes.

## Component and shell work

1. **`MobileBottomNav`** in the shared layout layer: role-aware six-slot links, active route matching, safe-area placement, keyboard/focus states, and More trigger.
2. **`MoreSheet`** composed from the existing `Sheet` primitives: secondary routes, profile/security, theme, and sign out. Reuse the existing account actions rather than create parallel flows.
3. **`AppShell` responsive header:** remove the hamburger drawer as the primary phone navigation. Keep a compact page title/breadcrumb and a small account affordance; avoid repeating a large branded header on every route. The desktop header/sidebar remain at desktop sizes.
4. **Shell content inset:** reserve enough bottom space for the lifted bar plus device safe area on every authenticated mobile route. Do not apply this extra inset on desktop or public/auth pages.
5. **Keyboard handling:** hide or reposition the bar while the virtual keyboard is open so it cannot cover text fields, form submit buttons, or dialogs. Validate this on iOS Safari and Android Chrome instead of assuming fixed positioning behaves identically.
6. **Design tokens:** keep all new pill dimensions, z-index, elevations, and motion in `globals.css` or shared component styles. Use existing semantic color and radius tokens.

## Route-by-route mobile review

| Area | Current risk to check | Planned treatment |
|---|---|---|
| Public landing and auth (`/`, login, signup, recovery, verification) | Tall marketing sections and stacked forms can become scroll-heavy; keyboard and iOS input zoom can hide submit actions. | Keep the public flow free of authenticated navigation; reduce excess vertical gaps on phones; retain 16px form-control text; verify errors and success states above/below the keyboard. |
| Student overview and streak | Summary cards and the seven-day streak row need narrow-width wrapping; fixed navigation can overlap recent practice. | Keep the streak card full width, make its weekday cells compact, reserve safe bottom space, and preserve the dashboard's local loading/error state. |
| Subjects and subject topics | Cards have a minimum height; filters, pagination, and long subject/topic names may crowd a phone. | Use one-column cards, flexible search/filter rows, readable line wrapping, and large start-practice actions. Keep pagination visible above the bar. |
| Practice precheck, active attempt, and review | Number navigator and save actions compete for width; question copy/options/explanations can be long; app navigation is distracting during an assessment. | Compact question navigation into a horizontally scrollable, labelled strip or a question-picker sheet; put Previous/Next and Save & Submit into a clear sticky assessment footer; hide the global tab bar during an active attempt; preserve answers when rotating or navigating; keep the review route readable and easy to exit. |
| History and performance | History uses a multi-column table; metric cards and long subject names need wrapping. | Render history as stacked session cards on phones; keep score, date, status, and review action together. Use compact two-column metric cards where they fit, then one column at very narrow widths. |
| Profile and settings | Nested page/form padding and university dropdown may reduce field width; virtual keyboard may cover save controls. | Reduce nested padding at phone widths, stack fields and actions, keep the searchable university combobox full width, and verify dropdown placement and form submission with the keyboard open. |
| Admin overview, programmes, universities, subjects/topics, question bank | Wide data tables, action columns, filters, and edit dialogs are dense and currently depend on horizontal table scrolling. | Use compact record cards for common phone workflows (name/status/actions); keep only genuinely wide review data in a locally scrollable table with a visible scroll cue. Stack filters and provide full-width, reachable action controls. |
| Admin question editor/version history | Long question stems, code examples, answer rationales, and version controls create long pages. | Allow text/code to wrap or scroll within its own labelled code region; keep save/publish/archive actions grouped and reachable; make dialogs/sheets fit the visual viewport and safe areas. |
| Import & export and reports | File upload, subject selection, previews, import history, metric grid, and wide tables are especially dense on phones. | Use a full-width vertical upload flow, a concise preview summary, mobile cards for job history, stacked KPI cards, and contained horizontal scrolling only for row details that cannot be simplified. Keep destructive/publish confirmations inside a height-limited scrollable sheet/dialog. |
| PWA/install prompt and global dialogs | Install notices, dialogs, and bottom sheets can collide with safe areas or the new fixed bar. | Ensure overlay z-index beats the bar, prevent double safe-area padding, and verify standalone display plus browser display. Use bottom-sheet sizing for mobile interactions and a centered popup on larger screens. |

## Responsive rules

- Test and tune at 320, 360, 390, and 430 CSS pixels; 768px tablet portrait; and 1024px desktop transition.
- No page-level horizontal overflow. Wide content may scroll only inside a named, keyboard-accessible region with a visible edge/scroll cue.
- Ensure content never sits underneath the fixed navigation; account for `env(safe-area-inset-bottom)` and the home indicator.
- Do not let the bar cover sticky practice controls, form submissions, pagination, dialogs, or toast messages.
- Keep body text comfortably readable, preserve at least 16px form text on iOS, support 200% text zoom, and allow long institution, programme, subject, and question text to wrap.
- Maintain the current semantic light/dark tokens, reduced-motion behavior, visible focus, and screen-reader labels.
- Use full-screen visual viewport space efficiently: reduce redundant top chrome, nested card padding, oversized gaps, and desktop-only multi-column layouts.

## Delivery phases

1. **Baseline mobile audit:** capture every implemented student/admin route at 320, 390, and 768 widths, in light/dark mode, with long data and empty/error/loading states. Record actual overflow, overlap, clipped controls, and keyboard/focus failures.
2. **Shell/navigation:** implement the role-specific six-slot bottom bar, More sheet, active-route behavior, compact mobile header, safe-area and keyboard behavior, and desktop preservation.
3. **Student workflows:** refine overview/subjects/profile/history/performance, then active practice and review. Treat assessment integrity, answer retention, and focused controls as higher priority than decorative motion.
4. **Admin workflows:** adapt taxonomy, universities, question management, imports, and reports. Keep data safe and reviewable; do not make dense admin tables illegible just to fit them.
5. **PWA polish and verification:** check installed standalone mode, browser mode, responsive dialogs, route transitions, accessible labels, reduced motion, large text, landscape, and device safe areas. Update `docs/ux-review.md` with current findings after the visual pass.

## Acceptance criteria

- Authenticated phone views show a lifted six-item bottom pill with More last; every currently shipped route remains reachable for both roles.
- Direct navigation, active indication, More opening/closing, sign out, and back navigation work without losing filters, profile edits, or practice answers.
- There is no horizontal page overflow at 320px. No content, CTA, or control is obscured by the bottom bar, keyboard, notch, or home indicator.
- Student practice remains usable one-handed and in landscape; the app nav does not compete with an active assessment; all answers and saved-state feedback remain intact.
- Tables either become clear mobile record cards or scroll inside a labelled region without clipping action buttons.
- All key controls are keyboard reachable and have meaningful accessible names; focus returns from More; active routes expose `aria-current`.
- Light/dark themes, reduced motion, 200% zoom, loading/error/empty states, and installed PWA mode remain usable.
- The responsive review is performed in actual browser/device viewports. Source inspection alone is not reported as proof of mobile usability.

## Out of scope for the first pass

Native iOS/Android code, push notifications, new product destinations that do not exist yet, replacement component libraries, glass/blur navigation, and changing assessment/business rules. The mobile work should make existing journeys fit and feel coherent before adding new ones.
