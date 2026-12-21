# ABLE Retail OS

AI-powered retail ERP, CRM and HRMS platform developed by Able Software.

An independent fashion retail operations demonstration with a fictional **Zudio Nagercoil Demo** workspace. No affiliation with or endorsement by Zudio. All records are synthetic. The application excludes checkout, billing and payments.

![ABLE Retail OS store overview with fictional inventory, attendance and payroll](docs/dashboard.png)

## Explore the demo

Hosting is on hold. Run locally with Node.js 24, npm and Docker Compose. Use an empty, dedicated PostgreSQL database.

```sh
node setup.mjs
npm ci
docker compose up -d
npx prisma migrate deploy
npm run seed
npm run build
npm start
```

Wait for PostgreSQL to be ready before migrating. Open http://127.0.0.1:3000. The setup script creates a private .env once and preserves any existing file.

- **Read-only tour** — set PUBLIC_DEMO=true in .env before starting. Choose a role and select **Explore Demo**. Each visitor gets a 30-minute session. Admin and owner accounts are unavailable. The assistant runs offline.
- **Private walkthrough** — leave PUBLIC_DEMO=false. Select manager and use DEMO_PASSWORD from your local .env. Role-specific passwords are generated separately. Never share credentials or expose this mode publicly.
- **Navigation** — use the sidebar or bookmark a section such as /#product, /#attendance or /#payroll. Role checks apply to all data returned.

## What you can explore

| Area | Capabilities |
| --- | --- |
| Dashboard | Stock value, staffing, approvals, expense trends and reports |
| Inventory | Products, variants, validated CSV import, stock ledger, purchase orders and partial receipts |
| People | Staff records, rosters, attendance, leave, payroll and printable salary slips |
| Operations | Expenses, service requests, assets, incidents and assigned tasks |
| Assistant | Permission-aware English and Tamil queries with record references |

Built with Next.js App Router, TypeScript, React, Tailwind CSS, Recharts, TanStack Table, Zod, Prisma and PostgreSQL. See [architecture](docs/ARCHITECTURE.md), [database](docs/DATABASE_SCHEMA.md), [API](docs/API_DOCUMENTATION.md), [security](docs/SECURITY.md) and [assistant](docs/AI_ASSISTANT.md).

## Verification

Run npm run lint, npm run typecheck, npm run build and npm test. Tests require Chrome, ports 35678 and 35679, and schema creation permission on a local PostgreSQL instance. The suite creates and removes its own QA schema. Keep the private default mode for tests.

See the [walkthrough](docs/DEMO_GUIDE.md), [implementation limitations](docs/IMPLEMENTATION_STATUS.md) and [deployment record](docs/DEPLOYMENT.md). Payroll policies are illustrative. Do not use real employee or customer records.