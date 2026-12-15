# Admin final synchronization audit

2026-12-15, Asia/Tehran. One consolidated batch on `fix/admin-final-sync` (from Admin `44519bc`), followed by the owner-authorized G-1 Backend correction and publication. Not deployed; not production-accepted.

Related: [operation matrix](admin-final-operation-matrix.md) · [Personal delta coverage](admin-personal-delta-coverage.md) · [live recheck](admin-final-live-recheck.md).

## Baselines

| Item | Value |
|---|---|
| Backend | Synchronized at `3c7bdbf`; G-1 correction published as `6a4456d1410e94d97a06e2b47852f64051adf2cd` on `origin/main`. Owner's uncommitted `compose.yaml` untouched. |
| Client | `origin/main` `94d97c8`. Not changed: the Client vendors its own OpenAPI copy for its own types and never calls Admin operations, so no Client sync was required. |
| Admin | Branch from `44519bc`; previous session's live-evidence doc updates and `PLANEXA_SUPER_ADMIN_UPDATE.md` preserved. |
| Contract | `docs/api/openapi.json` at `6a4456d`, SHA-256 `6d0c74d136913c98f9d3d416041df089869ebe93cf66760912630a3711af82d1`; handoff mirror JSON-identical. (`3c7bdbf`: `c2e7cd89…1bba`, the C01–C12 anchor.) |
| Operation totals | 1,575 → 1,589 total; Admin 212 → **218** (6 added, 12 changed, 200 unchanged, 0 removed); 22 modules; role capability catalogs unchanged. G-1 changed one existing operation's parameter, not the count. |
| Admin generator source | `scripts/openapi-sync.mjs` and `scripts/integration-catalog.mjs` pinned to `6a4456d`; outputs regenerated, never hand-edited |

## Contract delta (all 218 operations diffed, schemas fully dereferenced)

- **Added (6):** `GET/POST /admin/support/categories`, `PATCH /admin/support/categories/{id}`, `GET/POST /admin/moderation/reasons`, `PATCH /admin/moderation/reasons/{id}`. Read uses `admin.support.read` / `admin.moderation.read`; writes `admin.support.configure` (SUPER_ADMIN) / `admin.moderation.manage` (SUPER_ADMIN, SECURITY_REVIEWER). Writes need recent MFA and `Idempotency-Key`; PATCH is full-state with `revision`; keys and support queue are immutable; no DELETE.
- **Changed (12):** support ticket list/detail and 4 ticket mutations (`categoryId`; evidence `status`, `downloadEligible`); moderation case list/detail, report, state, penalty (`reasonId`; evidence fields); Workspace retention catalog (Personal policy variant; since `6a4456d` `context` is required and accepts PERSONAL).
- **Not exposed by the API (G-4, deferred):** catalog conflict reasons (`STALE_REVISION`, `REASON_TARGET_IN_USE`, duplicate key) arrive as generic `409 CONFLICT`.

## G-1 correction (Backend `6a4456d`)

- **Root cause.** (1) The Admin management OpenAPI generator omitted `required` on query parameters, so the server-required `context` was published as optional. (2) The Admin query enum allowed only TEAM/COMPANY, and the Personal branch of the retention catalog required an ordinary account actor, although the Personal policy is a single fixed owner-approved policy with no account data.
- **Domain check.** The Personal policy (`personalRetentionPolicy`) is static metadata built from configuration: 7-day deletion grace, backup expiry ≤ 30 days, acknowledgement required, no automatic resource deletion, per-resource rules. Reading it exposes no private content.
- **Correction.** `context` accepts TEAM, COMPANY, PERSONAL and is published as required (input-mode schema, so defaulted filters such as `limit` stay optional; only this operation's contract changed). `RetentionSelectionService.adminCatalog` returns the static Personal policy without account access; Team/Company keep the existing gated path. Permission (`admin.workspaces.create`), privacy gates, Workspace creation types (TEAM, COMPANY) and retention rules unchanged. No migration; no data touched. Unconfigured policy version still returns 409 rather than inventing a policy.
- **Admin.** `workspaces.retentionPolicies` accepts PERSONAL; read-only Personal policy card on Privacy & Retention → Policies (live and mock), hidden for roles without the capability; Workspace creation still offers only Team/Company policies.
- **Tests.** Backend: contract (enum, required, non-creatable Personal, defaulted filters optional) and service (no actor/account access, Team/Company path, ordinary boundary preserved, unconfigured version). Admin: published parameter, live adapter request/response validation, card by role. Local live: Super Admin 200; Support, Security Reviewer, Billing 403.

## Implementation

| Area | Change |
|---|---|
| Typed transport | `transport.catalogs` (7 methods); live implementation on the typed openapi-fetch client (response schema validated in the existing middleware); mock implementation mirrors the Backend's ordering, cursor, unique-key, revision, target-in-use, archive and permission/recent-MFA rules. `workspaces.retentionPolicies` accepts PERSONAL. |
| New routes (2) | `/support/categories` (Support tab "Categories"), `/moderation/reasons` (Moderation tab "Reasons"); gated by module read permission; dedicated screen in every data mode (`ScreenBinding.dedicated`) |
| New controls | Create category / Create reason; Edit (prefilled full state); Archive; Restore; queue / target-type filter; cursor pager; availability tags; read-only Personal retention policy card |
| Changed screens | Ticket/case details: null `categoryId`/`reasonId` shown as "Legacy text only"; evidence download disabled unless `downloadEligible`; Workspace creation offers only policies for the chosen type; configuration/settings/privacy notices |
| Flow dialog | Optional `conflictMessage` for 409s that may not be stale revisions; Refresh & reapply stays available |
| Tooling | Derived counts/revision in integration matrix and acceptance summary; `scripts/admin-operation-matrix.mjs` (separate verification columns); opt-in loopback-only live runner `tests/live/` (`npm run test:live:local`) |
| i18n | 63 Persian UI strings, 5 Persian binding notices, 15 contract-vocabulary words |

Preserved: all previous routes, bindings, adapters, confirmation/reason/MFA/idempotency/revision flows, Admin design system, mock isolation from production, separate Admin authentication, the five permanent Admin accounts (not used, not changed).

## Workspace and Shared deltas

The Backend changed no Admin Workspace, membership, invitation, commerce, configuration, security, operations or analytics contract between `7f8582` and `6a4456d` apart from the retention catalog. Existing Admin Workspace/membership screens remain correct and were not rebuilt.

| Area | Admin result |
|---|---|
| Project | No Admin Project contract; independent custody, associations, estimates, templates and PD-04 remain Client/Backend items. |
| Team / Company | Admin directory, membership, invitation and owner-transfer controls unchanged; Company association is not shown as content access; no guest seats. |
| Social | No Admin Social contract; moderation target kinds are the only Social-adjacent Admin vocabulary and are used as published. |
| Shared | No global message/meeting reader. SH-B1 and SH-B2 are Backend/Client behaviours with outstanding production rechecks; BO-5 (intermittent Client network errors) is not an Admin item. |

## Permission safeguards

UI gating mirrors `role-permissions.json`, generated from the Backend reference and unchanged; the server remains authoritative. Component tests and mock browser: Support sees Categories read-only and Reasons forbidden; Billing is forbidden on both; Security Reviewer manages Reasons; only roles with `admin.workspaces.create` see the Personal policy. Local live: Personal policy denied (403) to Support, Security Reviewer and Billing. No impersonation, no Client endpoints, no content access from catalog or policy metadata.

## Results

**Full gate (Backend 3c7bdbf), run once via `node scripts/acceptance.mjs`:** OpenAPI drift, integration matrix, typecheck, ESLint (0 warnings), formatting, unit + component tests 465/465 in 15 files, production build, production Mock isolation — all PASS (`docs/platform-admin-local-acceptance.json`).

**G-1 focused checkpoint (Backend 6a4456d), unchanged scope reused:**

| Check | Result |
|---|---|
| Backend contract + service tests (new) | 9/9 PASS |
| Backend affected unit areas (spaces, admin-management, api-contracts) | 57 files, 255/255 PASS |
| Backend typecheck, `openapi:check`, Prettier and ESLint on changed files | PASS |
| Backend contract / compatibility / architecture projects | 222/225 in the parallel run; the 3 failures were timeouts (14–26 s) in unrelated specs and passed 7/7 when rerun in isolation |
| Admin OpenAPI drift + integration catalog (6a4456d, 218 ops) | PASS |
| Admin operation-to-screen matrix (218/218, 117 routes) | PASS |
| Admin typecheck, ESLint (0 warnings), formatting | PASS |
| Admin affected tests (G-1, C04/C05, published integration, all-pages smoke, security, config/analytics, src units) | 10 files, 424/424 PASS (5 new G-1 tests) |
| Admin production build + Mock isolation | PASS — 86 JS artifacts, no mock markers |
| Local live (actual adapters, Backend 6a4456d build) | Super Admin Personal policy 200; Support, Security Reviewer, Billing 403 |

No assertion, timeout or security check was weakened.

## Residual gaps

- G-2 No Admin ticket or catalog-backed report creation; populated catalog references need ordinary Client fixtures. No Admin ticket creation or impersonation was added.
- G-3 Local live verification of P4 is blocked by restore-replay quarantine on the disposable test DB; not bypassed.
- G-4 Catalog 409 reasons are not public; Admin copy stays context-based (expansion deferred).
- All new/changed operations: **PENDING DEPLOYMENT**; no deployed verification in this batch.
- Historical 17 BLOCKED (5 of them now schema-changed) + 1 PARTIAL + 3 SAFETY EXCLUDED rows remain; exact needs in the live recheck. PD-04, SH-B1, SH-B2, BO-5 preserved.
- Mock-mode legacy Support/Moderation prototype pages still use prototype fixtures for tickets/cases (Live and production use the contract screens).

## Deviations from the directive

- Browser inspection used the mock data mode; no live browser workflow is claimed.
- The local backend ran from the Backend's own build with the owner `.env` plus process-only overrides (test database, loopback ports, mail sink, push off, scratch storage/control roots, Shared dev test mode off, a synthetic `PERSONAL_ERASURE_POLICY_VERSION`); no source, database or owner configuration was changed for it.
- Four synthetic Admins remain in the disposable test database; the permanent accounts were not used.
