---
name: ui-ux-design-system
description: Design or review the portal's iOS-inspired layouts, rounded surfaces and popups, restrained motion, semantic tokens, accessibility and visual consistency without liquid glass.
---

# UI/UX and design system
## Workflow
1. Inspect existing `globals.css`, theme provider, shadcn configuration, typography, layouts and components. Preserve Base UI/Nova; extend existing tokens instead of replacing the theme.
2. Identify primary task, user role, information hierarchy, responsive constraints and all states. Design student screens for focused practice; admin screens for efficient review.
3. Compose existing components; check keyboard navigation, focus and contrast; test real long content, small screens, empty/error states and dark theme if supported.

## Single source of visual truth
Canonical stylesheet: existing `src/app/globals.css` (or document the actual existing location). Define light/dark semantic CSS variables for background/foreground, card/popover, primary/primary-foreground, secondary, muted, accent, destructive, border/input/ring, sidebar, chart series, success, warning, info and their contrasting foregrounds. Map to Tailwind through the existing theme configuration. Prefer semantic classes such as `bg-background`, `text-foreground`, `text-muted-foreground`, `border-border`; no raw hex in feature components or separate palette files. Keep any proposed palette as a token configuration, not hardcoded markup. Use tokenized typography (Geist), spacing, radii, elevation, breakpoints and motion durations; use Lucide icons consistently. Theme toggles use one provider and avoid hydration flashes. Charts consume semantic chart colors and accessible labels. One place changes the whole application.

## Owner-approved visual direction: iOS-inspired, without liquid glass
- Apply this direction across public/auth, student, admin and assessment screens. Borrow iOS layout, shape and movement patterns while preserving the existing Next.js, Base UI/Nova, Geist and Lucide stack; no native framework, replacement UI kit or Apple font dependency is implied.
- Use clean hierarchy, generous but purposeful spacing, grouped sections/list rows, subtle separators, soft continuous-looking corners and restrained elevation. Keep surfaces solid and readable in both themes. Do not introduce liquid glass, frosted/backdrop-blurred panels, refraction or translucent glass controls. A dim backdrop may separate a solid modal from the page.
- Centralize surface, control, popup and sheet radii, borders, spacing, shadows and motion in the canonical tokens and shared components. Use larger rounding for containers/dialogs and proportionate rounding for controls; reserve pill shapes for appropriate chips or segmented controls rather than rounding everything into capsules. Avoid page-specific radius or border recipes.
- Popups use solid rounded panels, concise titles, clear action grouping and comfortable touch targets. Prefer a bottom-sheet layout for suitable mobile tasks and a centered dialog/popover on larger screens. Reuse existing Dialog/Sheet primitives and shared confirmation behavior; preserve focus trapping/restoration, keyboard dismissal, safe-area spacing and long-content scrolling. Never make swiping the only dismissal method or allow dismissal to discard unsaved work silently.
- Movement should explain opening, closing, selection or continuity: short fades with slight scale/translation for popups, gentle vertical sheet movement and subtle pressed/selected feedback. Use shared durations/easing, normally about 120–220ms; avoid exaggerated bounce, repeated decorative animations, animated question changes and motion that delays navigation. Use existing CSS transitions or Motion only when it materially helps; never install another animation library for this style.
- Honor reduced motion with instant state changes or minimal fades. Keep loading indicators simple and local, retain stable content during refresh, and tie pending/success feedback to actual operations. The iOS-inspired treatment must preserve contrast, visible focus, labels, all applicable feedback states and distraction-free assessments.

## Interaction and UX laws
- Jakob's law: familiar sidebar, search, table, forms and assessment navigation. Hick's law: prioritize few meaningful actions; progressively disclose advanced controls.
- Fitts's law: sufficiently large targets (aim 44px for key touch actions), generous spacing, visible focus; WCAG 2.2 AA minimum target size rules and exceptions still apply. Miller's law is a heuristic, not a rigid item count: chunk questions and group fields. Gestalt proximity/similarity: related actions and fields grouped consistently.
- Visibility of system status, recognition over recall, error prevention, user control and recovery (Nielsen heuristics). Clear labels rather than icon-only actions; accessible names for icon buttons. Match wording across UI.
- WCAG AA contrast: normal text 4.5:1, large text 3:1; meaningful UI boundaries/focus where required 3:1. Do not convey status through color alone. Respect reduced motion, semantic landmarks, accessible form errors, modal focus/escape behavior and screen-reader announcements. Preserve native Base UI interactions.
- No decoration that blocks navigation. Use subtle motion only to communicate change; no splash screen, slow transitions, animation per MCQ or full-page blocking overlay. Avoid excessive cards, gradients and shadows.

## Screen standards
Student dashboard: subject progress, clear next action, available mock tests, recent results. Practice/exam: distraction-free question canvas, explicit progress, stable navigation, review/flag controls, autosave indicator and accessible timer. Admin: concise KPI strip, filters, dense readable tables, detail view and clear actions. Mobile: collapsible navigation, no horizontal page overflow; wide tables can scroll locally or adapt.

## Gate
Verify all visual tokens are centralized, no repeated shell/primitive, all states present, accessible keyboard/focus/contrast and responsive layout. Test at 360px, tablet and desktop with real content. Do not claim WCAG compliance without audit.
Verify the iOS-inspired shape/layout/motion direction in light and dark themes: solid popup surfaces, consistent borders/radii, mobile sheet fit, keyboard/focus recovery and reduced motion. Check that no glass/backdrop-blur treatment or blocking decorative transition has been introduced. A skill update records direction; implementation and visual verification must be tracked separately.
