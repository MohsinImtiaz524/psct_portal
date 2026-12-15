# NSCT Practice Portal — UI/UX and Journey Review

**Reviewed:** 15 December 2026  
**Scope:** Implemented routes and interactions in `nsct-platform/src`; compared against `user-journey-map.md` and `sitemap.md`. This is a source review, not a live browser usability test. Screens explicitly deferred in the project plan are marked as roadmap gaps rather than defects in shipped UI.

## Executive summary

The project has a consistent component foundation and several good recovery patterns: persistent role-aware shells, URL-backed catalogue filters, inline account form feedback, meaningful loading/error/empty states, and explicit import previews. The largest journey breaks are functional: student orientation promises a dashboard but renders a subject catalogue; the current subject detail offers only random practice despite the journey promising sequential/random/revision choices; practice copy says answers autosave although the workspace only saves after an explicit action; and the admin overview is effectively a dead end. These make the interface feel more complete than the delivered journey actually is.

## Findings by severity

### Critical journey blockers

1. **Admin landing page has no useful next step.** `/admin` only says the user has administrator access and points vaguely to profile/security; it contains no metrics, quick actions, or links into programme, subject, question-bank, or import work. The admin sidebar does expose a subset of destinations, but the landing screen itself is a dead end. Add clear role-specific actions and operational overview as those slices are available. Evidence: `src/app/(account)/admin/page.tsx`.

2. **The student dashboard route is a catalogue, not a dashboard.** `/dashboard` renders `StudentWorkspace` in overview mode; that component displays welcome copy, profile completion, and subject cards. It does not show the promised actual progress, active/recent attempts, continue-practice action, or mocks. Newly signed-in students have no obvious “what next” recommendation beyond browsing subjects. Either label this honestly as subject discovery until dashboard data ships, or fulfill the promised overview before marketing it as a progress dashboard. Evidence: `src/app/(account)/dashboard/page.tsx`, `src/modules/student-dashboard/components/workspace.tsx`.

3. **Subject detail skips practice-mode selection and hides available flows.** Its only start action hardcodes `mode: "RANDOM"`; sequential and revision choices from the journey are absent, and the primary action is hidden entirely when practice is disabled or there are no published questions. Explain the reason and present a useful next action in those states. Evidence: `StudentSubjectWorkspace` in `src/modules/student-dashboard/components/workspace.tsx`.

4. **Practice precheck promises autosave, while active practice has manual save.** The precheck tells users “Answers are saved automatically,” but `PracticeWorkspace` sends answers only when Save or Save & Submit is pressed. A student who believes the promise can navigate away and lose selections. This is a high-trust issue. Make copy match behavior or implement visible, reliable autosave and a clear saved/unsaved state. Evidence: `src/modules/assessment/components/AssessmentPrecheck.tsx`, `src/modules/practice/components/PracticeWorkspace.tsx`.

5. **The assessment navigation lacks answer-state labels and a review checkpoint.** The question navigator uses numbers/colors only; no text or legend distinguishes answered, unanswered, flagged, and current. The last-question action submits directly with “Save & Submit”; there is no unanswered count/confirmation, despite the journey requiring one. Add accessible state labels and an explicit final review/confirmation step. Evidence: `PracticeWorkspace`.

### High-priority friction

6. **Answering one option automatically advances.** Selecting an answer moves the student to the next question immediately, making it easy to overshoot and harder to compare options or change an answer in place. Keep explicit Next navigation, or make auto-advance an opt-in preference with predictable keyboard behavior. Evidence: option `onClick` in `PracticeWorkspace`.

7. **Fullscreen/integrity failure path is unclear and potentially disorienting.** The precheck silently ignores fullscreen request failures and continues to start; it also promises automatic saving. During practice, incidents are reported but the browser guard does not visibly cover or lock the question while handling an incident. Users are told events are recorded, without clear explanation of recovery/support or what happens next. Align visible rules with actual behavior, give a clear fullscreen retry/accommodation path, and ensure interruption feedback is immediate. Evidence: `AssessmentPrecheck.tsx`, `BrowserGuard.tsx`, `PracticeWorkspace.tsx`. Product copy must also avoid implying browser focus checks prove misconduct.

8. **Global navigation is incomplete relative to role needs.** Student navigation has Overview, Subjects, Profile, and Security only; there is no visible History, Mock Tests, or Performance entry. Admin navigation includes only Overview, Programmes, Subjects, Question bank, Import & export, Profile, and Security; no students, mocks, reports, or audit. Several are planned but not yet implemented, so avoid dead links; meanwhile add contextual onward paths and make unavailable journeys explicit. Evidence: `src/components/layouts/navigation.ts` and `sitemap.md`.

9. **Deep-page breadcrumb collapses to a generic label.** The shell uses the nearest navigation item label as current page; when there is no matching sidebar entry it shows “Workspace.” This loses context on deep admin/student pages. Build hierarchical breadcrumbs from route metadata and preserve a link back to the relevant list. Evidence: `src/components/layouts/app-shell.tsx`.

10. **Import offers a confusing high-impact shortcut.** Admins can choose “Import & publish all” next to the safer “Import as drafts”; the former directly exposes new content to students, with the main action phrased as a broad bulk operation. The confirm is clear about consequences, but placement creates a risky default for routine uploads. Make draft review the primary action, visually de-emphasize direct publication, and require an unmistakable confirmation showing subject and exact valid row count. Evidence: `src/modules/import-export/components/workspace.tsx`.

11. **Import preview does not clearly guide correction.** Row-level errors are present, but the user sees a large data table and separate error downloads without a prominent summary such as “12 rows need attention” or a next-step path to re-upload while retaining target/policy. Improve issue grouping, jump-to-row, and recovery continuity. Evidence: `TransferWorkspace`.

12. **Subject cards expose unclear/duplicated states.** Cards show a “Practice enabled” badge, question count, then sometimes “No published practice questions yet,” but the detail page remains the same generic topic list. Make the card communicate a clear state/action (ready, not yet available, or profile setup required), and avoid technical availability badges as the primary student-facing message. Evidence: `StudentWorkspace` and `StudentSubjectWorkspace`.

### Medium-priority usability and accessibility

13. **Assessment state feedback is ambiguous.** “Save” success appears in a generic session notice and is sticky until replaced; it does not say which answers or whether all edits are saved. Navigation can happen while a save is in flight, and there is no visible unsaved-change indicator. Use persistent “Saving / Saved / Not saved” status tied to answer revision, including retry guidance.

14. **Keyboard and screen-reader answer status needs richer semantics.** Navigator buttons have no accessible names beyond their number, and answer options are custom buttons without a radio-group/selected semantic model. Add labels like “Question 3, answered, flagged” and use native radio semantics or equivalent ARIA with arrow-key support. Ensure focus remains predictable after selection/navigation.

15. **Practice result lacks clear learning/continuation controls.** Results show a score and explanations, but only “Back to Subjects” is available in the reviewed component. No next set, retry mistakes, or return-to-dashboard path is visible. Add contextual next steps when the corresponding flows exist, and distinguish score from answered accuracy to prevent ambiguity. Evidence: review branch of `PracticeWorkspace`.

16. **Landing page does not set expectations for account setup or readiness.** It presents sign-up clearly and avoids false metrics, but does not mention email verification or whether registration may be unavailable. This can create surprise after signup; add concise “verify your email” expectations and explain access status without overloading the hero. Evidence: `src/app/page.tsx`, auth screens.

17. **Mobile nav and assessment context warrant a visual pass.** The shell has a responsive drawer and persistent header, but assessment UI is dense: numeric navigator buttons, Save controls, and previous/next actions compete in a narrow viewport. Validate at phone widths, larger text settings, and keyboard-only operation; consider a compact question selector and a pinned, clearly prioritized action area.

## Journey coverage and roadmap gaps

The current source includes public landing/auth, account shell, student subject catalogue/detail, admin academic management, question bank, and practice attempt UI. The sitemap/roadmap also promises routes not currently present in the inspected app tree, including mock catalogue/details, history, student performance, admin students/reports/audit, and mock administration. Treat these as delivery gaps, not polish defects. Keep navigation hidden until the destination is usable, while providing explicit product-level status if users can encounter a link to an unfinished area.

## Recommended order

1. Correct the practice autosave promise and show saved/unsaved state.
2. Add question navigator semantics and an unanswered review/submit confirmation; remove or make auto-advance predictable.
3. Align dashboard title/content and add meaningful next-step guidance.
4. Expose the supported practice modes and clear empty/disabled-state actions.
5. Give `/admin` working, contextual destinations and a truthful status/overview.
6. Improve shell breadcrumbs and student/admin navigation as routes become usable.
7. Refine import action hierarchy and error-correction recovery.
8. Run a moderated first-time student/admin walkthrough and mobile/accessibility review against the implemented routes.

## Review limits

This review is based on source inspection and product journey documents. No app was launched and no browser, assistive-technology, or user testing was performed. Findings about visible layout density, visual hierarchy, and focus behavior should be confirmed in a live viewport. Roadmap-only features were not scored as shipped-screen quality defects.
