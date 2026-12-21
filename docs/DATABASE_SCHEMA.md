# PostgreSQL 16
See prisma/schema.prisma for the introspected relations and prisma/migrations/001_init/migration.sql for checks and unique constraints. Seed once on an empty migrated database.

- organization → branch → account, employee and operational rows. roles → permission. session_token stores SHA-256 digests.
- department and category classify product → variant → balance. movement.delta is signed. Count sets the physical balance through a difference entry. Damage and missing incidents debit only upon approval.
- supplier → purchase → line → receipt. The UI creates one line per order. received cannot exceed ordered units.
- employee → roster, attendance, absence, correction, salary and payroll. period is unique per branch and month. Attendance and roster enforce one record per employee and date.
- customer → complaint, asset → maintenance. task and asset reference employees. expense, approval, notification, conversation and audit are branch scoped.

Financial columns use integer paise with PostgreSQL int limits. Times are local HH:mm. Calendar dates use YYYY-MM-DD and periods YYYY-MM. Branch checks are applied by application code. Direct database writers must independently verify related branch IDs.