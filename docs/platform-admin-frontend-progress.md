# Platform Admin frontend — progress log

Independent `planner-admin` frontend for Mehran Planner. Backend and ordinary Planner client are **not** modified by this work.

## Current integration checkpoint — 2026-11-27

- Backend contract is pinned to `7f8582224af97d713ae6c09183917f38ce1db48d`: 212 Admin operations, 22 modules. Both published OpenAPI copies are checked before generation. The public sanitized maintenance read is generated separately.
- Existing 112 specification routes plus three system pages are preserved. Current contract-connected screens, intentional limits and every operation mapping are in [the integration matrix](platform-admin-api-integration-matrix.md) and regenerated COVERAGE.md.
- Authentication retains the independent cookie realm, actual enrollment/challenges, one-time QR/recovery-code presentation, explicit fresh sign-in, session revocation/expiry, realm-scoped cache/dialog/basket clearing and stale-response rejection. Unknown permission aliases deny; four exact published role catalogs replace the provisional policy.
- Existing F1 adapters remain; registration evidence and independent verification/login filters, audited verification resend, provisioned retention catalog and membership-based successor selection are connected. Missing evidence remains UNKNOWN.
- F2–F7 existing routes use shared typed contract workflows within the existing Ocean Glass frames, controls, tables and drawers. Policy/configuration preview/approval/publication uses actual IDs, revisions and fingerprints. Commerce remains customer-scoped with exact integer-string amounts and charging off. Analytics retains suppression, returned thresholds/freshness and real-data charts. Unsupported prototype workflows have explicit localized explanations.
- Communications includes the unified email log table/detail/retry workflow. SMTP acceptance is never inbox delivery; only server-returned retryActions are enabled. No email bodies, proof links or credentials are exposed.
- **Live verification: none.** localhost:3000 was unreachable; no authorized test credentials were supplied. Backend provisioning, real role/MFA/error/mutation verification and deployment checks remain external. No E2E, subagents, backend/Client edits, deployment, commit or push.
- Final evidence is maintained in [the resumable work record](platform-admin-integration-work-record.md) and [native acceptance results](platform-admin-local-acceptance.json). The historical checkpoints below describe the earlier 37-operation integration and are superseded by this checkpoint.
- Final local acceptance: all eight gates exit 0; 436/436 unit/component cases in 13 files, no skips; production Mock isolation passes across 83 JavaScript artifacts. 108/112 specification routes connect approved HTTP workflows; four retain explicit intentional limits. All 115 pages have local component coverage. Live-verified coverage remains zero.

## Historical checkpoint — 2026-11-24

- **Stage:** F0–F7 complete + final hardening (2026-11-24) — all 112 spec routes implemented, browser-reviewed in Mock; Live verification pending a running backend
- **Contract:** `openapi/admin.json` = `/api/v1/admin/*` subset of `planner-backend@b9746e1:docs/api/openapi.json` (committed snapshot, 37 operations). Uncommitted backend P2 work (security/audit/privacy, visible in the backend working tree) is **not** consumed.
- **Live verification:** none. Backend not running (`localhost:3000` unreachable, re-checked 2026-11-24; backend HEAD still `b9746e1`). Every Live integration is **contract-connected, not live-verified**.
- **Git:** repository has no commits; all files untracked. Nothing committed, pushed or deployed.

## Stack (approved)

Next.js 16.4.5 App Router (+ eslint-config-next 16.4.5) · React 19.3 · TypeScript strict · TanStack Query 5.108.4 · openapi-fetch 0.17.0 + openapi-typescript 7.13.0 · zod 4.6.7 · qrcode 1.5.4 · Vitest 5.1.1 + Testing Library + jsdom. Tailwind removed (Ocean Glass is plain CSS). All versions pinned exactly in `package.json`.

## How to run

```bash
npm install
npm run dev                                     # http://localhost:3001, Live mode → API at NEXT_PUBLIC_ADMIN_API_ORIGIN (default http://localhost:3000)
NEXT_PUBLIC_ADMIN_DATA_MODE=mock npm run dev    # Mock mode (development only; ignored in production builds). Local default: .env.development.local (gitignored) sets mock; delete it for Live
npm run quality                                 # openapi:check → typecheck → lint → test → build
npm run openapi:sync                            # re-extract contract from the backend's committed snapshot
node scripts/coverage.mjs                       # regenerate planner-admin-handoff/spec/COVERAGE.md
```

Environment: `NEXT_PUBLIC_ADMIN_API_ORIGIN` (backend origin; backend `CORS_ORIGINS` must contain the admin origin, e.g. `http://localhost:3001`), `NEXT_PUBLIC_ADMIN_DATA_MODE=live|mock`, `NEXT_PUBLIC_ADMIN_ENV_LABEL` (top-bar environment tag).

Mock sign-in accounts (Mock mode only): `super@mock.example`, `support@…`, `security@…`, `billing@…` (MFA enrolled) and `new@mock.example` (not enrolled → enrollment). Any password except `wrong`; TOTP: any 6 digits except `000000`. The Mock banner's **Next mock response** forces 401/403/404/422/409/429/500/503/offline on the next request. Mock mutations follow the real rules: role policy, revision conflicts, and the 5-minute recent-MFA window (after which mutations return 403 — sign in again).

## Architecture

| Area | Location |
|---|---|
| Ocean Glass port (24 components, identical markup/classes) | `src/components/og/index.tsx`; CSS verbatim in `src/styles/{tokens,ocean-glass,admin}.css` |
| Admin builders (prototype `core.js` ports) | `src/components/admin/{primitives,forms,table,page,flow,overlay}.tsx` |
| Shell, router, auth gate | `src/shell/{AdminApp,Shell,Providers,ClientRoot,MockBanner}.tsx`; single catch-all `app/[[...slug]]` with the client router in the root layout |
| Route registry (112 spec routes + 3 system) | `src/routes/{registry,modules,match}.ts`; pages in `src/views/*` mapped by `src/views/registry.ts` |
| Transport (Live/Mock) | `src/api/{transport,live,index}.ts`; mock in `src/api/mock/**` (dynamic import, eliminated from production bundles — verified: no mock accounts/data in `.next/static`) |
| Auth/session state | `src/core/auth.tsx` |
| i18n | `src/i18n/{en,fa}.json` (handoff catalog, English sentence keys) + `extra.ts` (strings added during implementation, with Persian); `src/core/prefs.tsx` (`t`, `tf` interpolation) |
| Formatting | `src/lib/format.ts` (Jalali/Gregorian via `Intl` + display timezone, per-currency money, no FX) |
| Permissions (presentation) | `src/lib/permissions.ts` — mirror of backend `admin-policy.ts` |

## Historical contract-gap register (superseded by the current integration matrix)

| ID | Area | Gap | Frontend behaviour |
|---|---|---|---|
| G-01 | RBAC | Backend has 4 roles; **`MODERATOR` does not exist** although the handoff/prototype use it. | 4 real roles only. Moderation (P4) is presented to SUPER_ADMIN only. |
| G-02 | RBAC | No capabilities endpoint; `GET /admin/session` returns only `{id, role, expiresAt}`. | Permission presentation mirrors `admin-policy.ts` (`src/lib/permissions.ts`); unknown future permissions → SUPER_ADMIN only; server 403 always handled. |
| G-03 | Account | Session API has no operator name/email. | Profile shows “Not provided by the API”. |
| G-04 | Account | No admin profile update API. | Display name disabled (“Not connected yet”); language/calendar/timezone saved locally as display preferences. |
| G-05 | Auth | Better Auth responses are `type: object` (untyped) in OpenAPI; enrollment expiry/interruption semantics undocumented. | Parsed defensively with zod (`live.ts`); unexpected shapes → error, never assumed success. Prototype's “expires in 10 minutes” / challenge countdown not shown (no server value). |
| G-06 | Account | `list-sessions` does not mark the current session. | Warning shown; revoking self → next request 401 → expired view. |
| G-07 | Auth | No MFA recovery request API (P2 workflow). | `/auth/recovery` informational; submit disabled in Live. |
| G-08 | Account | No MFA metadata (enrolled at, last verified, backup codes left) or backup-code regeneration API. | Shown as “Unavailable”; regenerate disabled. |
| G-09 | Operators | No operator directory API; provisioning is CLI-only. | `/admin-operators`: CLI notice + “Not connected yet” in Live. |
| G-10 | Security | Stale recent-MFA (>5 min) and missing permission both return a bare `403` (no code); no documented step-up re-verification for an existing session. | No client-side PIN. Flow explains both causes and links to sign-in (fresh MFA). |
| G-11 | Notifications | No admin notifications API. | Bell has no count in Live; drawer says “Not connected yet”. |
| G-12 | Health | No admin health/status endpoint for the top-bar indicator. | Indicator reflects session reachability (“API reachable/unreachable”), not service health. |
| G-14 | Users | List has no total count, no verification/suspension-type filters, sort only by createdAt; no last-session/usage metadata. | Filters limited to search/status/registered; cursor pager without total; missing metadata shown as “Unavailable”. |
| G-15 | Workspaces | `POST /workspaces` requires an operator-supplied `retentionPolicyVersion`; no catalog endpoint. | Explicit validated input field. Client-generated stable `id` makes create idempotent. |
| G-16 | Workspaces | Owner handover needs `successorAccessId`, which no admin endpoint exposes; no transfer status/cancel endpoint. | Manual access-ID input; status shown only from the initiate response; cancel disabled. Successor still accepts in the Planner client (ADR 0029). |
| G-17 | Identity | Workspace/membership/invitation rows carry only IDs (no owner/member/invitee display data, no delivery status). | Bounded cached per-ID lookups (`GET /users/{id}`, `GET /workspaces/{id}`); invitee shown only when `recipientUserId` is present; delivery “Not reported”. |
| G-18 | Memberships | No cross-Workspace membership/invitation list. | `/memberships` scoped by a chosen user or Workspace; `/memberships/invitations` scoped by Workspace; totals from `GET /dashboard`. |
| G-19 | Dashboard | No Company-owned Team split, invitation delivery rate or per-type growth series. | Those metrics show “Unavailable” with the reason; combined growth series charted. |
| G-20 | Identity | No user/workspace audit timeline, storage usage or subscription data in P1. | Cards show “Unavailable”; audit tab uses the P2 Audit module (not connected in Live). |
| G-13 | P2–P7 | No approved contracts for modules 06–22 (P2 exists only as uncommitted backend source). | Pages render the approved layout with “Not connected yet”; all mutations disabled in Live. Mock mode exercises the full UI. |

## Design deviations (spec over prototype)

- Prototype **Design review bar** not shipped; language/theme moved to the user menu. Mock mode has a separate, clearly labelled dev banner (never in production).
- Flow dialog: no OTP digit inputs for “recent MFA” (spec §3.1 forbids a fake client-side PIN); a notice explains server enforcement instead.
- Static fallback `/_fallback` omits the prototype's synthetic mode/ETA/progress values (no source without the API).
- Prototype “preview state” chips on auth pages (review tool) not shipped; real server outcomes drive those states.
- Handoff catalog was missing some prototype strings; they are in `src/i18n/extra.ts` with Persian.

## Stage log

### F0 — Foundation, shell, auth (complete)

Delivered: pinned deps; OpenAPI sync/check from the backend's committed snapshot; typed client; Live + Mock transports; error normalization; Ocean Glass port; admin builders; state matrix; permission presentation + 403/404; overlays with focus trap/Esc/focus return; toast channel; ReasonDialog/SensitiveActionConfirm/AsyncActionState with stable idempotency keys and no auto-retry; i18n EN/FA with RTL and Jalali; dark/light without flash; responsive shell (rail/drawer/bottom tabs/stacked rows from `admin.css`); sign-in, MFA enrollment (QR from `totpURI`, backup codes in memory only), MFA challenge (TOTP/backup), recovery; account profile/sessions/security; operators; coverage/fallback/help pages.

Gate results (F0): `openapi:check` pass (37 ops) · `tsc --noEmit` pass · `eslint` pass (0 errors) · `vitest run` 41/41 pass (5 files) · `next build` pass (Next printed a security advisory for 16.4.3; not upgraded because the version is pinned by owner decision).

### F1 — Dashboard, Users, Workspaces, Memberships (complete)

Delivered on the approved P1 contract: dashboard (range presets + custom range in display timezone, snapshot vs window labels, Unavailable metrics, CSV export with capability gate and client-side formula-injection hardening); user directory (URL-synced filters, cursor paging, server sort, selection → bulk basket), user detail (suspend with temporary/indefinite expiry converted to UTC, reactivate, revoke sessions, recovery email, exceptional email verification, name edit with revision check, memberships tab, related records gated by role); bulk wizard (targets → reason → server preview bound to target set with expiry countdown → execute → per-target results, retry only failed targets through a new preview); workspace directory, create (eligible owner search, idempotent client ID), detail (edit metadata, suspend/reactivate), ownership handover initiation (successor acceptance stays in the Planner client), members (role change, remove, invite → backend invitation command), invitations (resend/cancel); memberships scoped views.

Bugs found by tests and fixed: flow dialog compared `window.location` with the router path; radio groups were wrapped in `<label>` (wrong accessible names); mock returned live object references (now cloned at the boundary).

Gate results (F1): `openapi:check` pass (37 ops) · `tsc` pass · `eslint` 0 problems · `vitest` 52/52 pass (6 files) · `next build` compiles and generates pages; Next 16.4.3’s security-advisory check fails alternate runs (exit 1) and passes on retry (exit 0) — upgrade recommended, not applied (version pinned by owner).

### F2 — Security, Audit, Privacy (complete, UI ready · backend pending)

No approved contract (backend P2 is uncommitted; its working-tree OpenAPI is deliberately not consumed). Live: approved layout header + “Not connected yet”, mutations disabled with the reason. Mock: overview KPIs/charts, user session controls, approvals (self-approval and stale-target blocks, MFA notice, approve/reject transitions), admin MFA recovery (stages, evidence, second approval), alert rules (non-weakenable minimum validation), audit search (URL filters), immutable event detail (internal fields gated by `admin.audit.sensitive`, expired-tombstone state), audit retention and privacy retention PolicyEditor (validate → simulate → publish to approval, rollback as new version), privacy overview/queue/detail (valid stage transitions only), exports (signed audited download), deletions (recovery window, typed confirmation for purge).

Shared toolkit added: `src/views/prov.tsx` (ProvPage, PBtn, useProvFlow, useProvAction, useFilteredRows, PolicyEditor); mock mutation handlers apply state transitions.

Gate results (F2): typecheck pass · eslint 0 problems · vitest 61/61 (7 files) · next build compiles (advisory gate retry).

### F3 — Health, Jobs, Storage, Backups (complete, UI ready · backend pending)

Live: “Not connected yet”. Mock: service tiles (Push shown “Not configured”, never ready), error/latency/throughput charts with gap shading, allowlisted repair, incident register/declare/detail (resolve disabled without passing health evidence; public vs internal updates), operational alert policies (critical alerts cannot be silenced; dedupe stats), job queue (only allowlisted types expose retry/cancel; risk class + idempotency shown; arguments never editable), job detail (sanitized error), schedules (approved fields only, next 5 executions), job/storage/backup PolicyEditors, storage overview/quotas precedence/cleanup (scan → protected candidates → approval), SUPER_ADMIN-only private-file access (exact target + reason, wildcards rejected, each view/download a separate audited request), backup inventory/detail (checksum, test restore to isolated staging, audited manifest), restore = request + second approval only (no live restore button).

Gate results (F3): typecheck pass · eslint 0 problems · vitest 66/66 (8 files).

### F4 — Communications, Support, Moderation (complete, UI ready · backend pending)

Mock: channel readiness (Push “Not configured”, never selectable), compose (system/direct/segment/global; server recipient counts; frozen snapshot; segment/global → second approval; scheduled send), templates (variable allowlist validation blocks publish, EN/FA locale preview with fake values, version timeline), deliveries (queued ≠ delivered, masked recipients, retry only retryable failures, metadata export), notification policy (mandatory security notices, defaults never overwrite explicit choices), campaign detail (cancel unsent only); support queue (manual assignment, bulk assign, SLA tags), ticket workspace (public vs internal notes visually separated, email reply disabled — integration not connected, audited attachment download), queues/SLA PolicyEditor with deadline simulation, aggregate reports + export; moderation queue (claim), case-bound reported-item viewer opened explicitly and audited, decision with public explanation, appeals (original reviewer ineligible), moderation policy.

Gate results (F4): typecheck pass · eslint 0 problems · vitest 72/72 (9 files).

### F5 — Plans, Subscriptions, Billing (complete, UI ready · backend pending)

Every page carries the “Commercial monetization is off” gate. Mock: plan catalog/builder (any plan name; under-development features cannot be sold; publishing never activates charging), plan detail tabs, version publish with explicit rollout choice (existing+new vs new-only, effective date not in the past) and rollback as a new version, per-currency price options, add-ons (overlap suppresses renewal charge, grant kept), feature descriptors (keys read-only), audiences + eligibility preview; subscriptions directory, manual grant (gift vs paid-external, automatic renewal not selectable), detail (Pause requires an explicit freeze/continue expiry-clock choice with forecast end date), change-plan wizard with ledger preview and customer-consent checkbox, custom entitlements (admin cap precedence), history with customer-visible preview, renewal policy (automatic charging locked); billing overview per currency (never merged), invoices (issued/paid → correction = new version + linked adjustment + approval; Live shows “Correction not available”), payments (distinct confirmation with MFA), manual refunds (no gateway refund), credits (not a wallet; same-currency only), promotions with discount math, renewal price notices (≥30 days), financial reports per currency (recognized revenue “Unavailable”), settings (online charging locked off).

Gate results (F5): typecheck pass · eslint 0 problems · vitest 79/79 (10 files).

### F6 — Feature Flags, Configuration, Settings & Maintenance (complete, UI ready · backend pending)

Mock: flag directory (single environment, no global test mode), kill switch with recent-MFA notice, flag detail (rules by precedence, conflict warning, deterministic percentage bucket, scheduled/immediate publish, rollback as new version, guardrails: flags never grant RBAC or entitlements, no A/B engine), read-only evaluator, rollout board; configuration catalog (typed allowlisted keys only), key editor (effective resolution, allowed-range validation, “lowering limits never deletes data”, approval for high-safety tier), change queue; settings categories, general defaults PolicyEditor, maintenance control center (mode/scope/schedule, multilingual message, progress, client preview, reopen blocked until health gate passes, never automatic at ETA), maintenance history, settings versions. A global MaintenanceNotice banner reflects the maintenance status and read-only/full maintenance disables admin mutation buttons (server remains authoritative); in Live the status source is not connected, so the banner never shows invented state.

### F7 — Product Analytics (complete, UI ready · backend pending)

Mock: overview (DAU/WAU/MAU from meaningful events; session length “Unavailable — not collected”), activity with period comparison, retention heatmap with small-cohort (< 20) redaction, funnels from approved event types only, observational feature adoption (deterministic flag buckets, not experiments), event/KPI catalog with category policy via approval, per-currency revenue analysis (no FX; gifts never revenue), scheduled report library (aggregates only, audited). Every page shows data freshness and the redaction notice.

### Final hardening

- Synthetic sample records that had been embedded in detail views (names, IDs, file names, reported content) were moved into mock fixtures, so page code contains no synthetic data. Production bundle scan: no mock accounts, fixtures or sample records; the only matches are strings inside the handoff i18n catalog (approved copy).
- `tests/all-pages.smoke.test.tsx` renders every route in Mock mode and every no-contract route in Live mode.

Final gate results: `openapi:check` pass (37 ops, backend `b9746e1`) · `tsc --noEmit` pass · `eslint --max-warnings 0` pass · `vitest run` **285/285** pass (12 files) · `next build` compiles and generates pages (exit 0; Next 16.4.3 prints a security advisory and fails alternate runs before retry — upgrade recommended, not applied).

### Final completion and hardening (2026-11-24)

- **Local review:** `.env.development.local` (gitignored, read only by `next dev`) sets Mock mode; dev server on http://localhost:3001. Live mode and production are unaffected (mock is compile-time excluded when `NODE_ENV=production`).
- **Next.js security:** 16.4.3 was affected by 7 GitHub advisories (all Medium, range `<= 16.4.4`, first patched **16.4.5**): GHSA-mfr8-8qww-v76h, GHSA-vc7v-qv4w-wrv8, GHSA-7qx7-33qx-rqx2, GHSA-f3mh-rxg3-f5g2, GHSA-pc58-hwjq-p385, GHSA-rhh4-g77r-r9qj, GHSA-vvgp-ww4w-46vf (the last applies directly: Cache Components is enabled). Upgraded `next` + `eslint-config-next` to exactly 16.4.5 (5 packages changed; `npm audit`: 0 vulnerabilities).
- **Intermittent build failure — root cause:** not flakiness. Next 16.4.x's agent upgrade gate (`experimental.agentUpgrade` default `security`, `next/dist/lib/upgrade/nudge.js`) throws `SecurityFatalError` (exit 1) when `next build` runs under a coding agent on a version with a known advisory, writing a single-use retry receipt valid 5 min — so runs alternated fail/pass. Resolved by removing the advisory (upgrade), not by bypassing the gate. Verified: 3 consecutive builds exit 0, no advisory output.
- **Defects fixed (confirmed in browser):** page-level horizontal overflow on table pages (`/users`, `/workspaces`, `/support`) caused by the visually-hidden `.sr` “Actions” label escaping the table scroller (now anchored `top/left:0`); long Unavailable-reason tags clipped/overflowing KPI cards (dashboard, `/analytics` on phones) and `Kv` values (`/billing`); full IDs overflowing `Kv` cards (`/workspaces/new`) — all in `admin.css`, Ocean Glass CSS untouched. `/_fallback` headline is now a real `<h1>` (same class). Mock-only: “Next mock response” was consumed by aborted StrictMode double-mount reads and by shell background reads, so forced states never appeared — Mock reads now honour the abort signal and shell reads are exempt (regression test added).
- **Localization:** 120 untranslated UI strings (page purposes, column headers, steps, KPI labels, dialog titles) added to `src/i18n/extra.ts` with Persian using catalog terminology; the i18n test now also checks object-prop labels (`l`, `purpose`, `title`, `label`, `confirm`, `lead`, `ph`). **Needs native-speaker review:** every entry under “Added in final hardening” in `extra.ts`. Remaining Latin text in FA is intentional (brand, acronyms, currency codes, technical IDs, Mock sample data).
- **Security review (no defects):** HttpOnly cookie + `credentials: 'include'`, no token reads/storage; 401 → expired view + query-cache/idempotency-key wipe; identity change wipes cache; sign-out wipes in `finally`; reads retry once only on network/5xx, mutations never; all 10 contract operations accepting `Idempotency-Key` send it; Live provisional reads/mutations reject (`notConnected`) — no fake success; only display prefs in localStorage; mock auth (sessionStorage) and fixtures absent from production bundles. `list-sessions` tokens are held in memory only as the `revoke-session` argument and never rendered.
- **Known, not changed (owner decision):** Mock sample values embedded in some provisional views (e.g. restore checklist, rollout notes, `€12.00 / month`) render in English in FA; wrapped multi-line reason tags keep the pill radius.

Final gate results: `openapi:check` pass (37 ops, backend `b9746e1`) · `tsc --noEmit` pass · `eslint --max-warnings 0` pass · `vitest run` **286/286** pass (12 files) · `next build` pass ×3 consecutive (exit 0) · production bundle scan: no mock accounts/transport/fixtures (only approved catalog copy and server source maps).

## Continuation instructions

1. Read this file, then `planner-admin-handoff/HANDOFF.md` §10 for stage scope.
2. Run `npm run quality` to confirm the baseline is green.
3. All stages are complete. Remaining work is backend-driven: when the backend commits new admin contracts (P2 first), run `npm run openapi:sync`, implement the new operations in `src/api/live.ts` + `src/api/transport.ts` (the contract test fails until every approved operation is wired), switch the page from `useProvisional`/`provisional.mutate` to the typed transport, set the route `av` in `src/routes/registry.ts`, and verify against a running backend before marking Live-verified. Page-by-page pattern: For each page: port the prototype page from `planner-admin-handoff/prototype-src/p*.js` (see HANDOFF §6 table) into `src/views/<module>.tsx`, register it in `src/views/registry.ts`, put any synthetic data in `src/api/mock/fixtures/<module>.ts` (registered in `fixtures/all.ts`), use `useProvisional(key)` for uncontracted reads and `transport.provisional.mutate(op, target)` for uncontracted mutations, wrap the body in `ContractGate` when no approved contract exists.
4. After each stage: run the gates, update `docs/coverage-status.json` and regenerate COVERAGE.md with `node scripts/coverage.mjs`, append a stage entry above.
