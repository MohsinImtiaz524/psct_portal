# Student practice streaks plan

## Goal

Encourage a steady practice habit by showing students their current streak, their best streak, and which days they practised. Keep the first release simple, accurate, and supportive: no streak freezes, leaderboards, notifications, or punitive reset messaging.

## Existing system to build on

- `/dashboard` is rendered by `StudentOverviewWorkspace` in `src/modules/student-analytics/components/StudentOverviewWorkspace.tsx`.
- The dashboard already uses a reusable `SummaryCard` and fetches recent practice history through `/api/v1/student/history`.
- A completed practice attempt has an `AttemptResult` row with finalized timestamp and answer counts. Active attempts do not have a result.
- The account shell and shared semantic tokens already provide responsive layout, icons, cards, status, and loading/error patterns.

## Product rules for v1

1. A practice day is earned when a practice attempt is finalized and has at least **5 answered questions** (`correctCount + incorrectCount`). Skipped questions do not count. This avoids awarding a day for opening an attempt or submitting it without meaningful practice.
2. Each student can earn at most one activity day per calendar day. Additional qualifying attempts that day still appear in history but do not extend the streak more than once.
3. Use **Asia/Karachi** as the v1 calendar timezone because this portal is for Pakistan exam preparation. Convert the server-recorded `finalizedAt` into that timezone before deriving the activity date. Do not use the browser clock or browser locale for streak calculations.
4. The current streak counts consecutive earned calendar days ending today, or yesterday if the student has not practised yet today. After a full missed day it is zero. Best streak is the longest consecutive run in recorded activity.
5. Streaks are calculated only from finalized `PRACTICE` attempts. `MOCK` attempts are excluded in v1 to keep the habit tied to intentional daily practice. Abandoned attempts and active sessions do not count.
6. Copy should stay encouraging and factual: show how to continue, without shame language or false urgency.

## Dashboard experience and components

Place a **Practice streak** section below the welcome header and above the existing recent-practice summary.

| UI piece | What it shows | Component approach |
|---|---|---|
| Streak summary card | Flame icon, current streak in days, best streak, and a short next-step message | Reuse the dashboard `SummaryCard` visual recipe; add a `Flame` icon from Lucide. Use semantic `bg-card`, border, and text tokens. |
| Weekly activity row | Seven labelled days (Mon–Sun), with completed days marked and today identified | New small `StreakWeek` component. Use text labels and accessible status text as well as visual marks; do not rely on color alone. |
| Loading state | A compact local skeleton or existing `LoadingState` while the streak request loads | Keep the rest of the dashboard visible and stable. |
| Error state | Inline retry message for streak data | Follow existing `ErrorState` pattern; recent history must remain usable if streak data fails. |
| No activity state | “Complete a short practice set to start your streak” and a link to `/subjects` | Reuse `EmptyState` or a simple text action inside the card. |

On narrow screens, keep the summary and week row inside one card that wraps cleanly. Avoid adding a full calendar or a new navigation destination in v1.

## Data and backend design

### Recommended source of truth

Use a compact `StudentPracticeDay` table instead of scanning every attempt whenever the dashboard loads. Create at most one row per student and Pakistan local date:

- `studentId` UUID, foreign key to `User`
- `activityDate` PostgreSQL `DATE`
- `qualifyingAttemptCount` integer
- `answeredQuestionCount` integer
- `createdAt` timestamp
- unique constraint on `(studentId, activityDate)`
- index on `(studentId, activityDate DESC)`

Write/upsert this row inside the same transaction that finalizes an eligible practice attempt and creates its immutable result. The update must be idempotent: replaying a finalize request must not add counts twice. Keep the unique day constraint as the final protection against concurrent writes. Do not update activity for mocks, abandoned attempts, or results below the five-question threshold.

The activity table is a derived projection; `AttemptResult` remains the auditably complete source from which it can be rebuilt. Add a small reconciliation/backfill script or bounded admin/dev task in the same delivery so existing finalized attempts earn historical days on rollout. Use server-side `finalizedAt` for the date conversion.

### Streak calculation

Read the student's activity dates from a bounded recent window sufficient to determine the active run and best run (or aggregate on the server with indexed dates). Return a small DTO, for example:

```ts
{
  currentStreak: number;
  bestStreak: number;
  todayQualified: boolean;
  week: { date: string; earned: boolean; isToday: boolean }[];
  qualifyingQuestionsToday: number;
}
```

Return ISO calendar dates and numbers only. Never send ORM models or recalculate dates in the client. Consider pagination/backfill boundaries when computing best streak so a limited query cannot silently understate a student's record.

### API and module ownership

- Add a read-only `GET /api/v1/student/streak` route, authenticated with `requirePrincipal("STUDENT")`.
- Put calculation and DTO mapping in the student analytics module (or a focused streak service owned by that module); keep the route thin.
- Update the assessment finalization path, not the browser client, to record qualifying activity in its existing transaction.
- Use a dedicated React Query key such as `["student-overview", userId, "streak"]` and invalidate it after successful finalization, alongside the existing history/dashboard invalidation.
- Do not accept a student ID or activity date from the client.

## Delivery sequence

1. **Confirm rules and contracts:** settle five answered questions, Asia/Karachi date boundary, and exclusion of mock attempts; add DTO and schema migration.
2. **Reliable activity recording:** update the single finalization transaction with an idempotent daily upsert; cover result replay, same-day attempts, boundary time, abandoned attempts, and mock exclusion.
3. **Existing-history backfill:** build and review a one-time bounded backfill from finalized practice results. Make it safe to rerun and compare row counts before/after.
4. **Read API:** implement authorization, current/best calculations, weekly dates, and stable errors/loading behavior.
5. **Dashboard UI:** add `StreakCard` and `StreakWeek`, compose existing shared states and tokens, and refresh the query after a successful submission.
6. **Release checks:** validate migration on an isolated development/staging database, verify time-zone edge cases and mobile layout, then deploy through the normal reviewed migration workflow.

## Acceptance criteria

- A qualifying finalized practice session creates exactly one activity day, even if its finalize request is replayed.
- A session with fewer than five answered questions, an abandoned session, or a mock session does not create an activity day.
- Two qualifying attempts on the same Pakistan calendar day still create one streak day.
- A session finalized on either side of midnight in UTC is assigned to the correct Asia/Karachi date.
- Current streak handles practice today, yesterday, and a missed full day correctly; best streak matches the complete recorded history after backfill.
- Existing students see their historical eligible days after the backfill; retrying the backfill does not duplicate activity.
- Dashboard streak failure does not hide recent practice or prevent browsing subjects.
- Keyboard and screen-reader users can identify each weekday and whether it counts; small screens do not horizontally overflow.

## Not in v1

Streak freezes, points, badges, leaderboards, push/email reminders, custom time zones, streak sharing, and mock-test streak credit. Revisit these only after students have used the basic feature and there is evidence they help learning rather than encourage low-quality activity.
