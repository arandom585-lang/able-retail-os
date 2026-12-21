# Local demonstration boundary
Use only synthetic records. Keep .env, pgdata, logs and CSV files private. Passwords are salted with scrypt and a process-local throttle limits repeated attempts. Sessions expire after eight hours. Cookies use HttpOnly and SameSite Strict. Use SECURE_COOKIE=true behind HTTPS. Sign out to change accounts. Re-seeding is not a password reset.

Manager, owner and admin have full demo permissions to cover the presentation. HR has staff and payroll, inventory has stock and procurement, finance has expenses and payroll. Employee reads are limited to personal records and assignments. Employee writes include their own time punches, correction and leave requests, and task completion. No production segregation of approver and submitter is enforced.

Before wider use add least-privileged database accounts, database row policies, persistent throttling, body limits, session revocation and retention controls, independent approvals, backups, private file storage and security review. Local setup uses the PostgreSQL administrator. Do not expose this instance.
## Read-only demonstration
PUBLIC_DEMO=true or the Vercel runtime disables all business mutations, owner and administrator login, external AI calls and question storage. Each guest receives a separate opaque session limited to 30 minutes. Guests share synthetic read-only records. Session hashes use different namespaces for private and public access. Public access is for tours only. Never point this application at a database containing confidential data.

Migration 002_limits adds persistent one-minute request counters. Login, assistant and snapshot requests have limits of 12, 15 and 60 respectively. The local server uses a shared bucket. Vercel mode uses the platform forwarding header with a shared fallback. Review proxy settings before any future rollout.
