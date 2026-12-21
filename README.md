# ABLE Retail OS

AI-powered retail ERP, CRM and HRMS platform developed by Able Software.

An independent fashion retail operations demonstration with a fictional **Zudio Nagercoil Demo** workspace. No affiliation with or endorsement by Zudio. All records are synthetic. The application excludes checkout, billing and payments.

![ABLE Retail OS store overview with fictional inventory, attendance and payroll](docs/dashboard.png)

## Explore the demo

Open [ABLE Retail OS](https://able-retail-os.vercel.app) and click **Explore Demo** or select **Owner** and enter **demo123**. The credentials are illustrative. This site cannot authenticate to any business system. Use fictional entries only.

The session lives in sessionStorage. Records live in localStorage on the current browser and origin. Signing out keeps edits. Clearing site storage resets the demonstration. No database, Docker, external API keys or environment files are required.

## Run locally

Use Node.js 24 and npm. Run npm ci, npm run build and npm start, then open http://127.0.0.1:3000. For development use npm run dev. Run npm run lint, npm run typecheck and npm test after building. The browser test uses installed Chrome and port 35680.

## What you can explore

| Area | Capabilities |
| --- | --- |
| Dashboard | Stock value, staffing, approvals, expense trends and reports |
| Inventory | Products, variants, validated CSV import, stock ledger, purchase orders and partial receipts |
| People | Staff records, rosters, attendance, leave, payroll and printable salary slips |
| Operations | Expenses, service requests, assets, incidents and assigned tasks |
| Assistant | Permission-aware English and Tamil queries with record references |

The active app uses Next.js, React and TypeScript. lib/seed.ts initializes synthetic records, lib/demo.ts handles local changes, and the offline assistant reads those same records. The previous PostgreSQL application code and its tests are archived in database/ outside the demo runtime.