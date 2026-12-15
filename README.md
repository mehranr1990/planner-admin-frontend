# planner-admin — Planexa Platform Admin (Super Admin)

Independent administration frontend for Planexa operators: identity and RBAC, users, workspaces,
security, audit, privacy and retention, operations, communications, support, moderation, plans,
subscriptions, billing, flags, configuration, platform settings and analytics (22 modules).

**Project state, contract baseline, verification evidence, open issues and deployment notes:**
[`../planner-backend/PLANEXA_MASTER_STATE.md`](../planner-backend/PLANEXA_MASTER_STATE.md) (single
authoritative document for all three repositories). Agent rules: [AGENTS.md](./AGENTS.md).

## Architecture summary

- Next.js 16.4.5 App Router, React 19.3, TypeScript strict, TanStack Query, openapi-fetch +
  openapi-typescript, zod, Ocean Glass design system (plain CSS). Exact versions pinned in
  `package.json`.
- One catch-all route (`app/[[...slug]]`) with a client router: route registry `src/routes/`,
  views `src/views/`, shell and auth gate `src/shell/`, transport `src/api/` (Live) and
  `src/api/mock/` (Mock, excluded from production bundles).
- Contract: `openapi/admin.json`, the `/api/v1/admin/*` subset of the Backend's committed
  `docs/api/openapi.json`, pinned to Backend `6a4456d1410e94d97a06e2b47852f64051adf2cd` (218 Admin
  operations, 22 modules); catalog `src/api/catalog.json`; every operation is bound to a screen.
- Separate Admin cookie realm with MFA; UI gating mirrors the Backend role catalogs, and the server
  stays authoritative.

## Setup

```bash
npm ci
npm run dev                                    # http://localhost:3001, Live mode (API at NEXT_PUBLIC_ADMIN_API_ORIGIN, default http://localhost:3000)
NEXT_PUBLIC_ADMIN_DATA_MODE=mock npm run dev   # Mock mode (development only; ignored in production builds)
```

The Backend's `CORS_ORIGINS` must include the Admin origin when it is not served same-origin.

## Environment variables (names only)

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_ADMIN_API_ORIGIN` | Backend origin; empty in production = same origin (browser origin) |
| `NEXT_PUBLIC_ADMIN_DATA_MODE` | `live` (default) or `mock` (development only) |
| `NEXT_PUBLIC_ADMIN_ENV_LABEL` | Environment tag in the top bar |
| `OPENAPI_BACKEND_REPO` | Optional Backend checkout path for `openapi:sync` |
| `ADMIN_LIVE_API_ORIGIN`, `ADMIN_LIVE_ACCOUNTS`, `ADMIN_LIVE_TOTP_SECRETS`, `ADMIN_LIVE_BROWSER_ORIGIN`, `ADMIN_LIVE_EVIDENCE` | Opt-in local live runner only; account and TOTP files live outside the repository |

## Commands

| Purpose | Command |
|---|---|
| Development / production build / start | `npm run dev` / `npm run build` / `npm run start` (port 3001) |
| Complete gate (once per batch) | `npm run quality` (OpenAPI drift, integration matrix, typecheck, lint, formatting, tests, build, Mock isolation) |
| Tests | `npm test` |
| Contract sync / check | `npm run openapi:sync` / `npm run openapi:check` |
| Matrices | `npm run integration:check`, `node scripts/admin-operation-matrix.mjs`, `node scripts/coverage.mjs` |
| Recorded acceptance | `node scripts/acceptance.mjs` (writes `docs/platform-admin-local-acceptance.json`; logs in ignored `.verification/`) |
| Local live runner (opt-in, loopback only) | `npm run test:live:local` |
| i18n helpers | `node scripts/missing-i18n.mjs`, `node scripts/add-fa.mjs <pairs.json>` |

## Deployment

No Dockerfile, compose service or proxy configuration for the Admin exists in any Planexa
repository. The application is a standard Next.js build (`npm ci && npm run build && npm run start`,
port 3001) served same-origin with the API (empty `NEXT_PUBLIC_ADMIN_API_ORIGIN`, Live mode). The
actual production wrapper used by the owner (`admin.planexa.ir:8443`) is outside the repositories;
see master state §35 for the documented gap.

## Reference index

- Per-operation implementation and verification: [`docs/admin-final-operation-matrix.md`](docs/admin-final-operation-matrix.md)
- Operation-to-screen bindings: [`docs/platform-admin-api-integration-matrix.md`](docs/platform-admin-api-integration-matrix.md)
- Historical deployed verification (2026-11-28, 212 operations): [`docs/platform-admin-live-api-matrix.md`](docs/platform-admin-live-api-matrix.md), [`docs/platform-admin-live-evidence.json`](docs/platform-admin-live-evidence.json)
- Route checklist and design specification: [`planner-admin-handoff/spec/COVERAGE.md`](planner-admin-handoff/spec/COVERAGE.md), [`planner-admin-handoff/`](planner-admin-handoff/)
