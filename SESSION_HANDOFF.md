# Session handoff — Admin final synchronization

Updated 2026-12-15, Asia/Tehran. Next phase: the approved coordinated three-repository cleanup and `PLANEXA_MASTER_STATE.md` consolidation (not started here).

## State

- Admin synchronization published to `origin/main` (exact SHA: `git log -1` on `origin/main`; recorded in the final report). Not deployed.
- Backend: G-1 correction published as `6a4456d1410e94d97a06e2b47852f64051adf2cd` on `origin/main`. Owner's uncommitted `compose.yaml` untouched.
- Client: unchanged at `origin/main` `94d97c8` (no contract sync required: the Client never calls Admin operations and generates types from its own vendored contract).
- Contract: Backend `6a4456d` `docs/api/openapi.json`, SHA-256 `6d0c74d1…82d1`; 218 Admin operations.

## What was delivered

- Support Categories and Moderation Reasons catalogs (`/support/categories`, `/moderation/reasons`), changed ticket/case/evidence presentation, configuration/privacy notices.
- G-1: Personal retention policy readable read-only through `GET /api/v1/admin/workspaces/retention-policies?context=PERSONAL`; card on Privacy & Retention → Policies.
- Reports: `docs/admin-final-sync-audit.md`, `docs/admin-final-operation-matrix.md` (generator `scripts/admin-operation-matrix.mjs`), `docs/admin-personal-delta-coverage.md`, `docs/admin-final-live-recheck.md`.

## Protected reusable verification tooling

- `tests/live/admin-local.live.ts` + `tests/live/vitest.live.config.mts`, run with `npm run test:live:local`.
- Opt-in only (not in `npm test`/`quality`); refuses non-loopback API origins; credentials only via `ADMIN_LIVE_ACCOUNTS` / `ADMIN_LIVE_TOTP_SECRETS` files outside the repository; sanitized output in `.verification/` (gitignored).
- Four synthetic Admins (one per role) exist only in the disposable test database. The five permanent Admin accounts were never used.

## Not in Git (by design)

`docs/admin-final-ux-evidence/` (25 screenshots + measurements), `.verification/` logs and evidence, `PLANEXA_SUPER_ADMIN_UPDATE.md` (owner directive, left untracked), local credential files in the session scratch area.

## Remaining limitations

- Deployment of Backend `6a4456d` + Admin, then the owner checklist in `docs/admin-final-live-recheck.md`. Nothing is deployed-verified for this batch.
- G-2 Ticket and catalog-backed report fixtures require ordinary Client users.
- G-3 Local P4 verification blocked by restore-replay quarantine on the disposable test DB (not bypassed).
- G-4 Catalog 409 reasons are not public reason codes (expansion deferred).
- Historical 17 BLOCKED, 1 PARTIAL, 3 SAFETY EXCLUDED rows; PD-04, SH-B1, SH-B2, BO-5 remain Client/Backend items.
