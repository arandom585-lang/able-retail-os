# ABLE Retail OS deployment record

Updated 21 December 2026.

- Public repository [arandom585-lang/able-retail-os](https://github.com/arandom585-lang/able-retail-os) published on main. GitHub confirmed public visibility, default branch main and anonymous HTTP 200.
- Deployment is pending the dedicated cloud database. The authenticated Vercel account reports a Pro trial available. Authorization covers only a free trial without automatic charges. The trial has not been started while the database is pending. See [trial billing conditions](https://vercel.com/docs/plans/pro-plan/trials). No public application URL, project link or automatic deployment has been configured. No live verification has occurred.
- Local PostgreSQL 16 is operational. The separate Neon free-tier database (able-retail-os-demo, Singapore) is on hold by explicit request after the marketplace terms prompt. The CLI returned integration_terms_acceptance_required. No hosting project was created. No cloud credentials have been provisioned.
- Incremental infrastructure spend is $0 per month. No paid services enabled.

## Release configuration

PUBLIC_DEMO=true enables read-only exploration. Vercel runtime also forces this mode. Use only a dedicated synthetic database. Configure DATABASE_URL server-side with a pooled Neon URL for the dedicated able_retail_demo database. The Vercel runtime checks host and database name, requires strict TLS and limits each process to two connections. The host and database name checks do not establish ownership. Verify the dedicated project before providing credentials. Run migrations and the one-time seed separately over a direct TLS connection. Do not publish local .env files or use existing production data. Prisma Client generates during installation. Use the repository root, npm ci and npm run build. The offline assistant needs no provider key.

Acceptance testing in the local production build covers core workflows, role restrictions, public demo sessions, throttling, hash navigation, refresh and mobile width. Repeat against any eventual public URL before claiming a release.