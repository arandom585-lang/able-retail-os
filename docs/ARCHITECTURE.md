# Runtime
The Next App Router serves a static React shell and a dynamic JSON endpoint. The browser receives an authorized snapshot and computes charts, filters and exports with lib/report.ts. Refresh after external changes. Large deployments will need paged queries and server aggregation.

lib/server.ts resolves identity and branch from the opaque cookie. lib/catalog.ts defines allowlisted form fields. lib/write.ts validates and executes serializable operations with lib/workforce.ts. Prisma models handle relational operations. Raw queries use fixed or catalog-controlled identifiers and bound values. Never pass external identifiers as SQL. Add device-specific authentication and replay protection before adapting time events to the hours function.

An account belongs to one branch. A branch belongs to one organization. Multiple memberships, consolidated reports and cross-branch stock transfers need a separate grant model.