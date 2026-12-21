# ABLE Retail OS demo deployment

The production project is [able-retail-os](https://able-retail-os.vercel.app) on Vercel. Git integration builds [main](https://github.com/arandom585-lang/able-retail-os) from the repository root. Run npm ci, npm run lint, npm run typecheck, npm run build and npm test. Tests use Chrome and port 35680. No environment variables, external services, database or migrations are required.

## Incident and resolution

On 21 December 2026 the domain served f7825d0. Mounting the page called GET /api. Its rate limiter queried Prisma before authentication, returning HTTP 500 because DATABASE_URL was missing. Commit 1e16dbd failed during route collection when lib/server.ts validated the hosted URL at import time. Production kept serving the prior build.

Commit 560359e removed the browser's dependency on that endpoint. The active client uses a synthetic seed, sessionStorage and localStorage. The offline assistant reads local records. GET /api returns only demo metadata and POST is disabled. The original provider and database tests are preserved under database/ outside the active app and its dependencies.

## Verification

Live testing confirmed Explore Demo, Owner with demo123, populated dashboard and tables, a locally added supplier after reload, attendance answers, sign-out and mobile navigation. Each fresh browser starts from synthetic records. No changes are shared across devices. Only use fictional entries. The password is a public demonstration convenience, not an identity or security boundary.