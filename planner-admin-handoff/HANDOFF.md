# Mehran Planner Platform Admin — Implementation handoff

This package turns the approved **design prototype** into a real `planner-admin` frontend.
Read this file fully before writing code.

## 1. What is in this package

| Path | What it is | How to use it |
|---|---|---|
| `spec/PLATFORM_ADMIN_FRONTEND_SPEC.md` | Functional specification (22 modules, routes, fields, actions, guards) | **Source of truth for behavior.** |
| `design-system/ocean-glass/` | Owner-approved Ocean Glass design system (tokens, CSS, 24 React components, patterns) | **Source of truth for visuals.** Do not change tokens or introduce new colors, radii or fonts. |
| `prototype/index.html` | Clickable design prototype of all 112 routes (open in a browser) | **Visual + interaction reference** for every page. |
| `prototype-src/*.js`, `admin.css` | Source of the prototype (vanilla JS template functions) | Read to see exact page composition, fields, columns, copy and states. Do **not** ship this code as-is. |
| `i18n/en.json`, `i18n/fa.json` | ~2,860 UI strings, English key → Persian | Seed for the real translation catalogs. Convert to typed keys. |
| `spec/COVERAGE.md` | Route checklist (112 routes + system pages), state matrix, components | Track implementation progress against it. |

Rebuild the prototype after editing its source: `python3 prototype-src/build.py`.

## 2. Priority of sources

1. Backend owner decisions / `PLATFORM_ADMIN_MASTER_SPEC.md` / **live OpenAPI** — define real behavior and endpoints.
2. `spec/PLATFORM_ADMIN_FRONTEND_SPEC.md` — pages, fields, actions, guards.
3. `prototype/` — layout, components, copy, states for each page.
4. `design-system/ocean-glass/` — every visual value.

If the prototype conflicts with the spec, the spec wins. If the spec conflicts with the live API, document the discrepancy; never invent endpoints.

## 3. Hard rules (from the spec — do not break)

- Separate app `planner-admin`. Do **not** modify the ordinary Planner client. Do **not** implement or change the backend.
- All API calls go through one typed client generated from the **actual** OpenAPI (`/api/v1/admin/*`). Cookies + CSRF; never store tokens in localStorage.
- Server enforcement is authoritative. UI permission checks are presentation only; always handle `403` after routing.
- Missing endpoint → show “Not connected yet” and keep the action disabled. Never fake success, metrics or money. Development fixtures, if any, live in a separate local-only adapter and are clearly labelled.
- Never auto-retry money, deletion, ownership or bulk mutations. Use idempotency keys and revision checks.
- No Guest role/scope, no impersonation, no global test mode, no A/B experiment builder, no secret-config editor, no public admin sign-up, no HTTP operator provisioning, no direct live-DB restore button.
- No subagents, no E2E tests, no git commit/push/deploy without explicit owner approval.

## 4. Visual system (how to port)

- Load `design-system/ocean-glass/tokens.css` and `components/bundle.css` globally. Fonts: Inter, Sora, JetBrains Mono, IBM Plex Sans Arabic (+ Vazirmatn fallback). Self-host if required.
- Port `components/bundle.js` (React 18, `React.createElement`) into typed module components with **identical markup and class names**: Button, SegmentedControl, Tabs, Chip, Field, Input, Select, Switch, Checkbox, Badge, Card, StatCard, DataTable, ProgressBar, Avatar, EmptyState, Skeleton, Alert, Toast, Drawer, Modal, Sidebar, PageHeader, Icon. Props are in `components/index.d.ts`.
- Port `prototype-src/admin.css` as the admin extension stylesheet. It only uses Ocean Glass tokens.
- Drawers/modals/toasts: render in a fixed full-screen portal (see `.ov` rules in `admin.css`).
- Theme: `<html data-theme="dark|light">`, dark default. Direction: `<html dir="rtl" lang="fa">` for Persian.

### Prototype helper → production component map

| Prototype function (`prototype-src`) | Production component (spec §1.3) |
|---|---|
| `frame()` header part | `AdminPageHeader` (breadcrumbs, title, purpose, module/phase tag, contract status, last updated, refresh, actions) |
| `dtable()` / `table()` / `pager()` | `DataTable` (server pagination, sort, selection, bulk bar, mobile stacked cards, empty state) |
| `filterBar()` | `FilterBar` (URL-synced filters, apply/reset) |
| `detailHeader()` | `DetailHeader` (ID + copy, state, audit link, actions) |
| `tl()` | `StatusTimeline` (public vs internal notes) |
| `flow()` | `ReasonDialog` + `SensitiveActionConfirm` + `AsyncActionState` (target, impact, diff, public reason, internal note, typed confirmation, preflight revision, idempotency key, server MFA challenge, second-approval notice, submitting → confirmed/queued/pending) |
| `diff()` | `DiffPreview` |
| `versionTimeline()` / `policyEditor()` | `VersionTimeline` + `PolicyEditor` (draft → validate → simulate → publish/approval, rollback as new version) |
| `canR()/canW()/deny()/mutBlocked()` | `PermissionGate` + `ForbiddenPage` |
| `kpi()/kpis()` | `MetricCard` (definition, period, “Unavailable” state — never zero) |
| `exportAction()` | `ExportAction` (capability check, scope preview, max rows, formula-injection protection) |
| `maintBanner()`, `/settings/maintenance`, `/_fallback` | `MaintenanceNotice` + static fallback |
| `lineChart/barChart/hbars`, retention heatmap | Chart components using `--c1..--c4`, `--cfill`; time axes stay LTR in RTL |
| `steps()` | `Stepper` |
| `kv()` | `KeyValueList` |
| `stateBody()` | `PageState` wrapper implementing the full state matrix (§1.4) |

## 5. App shell

Sidebar (Ocean Glass `Sidebar`, grouped as spec §1.1) · top bar (scoped search, environment label, API status, timezone, notifications, user menu) · maintenance banner · breadcrumbs · module tabs (third level) · page body.
Responsive per `Patterns.md`: ≥1280 full sidebar; 1024–1279 rail; 768–1023 drawer nav; <768 bottom tab bar + stacked table cards.

The **Design review bar** in the prototype (language/theme/role/state/contract switchers) is a review tool only. Do not ship it; in production, language/theme go to the user menu and state comes from real data.

## 6. Routing

Use real router paths exactly as in spec §1.5/§4 (the prototype uses an in-memory router only because of its hosting sandbox). Detail routes use opaque IDs. Company-owned Teams use a typed scope reference.

Full route list with status: `spec/COVERAGE.md`. Where each page lives in the prototype source:

| File | Modules |
|---|---|
| `p1.js` | 01 Auth/RBAC & account, 02 Dashboard, 03 Users, 04 Workspaces, 05 Memberships (+ shared builders) |
| `p2.js` | 06 Security, 07 Audit, 08 Privacy, 09 System Health, 10 Jobs, 11 Storage, 12 Backup & Restore |
| `p3.js` | 13 Email & Push, 14 Support, 15 Moderation |
| `p4.js` | 16 Plans, 17 Subscriptions, 18 Billing |
| `p5.js` | 19 Feature Flags, 20 Configuration, 21 Settings & Maintenance, 22 Analytics |
| `sys.js` | Coverage page, static fallback, help |
| `shell.js` | Modules/nav, shell, page frame, state matrix, router, global actions |
| `core.js` | Formatting, primitives, forms, tables, charts, overlays, `flow()`, permissions |
| `data.js` | Synthetic data (reference only — do not ship) |

## 7. State matrix (every page)

`loading` (skeleton shaped like content) · `empty` (explain “nothing exists” vs “filters match nothing”, clear filters) · `data` · `partial` (missing metrics = Unavailable) · `disabled/unavailable` (Not connected yet) · `401` (clear view, re-auth, return to page) · `403` (dedicated screen naming the capability) · `404` · `validation 422` (field errors, input kept) · `conflict 409/412` (compare + refresh/reapply) · `429` (retry-after, no double submit) · `500` (request ID, nothing changed) · `offline` (cached data, mutations paused) · `503/maintenance` (static fallback) · `read-only` (banner, mutations disabled) · `pending-approval` · `scheduled`.
Prototype: `stateBody()` in `shell.js` shows the exact copy for each.

## 8. Permissions (provisional presentation matrix)

Use the server capability response if it exists; otherwise this provisional matrix (prototype `PERM` in `core.js`) plus server `403`:

- `SUPER_ADMIN`: all modules; only role for `/admin-operators` and `/operations/storage/files` (plus dedicated private-file permission).
- `SUPPORT`: dashboard (r), users (w), workspaces/memberships (r), support (w), communications (r), account.
- `SECURITY_REVIEWER`: dashboard/users/workspaces/memberships (r), security/audit/privacy (w), health/jobs/storage/backups (r).
- `BILLING_MANAGER`: dashboard (r), plans/subscriptions/billing (w), analytics (r), users/workspaces (r). Show unavailable until backend grants P5 rights.
- `MODERATOR`: dashboard/users (r), moderation (w).

Unauthorized nav items: show lock or hide. Read-only role: actions disabled with the reason as tooltip text.

## 9. i18n, dates, money

- English + Persian. Convert `i18n/*.json` (English sentence keys) into typed keys, e.g. `users.directory.title`. No string concatenation for translated sentences (the prototype does some — fix that).
- Logical CSS properties only; mirror chevrons with `.flip`; IDs, emails, URLs, codes, numbers and money in `dir="ltr"` spans.
- Dates: API stays UTC; display in user timezone (default `Asia/Tehran`) with Jalali calendar for Persian (`Intl.DateTimeFormat('fa-IR-u-ca-persian')`) and Gregorian for English; show UTC in a tooltip.
- Money: `Intl.NumberFormat` with the document's own currency (EUR/USD/IRR seen in prototype). Never sum across currencies, never convert, never count complimentary grants as revenue.

## 10. Build order (spec §9) and exit criteria

1. **F0** — Ocean Glass port, shell, tokens, i18n/RTL, router, typed API client from OpenAPI, permission gate, state wrapper, auth + MFA (sign-in, enroll, challenge, recovery), account pages.
2. **F1** — Dashboard, Users (+bulk), Workspaces (+create, detail, members, invitations, transfer), Memberships.
3. **F2** — Security, Audit, Privacy.
4. **F3** — Health, Jobs, Storage (private-file path audited per view/download), Backups (restore = request/approval only).
5. **F4** — Communications, Support (public vs internal), Moderation (case-bound viewer).
6. **F5** — Plans, Subscriptions (pause clock choice), Billing (invoice version + adjustment; charging gate off).
7. **F6** — Feature flags, Configuration, Settings & Maintenance.
8. **F7** — Product Analytics (privacy thresholds, per-currency).

For each stage: inspect the live OpenAPI first, integrate only implemented endpoints, mark the rest “Not connected yet”, run typecheck/lint/build/unit+component tests, and update `docs/platform-admin-frontend-progress.md` (route/action status, API gaps, test results, checkpoint).

## 11. Definition of done per page

- [ ] Matches the prototype page layout, copy and components using Ocean Glass only
- [ ] All spec fields, filters, columns, actions and guards present
- [ ] Real API wired, or action disabled with “Not connected yet” + gap logged
- [ ] Full state matrix handled
- [ ] Permission presentation + server 403 handled
- [ ] EN/FA, LTR/RTL, dark/light verified
- [ ] Keyboard: focus trap/return in dialogs, Esc closes, sortable headers operable, skip link
- [ ] Responsive: rail, drawer nav, bottom tabs, stacked table cards
- [ ] Unit/component tests (no E2E)
