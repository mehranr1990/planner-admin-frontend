# Admin final live recheck

2026-12-15, Asia/Tehran. Branch `fix/admin-final-sync`. No credentials, cookies, TOTP secrets or tokens are recorded here.

## Environments used

| Environment | What ran | Result |
|---|---|---|
| Mock (dev server, port 3011) | Browser inspection of `/support/categories` and `/moderation/reasons` through the real UI and mock transport | See browser evidence below. Mock evidence is not live evidence. |
| Local isolated backend (127.0.0.1:3010) | Backend `3c7bdbf` build, then `6a4456d` for G-1, against the disposable integration test database (161/161 migrations, through M135); mail sink, push disabled, scratch storage; 4 synthetic Admins (one per role) provisioned with the Backend's own tool | Authentication and P1 reads verified through real adapters; P4 engagement routes unusable (below). |
| Deployed (`planexa.ir:8443`, `admin.planexa.ir:8443`) | One anonymous public maintenance read (HTTP 200) to confirm reachability | No deployed verification of this batch. Backend `6a4456d`, Client `94d97c8` and this Admin branch are not confirmed deployed: every changed or new operation is **PENDING DEPLOYMENT**. |

The reusable runner is tracked at `tests/live/admin-local.live.ts` with `tests/live/vitest.live.config.mts` (`npm run test:live:local`). It is opt-in, never part of `npm test` or `npm run quality`, refuses any non-loopback API origin, and reads synthetic credentials only from files outside the repository (`ADMIN_LIVE_ACCOUNTS`, `ADMIN_LIVE_TOTP_SECRETS`). It drives `liveTransport` and `requestJson` with a memory-only cookie jar, a browser Origin, ≤ 2 requests/second and honours `Retry-After`. Sanitized output goes to `.verification/` (gitignored). The four synthetic Admins remain in the disposable test database; the five permanent Admin accounts were not used.

## Local live results (actual adapters)

| Role | Operation | Result |
|---|---|---|
| All 4 roles | `two-factor/enable` → `verify-totp` → `sign-out` → `sign-in/email` → `verify-totp` → `session` | OK; role returned matches; 429 sign-in throttling observed and honoured (Retry-After 5–60 s) |
| SUPER_ADMIN | `GET /admin/users` | 200, schema valid |
| SUPER_ADMIN | `GET /admin/workspaces/retention-policies` without `context` (Backend 3c7bdbf) | 400 VALIDATION_ERROR — led to G-1 |
| SUPER_ADMIN | same with `context=TEAM` / `COMPANY` | 403 from the local Shared-kernel gate (environment; unchanged by G-1) |
| SUPER_ADMIN | `context=PERSONAL` (Backend 6a4456d) | **200**, one Personal policy: grace 7 days, backup maximum 30 days, schema-valid through the adapter |
| SUPPORT, SECURITY_REVIEWER, BILLING_MANAGER | `context=PERSONAL` (Backend 6a4456d) | **403** — genuine permission denial (`admin.workspaces.create`; this route has no privacy-gate interference) |
| Anonymous | `GET /api/v1/platform/maintenance` | 200, `available: true`, parsed by the shared reader |
| All 4 roles | Every P4 engagement read/write tried (support notices/queues/categories, moderation reasons) | Generic 403 for every role, including SUPER_ADMIN |

The P4 403s are an environment limitation, not authorization evidence: the engagement controller calls the privacy gate before any permission check, and the startup restore-replay control verification quarantines it when the erasure/Shared control ledgers do not match the database. The only locally consistent database/ledger pair is the owner's development database, which this batch must not use. Role denials for the new catalogs are therefore **not** claimed live.

## New and changed workflows

| Workflow | Implementation | Verification |
|---|---|---|
| Support categories: list, queue filter, cursor, create, full-state edit, archive, restore | `/support/categories`, `src/views/engagement-catalogs.tsx`, `transport.catalogs` | LOCAL CONTRACT VERIFIED (component tests by role, fetch-stub request/response contract); browser (Mock); local live BLOCKED (G-3) |
| Moderation reasons: list, target filter, create, edit target types, archive, restore | `/moderation/reasons` | Same as above |
| Ticket/case catalog references and evidence eligibility | Generic contract screens | LOCAL CONTRACT VERIFIED |
| Retention catalog union and Workspace creation filter | `workspaces.retentionPolicies`, `/workspaces/new` | LOCAL CONTRACT VERIFIED |
| Personal retention policy (G-1), read-only | `/privacy/policies` card, `workspaces.retentionPolicies('PERSONAL')` | Local live adapter verified incl. role denials; mock browser inspected (1366, 390 RTL, 320); PENDING DEPLOYMENT |
| Configuration default/enforcement notices | `/configuration`, `/settings`, `/settings/general` | Presentation only; contract unchanged |

## Browser evidence (Mock)

Headless Chrome via DevTools Protocol; measurements in `docs/admin-final-ux-evidence/measurements.json`, 25 screenshots (2.7M) in the same local folder (not for Git).

- Viewports 1366×768, 1920×1080, 390×844, 320×640; English/dark and Persian/RTL/light: no horizontal page scroll on either page; editor dialogs fit at 320 px (296 px wide).
- Empty create submission marks 3 required fields (key, queue or target types, name) and sends nothing.
- SUPPORT: Categories visible read-only (Create and Edit disabled with the permission reason); Reasons shows the forbidden page with `admin.moderation.read`.
- Navigation tabs "Categories" / "دسته‌ها" and "Reasons" / "دلایل" present and gated by the module read permission.

## Historical non-verified rows (2026-11-28 matrix) — current classification

| Operation | Historical | Current | Exact remaining need |
|---|---|---|---|
| `two-factor/verify-backup-code` | BLOCKED | BLOCKED | A disposable Admin with backup codes on a consistent environment; permanent accounts' codes must not be consumed. Local synthetic Admins exist but backup-code use was not exercised in this batch. |
| `moderation/cases/{id}/content` | PARTIAL (expected 404) | PARTIAL | A case reported by an ordinary Client user against a real private resource. |
| `moderation/cases/{id}/evidence` | BLOCKED | BLOCKED; UI now gated on `downloadEligible` | Client-supplied evidence that is scanned AVAILABLE. |
| `operations/backups` (create) | NOT TESTED — SAFETY | NOT TESTED — SAFETY | Owner-authorized backup in a non-production environment. |
| `operations/backups/{id}` | BLOCKED | BLOCKED | An existing backup artifact. |
| `operations/jobs/{id}/cancel` | BLOCKED | BLOCKED | A cancellable `planner.sweep`/outbox job; no manufactured jobs. |
| `operations/jobs/{id}/retry` | BLOCKED | BLOCKED | A genuinely failed retryable job; no manufactured failures. |
| `operations/restores` | BLOCKED | BLOCKED | Eligible backup artifact; physical restore remains excluded. |
| `operations/restores/{id}/approve` | BLOCKED | BLOCKED | A pending restore request and a second Super Admin. |
| `operations/storage/files/{id}/content` | BLOCKED | BLOCKED | A real stored private file from a Client fixture. |
| `privacy/retention/expire` | NOT TESTED — SAFETY | NOT TESTED — SAFETY | Physically purges audit evidence; excluded. |
| `security/admins/{id}/block-login` | NOT TESTED — SAFETY | NOT TESTED — SAFETY | A disposable operator on a consistent environment; never the 5 permanent accounts. |
| `support/tickets/{id}` | BLOCKED | Schema CHANGED; LOCAL CONTRACT VERIFIED; live BLOCKED | A ticket from an ordinary Client user (Admin cannot create tickets, G-2). |
| `support/tickets/{id}/archive`, `/assign`, `/replies`, `/state` | BLOCKED | Schema CHANGED; LOCAL CONTRACT VERIFIED; live BLOCKED | Same ticket fixture. |
| `support/tickets/{id}/evidence` | BLOCKED | BLOCKED; UI gated on `downloadEligible` | Ticket with AVAILABLE evidence; PD-04 upload 503 must be resolved first. |
| `workspaces/{id}/memberships/remove`, `/memberships/role`, `/owner-transfers` | BLOCKED | BLOCKED | An accepted non-owner member / consenting successor; Client acceptance cannot be bypassed. |

## Owner verification checklist (safe order)

1. Deploy Backend `6a4456d` and this Admin build to a non-production or owner-approved environment; confirm the served Admin bundle matches the build.
2. As a Super Admin, open **Support → Categories**: create one category in an active queue with a Persian name, edit it, archive it, restore it. Confirm a Client user sees it only while enabled and not archived.
3. As a Security Reviewer, open **Moderation → Reasons**: create a reason for ACCOUNT + MESSAGE, filter by MESSAGE and TASK, archive and restore it.
4. As Support, confirm Categories is read-only and Reasons is forbidden; as Billing, confirm both are forbidden.
5. Open an existing ticket and case: legacy items show "Legacy text only"; evidence that is pending or unavailable cannot be downloaded.
6. Open **Workspaces → Create Team or Company** and confirm only Team (or Company) policies are offered; Personal is not a type.
6a. Open **Privacy & Retention → Policies** as a Super Admin: the read-only Personal policy shows grace 7 days and backup maximum 30 days; as Support it is absent.
7. Review the configuration notices on **Product Configuration** and **Platform Settings → General**; do not publish changes.
