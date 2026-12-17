# Mobile app experience plan

## Goal

Add a lightly lifted, iPhone-style bottom navigation pill to authenticated pages and hide the existing top bar on mobile. Keep the desktop header/sidebar and existing page layouts. Make only small-screen spacing or wrapping fixes needed for 320–360px phones; this is not a page redesign.

### Pill styling

- Use the existing semantic colors, rounded-surface tokens, and restrained shadow. Keep the pill opaque and readable in light and dark themes.
- Lift it slightly above the bottom edge, inset from the sides, and pad it for comfortable touch targets and the device safe area.
- At 360px and below, keep four primary destinations visible and move one lower-priority item into **More** so each item has room for its label and touch target.
- Give the selected item a clear active state. Use short, subtle transitions for selection and press feedback; respect reduced-motion preferences.
- Hide the current mobile top bar because the pill provides primary navigation and profile access. Keep existing page layouts; only adjust small-screen fit where content is clipped or controls collide.

## What the source review found

The observations below are context for avoiding regressions. This pass stays limited to the bottom pill, hiding the mobile top bar, and small-width overflow, wrapping, or spacing fixes.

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

The destinations above already exist. At normal phone widths, Student More contains Settings/security, theme, and sign out; Admin More contains Universities, Import & export, Profile, Settings/security, theme, and sign out. This keeps five direct destinations plus More while preserving links to every shipped route.

For phones 360px wide or narrower, move Student **Progress** and Admin **Reports** into More. Keep Overview, Subjects, History, and Profile direct for students; keep Overview, Programmes, Subjects, and Questions direct for admins.

### Lifted pill behavior

- Position the bar above the bottom safe area, inset from both screen edges, with a solid semantic surface, border, and restrained shadow. Use the existing surface/control radius tokens and motion settings.
- Do not use backdrop blur, translucency, or a glass surface. The portal's visual direction calls for solid readable surfaces.
- Each item has a visible icon and a short label, a 44px minimum touch target, a clear active state, and `aria-current="page"` on the active link. Keep labels short enough to fit at 320px.
- A More tap opens the existing Base UI `Sheet` from the bottom. It lists only secondary destinations and account actions, closes after navigation, supports Escape/backdrop dismissal, restores focus, and respects the bottom safe area.
- The selected More destination should also make More visibly active while the user is on that secondary route.
- Route matching must keep parent destinations active on detail paths: e.g. `/subjects/:id` highlights Subjects, and admin question/topic details highlight the appropriate parent.
- Hide the More sheet and restore the triggering More button's focus when it closes.

## Implementation steps

1. Reuse the existing role navigation to choose five primary links and a **More** trigger; remove the mobile top bar while keeping the desktop header and sidebar.
2. Add a small shared `MobileBottomNav` for authenticated routes, with six equal tap targets, short labels, icons, active-route matching, and a safe-area-aware lifted position.
3. Use the existing `Sheet` for **More**. Put secondary links, profile/settings, theme, and sign out there; close it after navigation and restore focus to its trigger.
4. Add mobile-only bottom content padding so existing page content can scroll fully above the pill. Keep public/auth routes and desktop spacing unchanged.
5. Add subtle selected/pressed motion using existing tokens. Respect reduced motion; skip decorative animation beyond the tab-state feedback.

## Regression checks

- Check the existing student and admin pages at 320, 360, 390, and 430 CSS pixels. Prioritize 320–360px: correct only overflow, clipped controls, or spacing collisions; do not restructure pages or redesign their components.
- Check the profile form and More sheet with the keyboard open, including safe-area and standalone PWA mode. Hide the pill while the keyboard is open only if the viewport check shows it obstructs input.
- Hide the pill throughout `/practice/[attemptId]` so it does not distract during a practice session; remove its reserved bottom padding on that route.
- Confirm the pill and hidden top bar are limited to authenticated mobile routes; the desktop header/sidebar remain visible and public/auth routes remain unchanged.

## Delivery phases

1. Confirm primary links for students/admins and map the remaining links into More.
2. Build the pill, More sheet, active state, safe-area spacing, and reduced-motion behavior.
3. Review the listed viewport and interaction checks; fix only issues introduced by or directly blocking the pill.

## Acceptance criteria

- The authenticated mobile view has a lightly lifted, rounded six-item pill with **More** last, comfortable spacing, clear active/pressed states, and short motion.
- Every existing destination remains reachable; More opens and closes accessibly; the desktop header/sidebar and page designs remain unchanged.
- At 320–430px, the pill has no horizontal overflow and does not cover content or controls. Safe-area and keyboard checks pass in browser and standalone PWA views.
- Reduced-motion settings are respected, focus is visible, and active links expose `aria-current="page"`.

## Out of scope for this pass

Redesigning page layouts, converting tables to cards, changing practice controls, adding new destinations, or introducing a new visual system. Small-width fixes should stay limited to overflow, wrapping, and spacing problems found during the 320–360px checks.
