# Domain ownership

Create modules as vertical features are implemented; do not scaffold empty service layers.

- auth/users: identity, profile, roles and account status.
- taxonomy/questions: academic lifecycle and versioned content.
- assessments: shared safe assignments, leases, saves, scoring and integrity.
- practice/mock-tests: selection, progress and mock definition/availability.
- reports/data-transfer/audit/settings: metrics, shared transfer jobs and administration.

Route handlers validate/authenticate and call domain services. Server components call those same services directly. Client imports must never reach server database modules. Shared infrastructure lives in lib/server; UI primitives stay in components/ui. Reconcile proposed paths with existing implementations before creating files.
