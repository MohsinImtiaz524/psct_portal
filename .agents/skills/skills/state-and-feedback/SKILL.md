---
name: state-and-feedback
description: Implement forms, server/client state, caching, navigation feedback, loading, error and success handling.
---

# State ownership and asynchronous feedback
## State ownership
- URL search params: page, search, sort, filters, selected tab when shareable. Debounce search, reset page on filter change, preserve history.
- React local state: dialog, input, dropdown, focus and transient interaction. React Hook Form + shared Zod schemas for forms; server repeats validation.
- TanStack Query: interactive remote lists/details/results; typed query-key factory scoped by resource, filters and user identity where relevant. Do not mirror query data in Zustand. Choose staleTime per volatility; invalidate targeted keys after success; avoid refetch storms, clear private caches on logout/user change. SSR data hydration only if useful and never publicly cache private data.
- Zustand: complex ephemeral exam UI or cross-component draft selection; scoped store per attempt when needed, reset on logout or attempt switch. No auth secrets, correct answers or server-authoritative score in browser state. Persist minimal drafts only if privacy policy allows; DB is source of truth.

## Shared state presentation
Use shared `EmptyState`, `ErrorState`, table skeleton, `StatusBadge`, `ConfirmDialog`, `AsyncButton` or existing equivalents and one toast provider. Do not make duplicate toasts in hook + component. Map typed server error codes to clear UI messages; field errors inline, global errors with actionable retry, sensitive internals only in protected logs.

| State | Required behavior |
|---|---|
| Initial loading | Local size-matched skeleton; persistent shell remains usable |
| Background refetch | Keep existing data; subtle refresh indicator if useful |
| Empty | Explain no data vs no matching filters; relevant action |
| Validation error | Field message, accessible focus/summary, preserve values |
| Network error/offline | Show saved/unsaved status, retry and recovery; never fake success |
| Pending mutation | Button-level pending, prevent duplicates; preserve other controls |
| Success | Reflect confirmed server result, targeted invalidation, one concise confirmation |
| Forbidden/expired | Explain access issue, safe navigation/re-auth; retain permissible draft |
| Conflict | Reload/reconcile current revision; never silently overwrite newer data |

## Mutation and exam behavior
Fetch 10 assigned practice questions together; local navigation instant. Batch dirty answers with debounce/jitter; sequence revisions and acknowledge saved changes. Ignore stale responses; cancel or reconcile outdated requests. On reload restore server state, merge only valid newer unsaved drafts under defined policy. Do not rely on browser unload. Optimistic updates only for reversible low-risk actions, with rollback; never optimistically claim mock submitted, payment settled or score calculated. Final submission has explicit server acknowledgment and safe retry via idempotency. Timer uses server deadline and display-only local ticking. Keep timer display separate from the entire exam tree to avoid rerenders.

## Gate
Exercise loading, offline, slow response, out-of-order response, duplicate click, error, retry, empty and success. Check no repeated fetch on every render, no stale private cache after logout, and no lost answer on navigation/reconnect.
