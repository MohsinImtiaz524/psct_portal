---
name: frontend-architecture
description: Build reusable frontend components, layouts and feature modules in the Next.js modular monolith.
---

# Frontend architecture and component reuse
## Boundaries
Use `src/app` for route entry, layouts, loading/error boundaries and composition. `src/components/ui` owns shadcn primitives. `src/components/shared` owns cross-feature compositions; `src/components/layouts` owns shared shells. `src/modules/<feature>/components`, `hooks`, `contracts`, `server` own feature behavior. `src/lib` holds genuinely shared utilities, `src/providers` shared providers. Adapt paths to actual repository, never duplicate a working equivalent.

Example:
```text
src/
  app/(student)/layout.tsx
  app/admin/layout.tsx
  components/ui/{button,input,dialog,table,...}.tsx
  components/layouts/{app-shell,app-sidebar,app-header}.tsx
  components/shared/{page-header,search-field,data-table,filter-bar,pagination,empty-state,error-state,confirm-dialog,status-badge,upload-dialog}.tsx
  modules/questions/{components,hooks,contracts,server}/
  modules/practice/{components,hooks,contracts,server}/
  providers/
```
Route groups do not create URL segments; avoid conflicting routes. Student/admin shells share structural primitives but use authorized navigation configs. Persistent layouts retain shell during child route transitions. Never rely on navigation hiding as authorization.

## Reuse workflow
- Search repository for existing equivalent and call sites before creating a component. Extend with typed variants, props, slots and composition. Reuse existing shadcn Button for every button; use one shared SearchField, sidebar shell, filter bar, table, pagination, upload dialog and async feedback pattern. Keep domain columns and actions in feature modules.
- Do not build a second design system, custom duplicate shadcn primitives, a different uploader per feature or a universal component with dozens of flags. Extract when behavior is genuinely shared, not merely similar markup. Make stable contracts and accessibility defaults.
- Default to server components for static/initial read-only rendering; client boundaries only for interaction, browser APIs, state or query hooks. Never import server/database modules into browser code. Pass minimal safe DTOs. Use `next/link`, route prefetch selectively, lazy-load charts and heavy components. Avoid unnecessary global providers and nested layouts that remount on each navigation.
- Avoid circular dependencies: features depend on shared components/contracts, shared code never imports feature internals. Cross-module access goes through explicit public entrypoints. Separate types from server imports; use `server-only` markers where appropriate. Do not fetch the app's own HTTP endpoint from server components when a reusable service is sufficient.

## Gate
Component inventory checked; no equivalent duplicate; persistent shell; consistent variants; test keyboard and responsive behavior; no private data in props/bundle; lint/typecheck. Report any intentional duplication and why abstraction would be premature.
