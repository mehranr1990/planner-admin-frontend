# Mehran Planner — Platform Admin Frontend Functional Specification

**Version:** 1.0 — 2026-11-23  
**Status:** Owner-approved backend product decisions reflected; **visual design awaiting separate owner approval**  
**Scope:** Separate `planner-admin` frontend for **all 22 Platform Admin modules (P0–P7)**  
**Companion source:** `PLATFORM_ADMIN_MASTER_SPEC.md` at the backend repository root. This frontend specification is **not** a replacement for that file, backend ADRs, or live OpenAPI contracts.

> **Primary objective:** implement a complete, consistent, production-quality ADMIN USER EXPERIENCE without selecting visual branding/layout aesthetics on the owner's behalf. Define **what each route contains and how it behaves**. Do not imply a backend operation exists until live OpenAPI and actual behavior verify it.

## 0. Instruction priority, scope and execution

1. **Owner decisions in `PLATFORM_ADMIN_MASTER_SPEC.md`** define product behavior; real API/OpenAPI, current ADRs and actual domain semantics define the technical integration. Where they disagree, document the exact discrepancy and preserve security; do not invent endpoint names, payloads or responses.
2. The frontend is an **independent application** from ordinary Planner client/landing. Backend remains in `planner-backend`. All Platform Admin API calls use its existing **`/api/v1/admin/*`** namespace (where backend contracts actually specify it). Never duplicate admin logic/client-side permission enforcement as a replacement for the server.
3. **Backend and frontend can advance separately.** Current handoff: P0 complete locally; P1 was partial at last supplied report; P2–P7 planned. The builder must **inspect the live backend contract before each integration**, rather than trust the snapshot in this file as implementation proof.
4. Do not ask for a separate frontend design or invent final colors, logos, imagery, typography, spacing or motion. Use a neutral, clean, accessible functional shell and centralized design tokens/slots. Once the owner approves visual design, the system should be restylable without rewriting route logic, forms, permissions or data fetching.
5. Frontend-only work is not permission to alter backend business logic. If an endpoint is missing, show an honest unavailable/read-only state, document the required backend contract and optionally create **clearly labeled development fixtures** in a separate local-only adapter. NEVER fake successful production mutations, fabricated analytics or financial figures.
6. **No subagents/delegation. No E2E tests. No Git commit/push/deploy without explicit approval.** Use the repo's actual tooling and conventions; do not force a new framework if a frontend repo already exists. This spec does not authorize unattended/background execution.
7. Build in module/phase increments and keep progress evidence. If the user only asks for the specification, do not treat this document as an instruction to start coding without a separate implementation order.

## 1. Product and information architecture

### 1.1 Primary navigation — 22 modules

| Nav group | Module | Canonical UI route | Scope |
|---|---|---|---|
| Home | 02 Dashboard | `/dashboard` | Platform aggregates and export |
| Identity | 03 Users | `/users` | Ordinary user metadata and control |
| Identity | 04 Workspaces | `/workspaces` | Personal/Team/Company and logical child scopes |
| Identity | 05 Memberships | `/memberships` | Members, roles and invitations |
| Security | 06 Security | `/security` | Alerts, sessions, admin recovery/approvals |
| Security | 07 Audit | `/audit` | Event query and CSV export |
| Security | 08 Privacy & Retention | `/privacy` | Export, deletion, retention and requests |
| Operations | 09 System Health | `/operations/health` | Dependencies, metrics, incidents |
| Operations | 10 Jobs | `/operations/jobs` | Queue and allowlisted controls |
| Operations | 11 Storage | `/operations/storage` | Usage, quotas, cleanup, specific file access |
| Operations | 12 Backup & Restore | `/operations/backups` | Backup inventory and controlled restore |
| Communication | 13 Email & Push | `/communications` | Templates, campaigns, delivery, preferences |
| Communication | 14 Support | `/support` | Ticket management |
| Communication | 15 Moderation | `/moderation` | Reports, cases and appeals |
| Commerce | 16 Plans | `/plans` | Dynamic plans, versions, features, add-ons |
| Commerce | 17 Subscriptions | `/subscriptions` | Terms, grants, pauses, changes, overrides |
| Commerce | 18 Billing | `/billing` | Invoices, payments, credits, refunds, discounts |
| Configuration | 19 Feature Flags | `/feature-flags` | Targeting, rollout, kill switch |
| Configuration | 20 Product Configuration | `/configuration` | Allowlisted typed config |
| Configuration | 21 Platform Settings | `/settings` | Global settings + maintenance |
| Insights | 22 Product Analytics | `/analytics` | Product funnels, cohorts and financial analysis |
| Account (not module) | 01 Admin Auth & RBAC | `/auth/*`, `/account/*`, `/admin-operators` | Sign-in, MFA, personal sessions, operator status/roles where APIs permit |

**Do not create a Guest module, Guest role, Guest Seat, Global Test Mode, generic user-impersonation surface, hidden content search or independent A/B experiment builder.** The internal management UI of a Company/Team is not Platform Admin.

### 1.2 Application shell (structure only; visuals left to designer)

- Authenticated app shell: product identity placeholder, primary navigation grouped as above, breadcrumbs, global scoped search (only eligible entity metadata), active/admin operator identity and role, current environment label, notifications count if backed by API, user menu (session, MFA, sign-out), small API/incident status indicator, and maintenance banner when relevant.
- Navigation permissions: hide or disable unauthorized module links, but **still handle server `403` after routing**; never infer privileged access from UI roles alone. Preserve a direct-link `403` page and unknown-route `404` page.
- Global feedback: unobtrusive loading indicator, toast/status channel, contextual validation, non-blocking banners for stale data, visible confirmation for destructive/high-impact actions, accessible dialogs/drawers, offline/network-error state, version/update prompt and support link if available.
- Responsive behavior: desktop full data density; tablet collapsed nav and horizontally scrollable/stackable tables; mobile readable view-detail and essential actions. Do not invent mobile-only server permissions.
- Localization: English and Persian at minimum where product strings exist; RTL-safe layout, logical CSS properties, proper Jalali/Gregorian *display*, explicit user timezone; API dates/timestamps remain canonical. Currency and numeric formatting use the actual document currency and user preferences, not automatic FX conversion.
- All pages: title, purpose description, breadcrumbs, permissions notice, skeleton/empty/error states, last updated timestamp (when meaningful), refresh, feedback for partial/missing metrics, safe pagination and keyboard operation.

### 1.3 Shared UI building blocks (functional contracts)

| Component | Required behavior |
|---|---|
| `AdminPageHeader` | Title, scope, short help, primary action, context/actions, optional status |
| `DataTable` | Server pagination, sort/filter mapping, row actions subject to permission, sticky header if needed, empty/loading/errors, mobile alternative |
| `FilterBar` | Query/filters/date range; apply/reset; URL query sync; validate and preserve history |
| `DetailHeader` | Entity ID, safe metadata, state, audit link and actions; copy ID |
| `StatusTimeline` | Event history, actor/time/status, public vs internal note visibility |
| `ReasonDialog` | Public reason vs internal note, explicit impact, target confirmation, form errors |
| `SensitiveActionConfirm` | Fresh MFA/reauth challenge when required, second-approval state if applicable, never store secret responses in logs |
| `DiffPreview` | Old/new fields and scope impact with warning about irreversible effects |
| `VersionTimeline` | Draft/published/superseded versions, immutable history and safe rollback as new version |
| `PermissionGate` | Client presentation only; server enforcement definitive; include `403` fallback |
| `AsyncActionState` | Pending/success/failure/partial/timeout; idempotency and avoid double submits |
| `EvidenceAttachment` | Owner-supplied evidence only, type/size restrictions, no inline unsafe rendering |
| `MetricCard` | Label, definition, value, period, source/coverage, explicit unavailable state |
| `ExportAction` | Capability check, scoped dataset preview, bounded export, safe file handling |
| `MaintenanceNotice` | Localized status, advisory ETA/countdown, last update, never promise auto-reopen |

### 1.4 Query/API adapter and state requirements

- Single typed API client built from **actual** generated OpenAPI contract; credentials include with correct CSRF/Origin handling per backend. Never put auth tokens in localStorage. Admin cookie scope, redirects, CORS and MFA must match P0.
- Maintain a server-contract availability matrix per module/operation: `implemented`, `contract-only`, `not-available`, `blocked`. Unavailable actions must not be clickable as if working. Unavailable UI can instead show an informative non-mutating placeholder/requirements link.
- Distinguish `401` session expired, `403` permission denied, `409/412` revision conflict, `422/400` validation error, `429` rate-limited, `503` maintenance/health unavailable, and network failures. **Never auto-retry money-changing, deletion, ownership or bulk mutations without idempotency guarantees**.
- Prefer API pagination/filtering over fetching the entire population. URL-bound filters; requests canceled on route changes; avoid stale cross-account data; cache must be invalidated after mutations and permission/state changes. Polling/refresh uses a bounded strategy.
- Times: user display timezone and explicit UTC reference; countdown derives from server-supplied estimated end and clock reconciliation. Data export and saved links must preserve filter scopes.
- Must have full state matrix: `loading`, `empty`, `data`, `partial`, `disabled/unavailable`, `403`, `401`, `validation`, `conflict`, `rate-limit`, `server-error`, `offline`, `pending-approval`, `scheduled`, `maintenance`, `read-only` where applicable.
- Financial UI never labels a gift, manual unverified submission or demonstration payment as actual captured revenue.

### 1.5 Route patterns / shared subroutes

Routes below are **frontend navigation contracts only** (not asserted API endpoints). Prefer nested detail routes, meaningful breadcrumbs, and direct deep linking:

- Auth: `/auth/sign-in`, `/auth/mfa/enroll`, `/auth/mfa/challenge`, `/auth/recovery`, `/account/profile`, `/account/sessions`, `/account/security`, `/admin-operators` (last only when backed and authorized).
- Standard entity routes: `/users/[userId]`, `/workspaces/[workspaceRef]`, `/support/[ticketId]`, `/moderation/[caseId]`, `/plans/[planId]`, `/subscriptions/[subscriptionId]`, `/billing/invoices/[invoiceId]` etc.
- Prefer stable *opaque* identifiers; logical Company-owned Teams need a typed scope reference, not a fabricated physical Space ID.

## 2. Functional specification by module

### 01. Admin Authentication & RBAC (P0)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/auth/sign-in` | Admin sign-in | Email, password, submit, login rate-limit feedback, safe generic errors, MFA redirect; no public registration | Submit only to actual Admin auth flow; no ordinary Planner account cookies or session mixing | invalid credentials; pending MFA; blocked/inactive; origin error; repeated login |
| `/auth/mfa/enroll` | Mandatory MFA enrollment | TOTP QR/URI, masked setup secret as contract allows, one-time backup codes, confirmation code, safe recovery-copy guidance | Enforce actual P0 enrollment flow; after enrollment prompt fresh sign-in, never treat password-only session as fully authorized | expired enrollment; wrong code; interrupted enrollment; no backup-code leakage |
| `/auth/mfa/challenge` | MFA challenge | TOTP input, one-time backup code alternative, challenge expiration, submit/resend only where real contract permits | On success refresh verified session and route to originally allowed destination | consumed/replayed backup; rate limit; enrollment race; bad origin |
| `/account/profile` | Admin operator profile | Admin ID, name/email, explicit role, status, session expiry, permitted profile controls | No unauthorized self-promotion; never expose password hashes or stored MFA material | role changed; account inactive; permission revocation mid-page |
| `/account/sessions` | Admin sessions | List of this operator’s active sessions, created/expires/metadata supported by API, revoke current/other, sign-out all where permitted | Confirm revoke; updated list; immediate redirect if current session revoked | concurrent revoke; expired session; 403 |
| `/account/security` | Admin account security | MFA state, session security guidance, backup-code/recovery routes only if approved P2 API exists | No MFA-disable shortcut; lost-MFA recovery must route to approved P2 workflow and not invent endpoint | not implemented recovery; lockout; backup codes |
| `/admin-operators` | Admin operator directory (future secured interface) | Role/status list, provisioning/recovery request status, actor audits only if explicit backend capability exists | Operator provisioning is CLI in P0; do NOT show a working HTTP-create button without later approved secure API | unavailable, denied, manual operator process |

**Auth acceptance:** password-only session must never render privileged routes. After MFA enrollment, force the provider-required fresh sign-in and challenge. Distinct Admin and Planner sessions must never be mixed. User cannot bypass MFA via deep links or cached UI.

### 02. Dashboard (P1)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/dashboard` | Platform overview | KPI cards total/active/inactive/suspended users; Personal/Team/Company counts; membership and invitation counts; user registrations & workspace growth charts; security/operational warning summaries; last-updated and metric definitions | Date preset today/7/30/90/custom; permission-based metric visibility; refresh; CSV download with separate capability; drill down to permitted filtered lists | missing source is Unavailable not zero; independent vs Company-owned Team distinction; snapshot vs time-window labels; CSV formula protection |

### 03. Users (P1)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/users` | User directory | Search by supported identity fields, account/verification/suspension filters, registration range, sortable columns ID/name/email/status/created date, count, cursor pagination, selection | Open profile; bulk preview for max allowed users; suspend/reactivate only with permissions; persist URL query | safe search, stale pages, partial bulk success, no PII oversharing |
| `/users/[userId]` | User details | Safe identity metadata, verification state, last known session metadata if authorized, suspension banner/reason/expiry, authorized aggregate usage, Workspace membership tab, audit/activity tab | Edit allowlisted profile (e.g., name); suspend w/ temporary or indefinite + public/internal reason; reactivate; revoke sessions; initiate normal recovery email; exceptional verify email requires reauth; see permitted memberships | never expose passwords, factor secrets, recovery links, private tasks/chats; suspension does not freeze owned Workspace |
| `/users/bulk` | Bulk account operations | Target basket with counts; action selector suspend/reactivate; reasons, expiry; preview table of eligible/denied/stale targets; expiry/confirmation of preview | Preview API; confirm exact bound target set; execute idempotently; show per-target status and retry safe failures only | batch limit, stale preview, partial result, double submit, per-row failure audit |

### 04. Workspaces (P1)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/workspaces` | Workspace directory | Type filter Personal/Team/Company, include Company-owned logical Teams where source supports; status/owner filters, creation date, counts, search, paginated rows | Create Team/Company with valid existing owner (if API available); navigate details; scope-specific suspend when authorized | typed logical Team vs physical Space references, ownerless records impossible |
| `/workspaces/new` | Create Team or Company | Type selector excluding Personal, existing owner selector, allowlisted name/display metadata, review ownership and visibility, reason/confirmation | Validate owner eligibility; create idempotently through actual domain owner contract; audit/notification | no auto Personal creation; no fabricated ordinary-user creator session; unavailable API state |
| `/workspaces/[workspaceRef]` | Workspace details | Typed breadcrumb, owner, type, status, public metadata, creation, member/invitation counts, safe aggregate resource usage, tabs members/invitations/administration/history | Edit public name/metadata; suspend/reactivate with expiry and reason; initiate ownership transfer; jump to membership tab | read-only on suspension, not deleted, no private content and no false conversion from Company-child Team to Space |
| `/workspaces/[workspaceRef]/transfer` | Ownership handover | Current owner, eligible successor selector, transfer summary, risks/validation, current state timeline, acceptance pending status | Admin initiates; **successor explicitly accepts and reauthenticates** via ordinary domain flow per ADR 0029; admin monitors status; cancel only if supported | no direct privileged transfer; old owner retained until atomic completion; concurrency/conflicts |
| `/workspaces/[workspaceRef]/members` | Workspace members | Active member table, role, membership state, joined date, safe references, owner marker, count, available domain capacity | Open member profile; initiate add/invite; change role; remove non-owner with dependency warning; owner removal redirects transfer flow | last owner protection, shared root/child binding, membership dependencies, no Guest |
| `/workspaces/[workspaceRef]/invitations` | Workspace invitations | Pending/canceled/expired invitations; invitee safe identity, issuer, generation/status, expiry, delivery status (if available) | Issue invitation, cancel pending, resend eligible invitation using true generation semantics | no bypass of recipient acceptance; no raw codes/proofs; resend replay safety |

### 05. Memberships (P1)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/memberships` | Membership cross-workspace directory | Filter by user/Workspace/type/role/status; explicit owner vs member status; active membership and pending invitations separately; cursor list | Navigate to member or Workspace; add/remove/role-changing action only if supported and permissioned | Company root vs child scope binding; no Guest; one Owner invariant |
| `/memberships/invitations` | Cross-workspace invitations | Filter invitations by pending/canceled/expired, target, Workspace, date, delivery metadata | Cancel/resend where authorized; link to Workspace invitation page | expiration derived correctly, no invitation secrets in response |

**Member role form:** always show current role, intended new role, resulting scope, last-owner warning, effective date if supported, explicit confirmation and before/after audit reference. Do not offer add-member actions that bypass invitation acceptance.

### 06. Security (P2)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/security` | Security overview | Security event counts, auth failures/lockouts, active high-risk cases, pending approvals and recovery requests, explicitly supported metrics | Filter by period/type, open case; do not invent anomalies or risk scores | strict permissions, no secret content |
| `/security/sessions` | User session controls | Safe user session list or user search, session count and timestamps, scope filters and reason prompt | Revoke sessions, block sign-in, initiate secure recovery with dedicated permissions; recent auth if needed | revoked sessions cannot refresh; identity/session realm separation |
| `/security/approvals` | Sensitive action approvals | Pending/approved/denied/expired list, requester, target, action digest, expiry and reason; reviewer screen | Approve/reject using separate authorization; requester cannot self-approve; show required recent MFA proof | approval stale target; double approval; denied review; emergency recovery |
| `/security/admin-recovery` | Admin MFA recovery (privileged) | Recovery requests, identity verification checklist, evidence refs, stage, second-person approval and audit trail | Initiate/review/complete only via P2 secure approved flow, never generate bypass token in browser | provider unavailable; insufficient evidence; no default reset |
| `/security/alerts` | Security alert rules | Type/severity, threshold, channel, silence windows, rate-limit policies (non-weakenable minima) | Draft/validate/save/enable rules; preview target effects | no IP allowlist requirement; preserve proxy/IP rate limiting |

### 07. Audit (P2)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/audit` | Audit event search | Timestamp, actor/admin/ordinary user, action, target, outcome, category/sensitivity, request ID, source filters; paginated table | Open safe event detail, CSV export if separately authorized; saved deep links to targets | never display raw secrets, private content, internal notes except with explicit role |
| `/audit/[eventId]` | Audit event detail | Immutable event, safe before/after diff, related request/target, relevant actor, separate public/internal fields per permission | Copy event ID; jump to target; no edit/delete button | redacted/retained fields; event could be expired under policy |
| `/audit/retention` | Audit retention policy | Active versions, per-category retention, impact preview, cutoff counts, approvals and audit | Change via scoped policy workflow, simulate first, publish only after sensitive approval | non-retroactive evidence rewrite; mass-delete guard |

### 08. Privacy & Retention (P2)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/privacy` | Privacy management | Export requests/deletion requests summary by state, backlogs, policy cards, retention and backup tombstone health | Filter/open request; authorized new request; navigate policies | not blanket user data browsing |
| `/privacy/requests` | Privacy request queue | Requester/subject/Workspace, kind export/delete, stage, created/expiry, retry count, assigned reviewer, scoped list | Approve/deny/run/retry valid stage transitions only | pending/processing/completed/failed; retention and ownership checks |
| `/privacy/requests/[requestId]` | Privacy request detail | Request timeline and status, identity/authorization evidence, affected scopes inventory, dependency/ownership blockers, safe downloadable export link when ready | Approve/execute/retry/cancel per state; restore if permitted during recovery window; download authorized export | do not leak other Workspace data; signed download URL expiry; irreversible warnings |
| `/privacy/policies` | Retention policies | Per-type data retention, recovery days, backup tombstone/restore replay behavior, impact preview and history | Edit draft/publish with high-risk review; policy version rollback if safe | no unguarded purge, no jurisdiction selection gate |
| `/privacy/exports` | Data export jobs | Own/authorized target data portability exports, ZIP/JSON with files, progress, expiry, safe download | Request safe export; track; download only if subject authorized | ownership boundaries and limit sizes |
| `/privacy/deletions` | Deletion and recovery | Account/Team/Company deletion cases, recoverability window, ownership handover prerequisite, per-resource resolution, audit evidence | Start controlled deletion, cancel/recover in window, execute final cleanup only if prerequisites hold | no delete before handover; preserve required audit; backup restoration no resurrection |

### 09. System Health (P3)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/operations/health` | Service health | Service readiness tiles, dependency grid API/DB/Queue/storage/email as actual, error/latency/throughput trends, last check, incident banner | Trigger Health Check, open service details/incident and explicitly allowlisted repair | never expose secrets or arbitrary command controls |
| `/operations/health/incidents` | Incident register | Incidents list severity, status, start/end, owner, affected components, user visibility, recovery time | Create/update incident note; link maintenance if applicable | unavailable telemetry explicitly unavailable |
| `/operations/health/incidents/[id]` | Incident detail | Timeline detection/update/action/recovery, cause, impact, communications and audit links | Acknowledge/resolve with permission; add incident update | no false recovery until health evidence |
| `/operations/health/alerts` | Operational alert policies | Thresholds, severities, repeat schedules, channel, silence timers, history | Draft/test/activate/silence approved rules | dedupe storms; do not suppress security-critical warnings silently |

### 10. Jobs (P3)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/operations/jobs` | Job queue | Job lists by state/type/queue/time, attempts, next run, run age, safe error excerpts, service health | Open detail; Retry/Cancel/Run only allowlisted job types with audit/confirmation | no raw payload leaks; no arbitrary job args or executions |
| `/operations/jobs/[jobId]` | Job detail | State timeline, previous attempts, sanitized failure, retry policy, operation risk classification and allowed actions | Retry/Cancel if safe, with idempotency preview, impact warning | running cancel might be best-effort, no blind double payment/deletion |
| `/operations/jobs/schedules` | Recurring schedules | Schedules by job kind, timezone, next run, enable status, constraints and version history | Edit only approved schedule fields, validate/preview next executions, publish/audit | unallowlisted schedule cannot be modified |
| `/operations/jobs/retention` | Job history retention | Retention by type/result/sensitivity, counts, volume and change impact | Edit draft/publish approved policies with audit | never erase active jobs |

### 11. Storage (P3)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/operations/storage` | Storage overview | Total and Workspace usage, file-type breakdown/trends, infrastructure capacity/thresholds, orphan/temp counters | Filter by type/workspace; open quotas/cleanup; no private content shown in default list | safety cap vs commercial quota, no auto deletion |
| `/operations/storage/quotas` | Storage rules | Global/Workspace technical quotas, active override, warning/grace/block behavior, impact simulation | Edit allowlisted policy, publish and audit; show P5 quota precedence where applicable | never overrule hard safety disk limits |
| `/operations/storage/cleanup` | Orphan/temp cleanup | Scan run, candidate types/count/size, reference/protection preview, retention cutoff, approval and job timeline | Preview then launch allowlisted cleanup with confirmation and audit | never purge live references or user data on quota exceed |
| `/operations/storage/files` | Private-file administrative access | Targeted user/Workspace/file ID lookup; metadata minimal, explicit authorization check; audited view/download UI | **SUPER_ADMIN only** via dedicated private-file permission. No extra approval required by owner, but every read/download MUST be audited; secure streaming | not a general file explorer/private-content search; no tasks/chats access; no global wildcard privacy bypass |

**Owner privacy exception:** P3 private-file access is intentionally exceptional. UI should avoid an unrestricted cross-user gallery. Use a target-specific access workflow with a separate permission check and audit for **each view and download**, not only the first page open. No second-person approval is required by the approved owner decision.

### 12. Backup & Restore (P3)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/operations/backups` | Backup inventory | Backup list kind/status/time/size/location class/encryption/checksum/retention/restore-test result, age/health warnings | Request manual backup where permitted; open backup details/runbook | never surface raw encryption keys, DB connection string or file content |
| `/operations/backups/[backupId]` | Backup detail | Component inclusion, integrity/checksum status, off-host replication, retention, restore drill history, failure cause safe text | Checksum validation, scheduled safe test restore request, download manifest only if permitted | real restore not normal button |
| `/operations/backups/schedules` | Backup schedule/retention | Schedule, coverage DB/files/critical config, retention tiers, off-host copy status, policy versions | Draft/preview/publish schedules or policies with approval | no fake off-host backup provider claims |
| `/operations/backups/restore` | Restore control / runbooks | Restore intent and checklist, backup selection, second-approval state, preconditions, maintenance linkage, health gates and audit | Request/approve controlled restore workflow; operational execution remains bounded and environment-specific | no arbitrary live DB restore endpoint; must preserve deletion tombstones |

### 13. Email & Push (P4)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/communications` | Communications overview | Recent campaigns, sending queue, failed deliveries, current templates/channel readiness, opt-out compliance | Create supported message; navigate delivery logs and templates | no false Push-ready state |
| `/communications/compose` | Compose message | Message category system/direct/segment/global; channel email/in-app/push; localized template selection; recipient targeting; preview recipient count; content variables; test recipients | Preview/test send/submit now or schedule; sensitive broadcast requires second approval; cancel unsent | avoid leaking recipient PII; cannot send beyond authorized audience |
| `/communications/templates` | Template catalog | Template key/version/status/channel/locale/variables; list filters, search, draft/published markers | Create/edit/clone/preview/publish approved templates | safe variable allowlist, no executable template injection |
| `/communications/templates/[id]` | Template editor | Locale tabs, approved variables explorer, subject/body, rendered sample with fake values, version diff | Save draft, preview, validate placeholders, publish/rollback new version | English/Persian fallback, escaping HTML, immutable published history |
| `/communications/deliveries` | Dispatch & delivery log | Recipient delivery state queued/sent/failed/suppressed/retried, attempt history, safe failure, channel and timestamps | Cancel not-yet-sent, retry allowlisted failures, export authorized delivery metadata | dedupe; never claim provider delivery success from queueing alone |
| `/communications/preferences` | Notification policy | Mandatory security notifications, categories/channel defaults, opt-out effects, preference status aggregate | Edit policy templates and preview impact; do not override users’ non-essential preferences unknowingly | essential security messages unaffected |
| `/communications/campaigns/[id]` | Campaign details | Target snapshot, scope, scheduled time, delivery status, approval trail, per-channel summary and failure reasons | Cancel unsent; see audit, campaign history | sensitive approval; delayed job state; immutable dispatched target evidence |

### 14. Support (P4)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/support` | Ticket queue | Search tickets, state New/Open/Waiting for User/Waiting for Support/Resolved/Closed/Reopened, category/priority/assignee/SLA/Workspace filters | Assign manually, set priority/status, open case, authorized reply | tickets belong to registered users; Workspace context is optional |
| `/support/[ticketId]` | Ticket workspace | Public thread, user-provided attachments, internal notes separate, safe account metadata sidebar, SLA clock, assignee/status timeline, related ticket links | Reply publicly, add private note, attach safe evidence, reassign manually, resolve/close/reopen, send email reply when inbound/outbound integration exists | no browsing user private content; internal note never in customer payload |
| `/support/queues` | Support queues and SLAs | Queue/category list, default assignee/priority, SLA time to first response/resolution, escalation warnings | Edit approved rules, simulate target deadlines | no automatic multi-operator collaboration requirement |
| `/support/reports` | Support performance | Tickets by category/status, response time, overdue, satisfaction (when recorded), assignments | Export authorized aggregate results, drill into permitted tickets | avoid using confidential ticket text in analytics |

### 15. Moderation (P4)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/moderation` | Moderation queue | Cases in New/Triaged/Investigating/Action Taken/Dismissed/Appealed/Closed, priority/type/reporter/target/date filters, assigned reviewer | Claim/assign case, triage and open details | report may involve real product item only |
| `/moderation/[caseId]` | Moderation case | Report category/description, reporter-supplied evidence, exact reported item context viewer, decisions/history, public explanation vs internal notes | View exact reported content with separate case permission and Audit; warn/restrict/suspend using corresponding P1/P2 grants; dismiss/action with reason | no full content browsing or unrelated items; report evidence access logged |
| `/moderation/appeals` | Appeal queue | Appealed cases, original reviewer, appeal deadline, second reviewer status, submitted explanation and evidence | Assign different reviewer; uphold/overturn with audit and user-visible decision | original decision-maker ineligible as appeal reviewer |
| `/moderation/policies` | Moderation policy settings | Report categories, spam limits, appeal deadlines, retention, action types and eligibility | Draft/preview/publish allowlisted policies | anti-abuse reporting must not automatically punish |

**Case viewer scope:** a Moderator may inspect the exact reported private item and evidence related to the case, not a free-form user content browser. Support operators do not inherit this permission.

### 16. Plans (P5)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/plans` | Plan catalog | Name/status/visibility/eligible scope, plan version, pricing count, active subscribers where real, draft/published/archived, search/filter | Create, clone, open, archive if safe, publish version with audience propagation choice | do not assume fixed Free/Pro/Enterprise names; no active paywall by creation |
| `/plans/new` | Plan builder | Name and description, eligible Personal/Team/Company, public/private/targeted audience, pricing-page visibility, Admin-only activation, feature catalog selection, limits and version preview | Save draft, validate entitlements/quotas, publish explicitly | no Guest; no unimplemented feature sold as real |
| `/plans/[planId]` | Plan overview/editor | Tabs summary/features/quotas/prices/audience/versions/active associations; rule preview for a target | Edit draft, publish new version and select existing+new or new-only entitlement rollout; archive | price increase renewal governed separately; version conflict |
| `/plans/[planId]/prices` | Price options | Price entries currency, amount, period/custom term, one-time or negotiated, customer override, active status | Add/edit/deactivate individual price option with audit and version history | currency fixed per financial document; no auto charging now |
| `/plans/[planId]/versions` | Version history | Diff of feature/quotas/pricing/audience, effective date, rollout target cohort and impacted subscriptions | Inspect, preview rollout, publish/rollback as new version | not silently backdate |
| `/plans/add-ons` | Add-on catalog | Add-on features/capacity, eligible scopes, prices/term, published status and customer counts | Create/edit/grant/archive, preview overlap with base plan | overlap suppresses duplicate future renewal charges but retains record |
| `/plans/add-ons/[addOnId]` | Add-on details | Entitlement/limit bundle, price options, active grants, eligibility and history | Edit/publish, grant manually if permissioned, inspect overlap | no unconditional cancellation when base plan changes |
| `/plans/features` | Feature and quota catalog | Typed feature keys, module mapping, quota dimension/units, available/under development state, safety limits | Search, inspect metadata; edit only permitted descriptors, not arbitrary runtime feature definitions | feature implementation still needs code |
| `/plans/eligibility` | Plan audiences | Scope/target/visibility rules, eligible user/Workspace preview, private or Admin-only plans | Create/edit targeting rules, preview and publish | no unauthorized exposure of hidden prices/plans |

### 17. Subscriptions (P5)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/subscriptions` | Subscriptions directory | Account/Workspace scope, base plan/version, active/scheduled/paused/canceled/expired, current period, renewal type, source complimentary/external, add-on count | Search/filter; manual grant; open details; no transfer to other Workspace | one active base plan per scope, no implicit Personal+Company share |
| `/subscriptions/grant` | Manual subscription grant | Recipient resolver typed scope, plan/version/price option, paid-external vs complimentary, start now/future, end/never, renewal mode, reason, approval | Preview resolved entitlements, confirm grant with audit; separate payment recording if external | gift not counted paid, no automatic payment collection |
| `/subscriptions/[subscriptionId]` | Subscription detail | Summary status/term/price origin; timeline, plan version, add-ons, current entitlements, overrides, payments and invoices, notifications | Renew, cancel effective now/end-term, Admin Pause/Resume with clock policy, change plan immediate credit/no credit/end term, revoke where permitted | no data loss; read-only after term; no duplicate add-on charges |
| `/subscriptions/[subscriptionId]/change` | Change plan wizard | Current vs target plan, effective timing, unused credit estimate, overlapping Add-ons, impacted quotas, consent/confirmation | Submit idempotently; scheduled vs immediate; preview ledger adjustments and not double-bill | existing version pricing policy; transaction boundaries |
| `/subscriptions/[subscriptionId]/overrides` | Custom entitlements | Current base and additive allowances, Add-on increments, Admin final cap, override lifetime/date/term; effective access preview | Create/edit/revoke customer-specific override with reason and audit | do not confuse Feature Flag with entitlement; cap takes precedence |
| `/subscriptions/[subscriptionId]/history` | Subscription history | Immutable terms, grants, pause/resume choices, pricing/plan changes, paid sources, user-visible vs internal records | Customer-facing data visibility preview, no edit history | effective dates and timezone |
| `/subscriptions/policies` | Renewal/grace policies | Manual/auto/none renewal, retries after payment failure, grace/read-only period, expiry notices; rate limits | Draft/publish configured policy; no auto charging until separate activation | P5 fee enforcement dormant until commercial activation |

**Pause UX:** the Admin must explicitly choose `freeze expiry clock` versus `continue expiry clock` on every Pause action and see the forecast end-date impact; Resume keeps full audit history. Add-on charge overlap is handled separately from base-plan expiration.

### 18. Billing (P5)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/billing` | Billing overview | Receivables, paid invoices, external payments, pending approvals, credit balances, refunds, revenue metrics available/undefined | Filter date/currency; drill into lists; export authorized | no merge of currencies without FX model; gifts not revenue |
| `/billing/invoices` | Invoice directory | Unique number, draft/issued/paid/voided status, customer/Workspace, currency, amount, balance, created/issued/due timestamps | Create draft, open, filter, export per grants | no part-payment option |
| `/billing/invoices/[invoiceId]` | Invoice detail/correction | Snapshot invoice, line items, fixed currency, version timeline, linked payment records, correction/adjustment documents, credit/write-off history | Edit issued or paid invoice via **new version + linked financial adjustment**; preview accounting effect; preserve originals | no in-place rewrite of settled history; ledger balanced |
| `/billing/payments` | Payment records | Manual/external/transfer/crypto/future provider method, reference, amount/currency, evidence status, approval actor, linked subscription | Submit external record, confirm privileged, mark duplicates/overpayments, select credit/refund | no fake provider capture; idempotency |
| `/billing/payments/[paymentId]` | Payment detail | Original evidence/ref, source, confirmation outcome, subscription association, related invoice/credit/refund, safe history | Confirm/deny with distinct privilege, audit; do not mutate original provider payload | duplicate protection; optional evidence |
| `/billing/refunds` | Manual refunds | Refund requests/records by currency/status/original payment, approvals and posted ledger impacts | Record manual refund, confirm as externally executed only with verified evidence | no automated gateway refund capability now |
| `/billing/credits` | Customer credits and adjustments | Per-customer/per-currency credit movements, sources (proration/overpayment), balance, ledger references | Apply approved credit or bounded debt write-off; inspect adjustments | credit not cash wallet, no silent cross-currency net |
| `/billing/promotions` | Coupons and promotions | Public/private codes, percent/fixed amount, eligibility, usage count, start/end, combination rules | Create/edit/archive, preview discount math, inspect usage | correct currency, safe promotion stacking |
| `/billing/prices` | Pricing policy and renewal changes | Historical/base prices, per-customer negotiated amounts, future renewal pricing notice workflow | Set renewal price policy with notified effective date; preview impacted customer list | new purchase increases do not automatically change existing renewal |
| `/billing/reports` | Financial reports | Payment/receivables/refunds/revenue, MRR/ARR, conversion/churn, by plan/add-on, per-currency dimensions, metric definitions | Date/currency filters and authorized CSV/report export | separate nominal amount vs realized/recognized metrics; no fabricated figures |
| `/billing/settings` | Payment method/configuration | Configured payment categories, provider connectivity status, manual proof policy, future online charging gate | Enable supported manual methods; future auto-charge must remain off until owner approval | never expose provider secrets or auto-activate a payment rail |

**Invoice correction UX:** on an Issued or Paid document, never save an in-place edit. Require reason, preview version changes, reference to original version, the corresponding adjustment, and resulting balance; present original immutable payment history. If ledger correction contract is missing, do not show a working correction confirmation.

### 19. Feature Flags (P6)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/feature-flags` | Feature flag directory | Key/status/environments if existing, targeting summary, rollout %, published version, kill-switch state, modified by/date | Create draft, inspect, filter, emergency-off if authorized | flags do not grant RBAC or paid entitlements |
| `/feature-flags/[flagKey]` | Feature flag detail | Rules by platform/type/User/Workspace/segment, percentage bucket and timing, versions, audit, sample effective evaluation | Save draft, preview targets and effective value, publish scheduled/immediate, rollback new version, kill switch | deterministic allocation and precedence; conflict details |
| `/feature-flags/evaluator` | Effective targeting preview | Target user/Workspace, flag key, rule matches by precedence, final outcome and explanation | Evaluate read-only current/preview version to verify result | do not expose sensitive segments to unpermitted operator |
| `/feature-flags/rollouts` | Release rollout board | Planned/published percentage rollouts, cohorts, timing, summary errors if real metrics | Advance/roll back supported stages with reason and permission | no standalone A/B experiment engine |

### 20. Product Configuration (P6)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/configuration` | Configuration catalog | Allowlisted typed keys with type/default/effective value/target overrides/safety tier, search/category | Open typed editor; no arbitrary key/value writes | secrets and infrastructure credentials not editable |
| `/configuration/[key]` | Config key detail | Effective resolution by global/type/target, validation limits, version/diff, historical values, dependency and impact preview | Draft/validate/preview/publish/rollback allowed values | existing data not auto-deleted when limits drop |
| `/configuration/changes` | Configuration change queue | Drafts/awaiting approval/scheduled/published/rolled back, impact summary, actor | Review/approve/publish/revert as authorized | config cache invalidation and strong audit |

### 21. Platform Settings & Maintenance (P6)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/settings` | Platform setting categories | General/locale/notifications/operations/approved security/retention settings, change log | Open allowlisted category, inspect effective values | no freeform server config editor |
| `/settings/general` | Global defaults | Platform display names, supported locale/timezone defaults, module-specific allowed preferences | Edit draft, preview and publish versioned settings | avoid unsupported locale semantics |
| `/settings/maintenance` | Maintenance control center | Current mode Notice/Read-only/Full, affected scope (all/modules/actions), scheduled begin/end, estimated completion, multilingual message, progress/status/last update, last health evidence | Schedule, activate, change scope, update progress, request reopen gated by health, emergency operational controls; full audit | countdown advisory only; restore outage demands external resilient status path |
| `/settings/maintenance/history` | Maintenance history | Past windows, reason, mode/scope, start/actual end, changes, health approvals, incident links | View audit and post-incident notes; no editing history | never auto-reopen unhealthy app at ETA |
| `/settings/changes` | Settings versions and approvals | Draft/published versions, diffs, reasons, actors, second approvals and rollback eligibility | Approve/publish/schedule/rollback supported settings | rollback new immutable version; safe fallback if config invalid |

**Maintenance UX:** display a static fallback status even when API/database unavailable; avoid hard dependence on the component currently under restore. Countdown is an estimated completion, not an automatic unlock trigger. Full mode should prevent ordinary mutation navigation and show a localized user-facing page in the *client* app; this admin spec defines the control and the functional handoff to that client.

### 22. Product Analytics (P7)

**Module acceptance:** all listed pages function on actual available APIs; rights are server-enforced; absent services are disclosed, never simulated as production success.

| Page route | Page purpose | Required elements / fields | Actions and interactions | Special states / guards |
|---|---|---|---|---|
| `/analytics` | Analytics overview | DAU/WAU/MAU from meaningful events, trends growth/retention/adoption/conversion, freshness timestamp, small-cohort redaction indicators | Filter date/Workspace type/cohort; drill reports/export as authorized | hourly or configured refresh; missing metrics not fabricated |
| `/analytics/activity` | Activity and engagement | Meaningful action definitions, active user/workspace trends, recurrence, session/page navigation allowed aggregates | Compare periods; filter eligible cohorts | no raw typed text or screen/session replay |
| `/analytics/retention` | Retention/cohorts | Cohort heatmap/table by signup/first use/Workspace type, time-window and returning rates, sample sizes/privacy threshold | Change cohort definition from approved catalog, export | no identifying tiny cohorts |
| `/analytics/funnels` | Funnels | Available approved events, editable step sequence, conversion/dropoff by step, segmented result and denominator definitions | Create saved funnel from existing event types; filter/compare periods | no arbitrary sensitive event ingestion |
| `/analytics/features` | Feature adoption | Usage of modules/feature flags by version, repeat use, adoption trend, stable rollout cohort comparison | Filter feature/version; compare flag groups | no new A/B assignment engine |
| `/analytics/events` | Event and KPI catalog | Allowlisted versioned event taxonomy, active categories, allowed dimensions, safe KPI formulas and previews | Create KPI/report from approved events, toggle permitted event categories via controlled policy | no arbitrary PII in event properties |
| `/analytics/revenue` | Revenue and subscription analysis | MRR/ARR, plan/add-on trends, free-to-paid, churn, paid vs complimentary, per-currency charts with definitions | Filter by currency and range; inspect definitions/drill to authorized Billing pages | no automatic FX or gift revenue |
| `/analytics/reports` | Reports library and exports | Saved reports, scheduled frequency/recipients/allowed scopes, last run, safe CSV/JSON download | Create/edit schedule from approved report, preview recipient data scope, run/export if permitted | audit scheduled exports and enforce retention and max cohort size |

## 3. Mandatory interaction workflows (cross-page)

### 3.1 High-risk mutation sequence

1. From a **single identified target**, show the current state, explicitly scope what will change and show downstream effects (sessions removed, resources read-only, entitlement pause, new invoice version, etc.).
2. User enters required reason; separate public-facing explanation and internal note if the business operation supports both.
3. Fetch a fresh server-sourced revision/preflight; warn on stale state. For recent MFA or second-admin approval, invoke **actual supported backend challenge** and show state pending until server confirms it. Do not build a fake client-side PIN or approval checkbox.
4. Submit once with supported idempotency key / revision; while pending, disable double submit and expose a cancellation only when server offers safe cancellation.
5. Render server-confirmed result, audit reference, updated resource and per-target errors when bulk. On conflict show refresh/compare/reapply, never silent overwrite.

### 3.2 Entity lifecycle pages and relational navigation

- User details cross-link (subject to permissions) to memberships, owned Workspaces, suspensions, support tickets, moderation cases and subscription recipient scope; these links reveal only **metadata** that the role may inspect.
- Workspace details cross-link to member and invitation tabs, ownership handover, storage usage, selected subscription, operational status and audit. Company-owned Team link must carry stable typed logical scope.
- Subscription details link to plan version, Add-ons, price option, paid/external origin, invoice/credits and entitlement preview. Do not route a customer's personal subscription into Company entitlement view accidentally.
- Moderation case links to a reported item in the scoped case viewer **only**; this link never launches an unrestricted private user explorer.
- If the role lacks cross-linked module permission, omit the link or show a polite permissions state without exposing counts/identifiers unnecessarily.

### 3.3 Support user experience versus Admin experience

This spec is for the standalone Admin application, but the backend P4 decisions require user-facing integration contracts:

- Ordinary Planner client: ticket creation/list/detail/replies and own attachments; display public responses but never Admin internal notes.
- Recipient app: security/system notices, own subscription information and invoices only where authorized, own data export/delete requests and status.
- Client during P6 maintenance: public localized banner/read-only state/full maintenance countdown page with last update; frontend cannot decide backend enforcement.
- Recipient ownership handover: acceptance and reauthentication happen in the **ordinary Planner client** per ADR 0029, not silently from Admin UI.

**Responsibility split:** The `planner-admin` implementation should document required hooks and API handoff for the customer client; it must **not** rebuild the ordinary client as part of this frontend charter.

## 4. Functional navigation skeleton (illustrative route grouping, not visual layout)

```text
/auth
  sign-in | mfa/enroll | mfa/challenge | recovery
/account
  profile | security | sessions
/dashboard
/users
  [userId] | bulk
/workspaces
  new | [workspaceRef]/{members,invitations,transfer}
/memberships
  invitations
/security
  sessions | approvals | admin-recovery | alerts
/audit
  [eventId] | retention
/privacy
  requests/[requestId] | exports | deletions | policies
/operations
  health/{incidents/[id],alerts}
  jobs/{[jobId],schedules,retention}
  storage/{quotas,cleanup,files}
  backups/{[backupId],schedules,restore}
/communications
  compose | templates/[id] | deliveries | preferences | campaigns/[id]
/support
  [ticketId] | queues | reports
/moderation
  [caseId] | appeals | policies
/plans
  new | [planId]/{prices,versions} | add-ons/[addOnId] | features | eligibility
/subscriptions
  grant | [subscriptionId]/{change,overrides,history} | policies
/billing
  invoices/[invoiceId] | payments/[paymentId] | refunds | credits
  promotions | prices | reports | settings
/feature-flags
  [flagKey] | evaluator | rollouts
/configuration
  [key] | changes
/settings
  general | maintenance/history | changes
/analytics
  activity | retention | funnels | features | events | revenue | reports
/admin-operators (conditional on real privileged API)
```

Do not confuse **UI routes** in this tree with backend endpoints. Server endpoint names are established only by generated OpenAPI.

## 5. Visual design is intentionally undecided

This document does **not** approve final typography, color palette, gradients, spacing scales, card radii, sidebar positioning, data visualization palettes, illustration style, animations, glass/floating UI or branding. Do not import UI decisions from unrelated products.

Prepare a `theme/` or `design-tokens/` layer with semantic primitives: background, surface, foreground, muted, border, focus, positive, caution, negative, info, data series tokens, spacing, density, typography scale, radius, elevation, motion preference. Values are neutral placeholders pending owner signoff. Layout modules should expose composition variants without changing business logic. Charts should preserve colorblind-safe distinctions and readable data labels once styled.

**Design review handoff:** provide per route a functional wireframe or component inventory and states; ask owner only to approve visual design choices when actually creating a design system. Do not block functional spec writing on a palette or example screenshot.

## 6. Accessibility, i18n, responsiveness and privacy

- WCAG-conscious keyboard access: skip navigation, semantic headings/tables, label inputs, dialog focus trap/return, no keyboard-only hidden controls, text alternatives, screen-reader feedback on mutations, table sort announcements. Never rely only on color or animations to convey status.
- Form controls: required vs optional, field validation, helpful errors, disabled+reason for impossible actions, confirmation of permanent/sensitive actions, clear timezone units and day boundaries.
- RTL: Persian (FA) mirrored container geometry and nav when selected; emails/URLs/ID/hash/code fields keep correct LTR and can be copied. Gregorian instants in API; Jalali optional display with correct timezone and locale. Define client translations as typed keys, not inline string concatenation.
- Responsive: forms/wizards work on mobile, data tables have meaningful narrow representations, overflow does not truncate destructive confirmation. Reflow bulk preview and compare panes into single column.
- Performance: virtualize only when justified, but default to server paging; chart ranges bounded; lazy load heavy analytics and metrics; structured skeletons; caching and invalidation obey isolation.
- Privacy: no PII in browser analytics, page URLs where avoidable, screenshots or debug logs; redact financial data by RBAC; never cache private files persistently; use `no-store` when sensitive, avoid exposing raw file URLs in client telemetry.
- Admin route status must not suggest an operation completed merely because an HTTP request was accepted/queued. Distinguish `scheduled`, `pending approval`, `queued`, `processing`, `completed`, `partially completed`, `failed`, `revoked`.

## 7. Role- and capability-driven presentation

**Never hardcode only a role check.** Query current Admin session and capability response if actual contract exists; otherwise use the server's `403` and an explicitly provisional visible menu matrix based on documented backend role capabilities.

- `SUPER_ADMIN`: broad explicitly granted admin actions, no wildcard privacy bypass. Separate P3 private-file permission is the only additional approved private-content exception; P4 case-bound inspection remains distinct.
- `SUPPORT`: support tickets and permitted user metadata; not private content browsing, security bypass, grants or invoice money controls.
- `SECURITY_REVIEWER`: appropriate audit/security read/approval permissions; never financial mutation by role assumption.
- `BILLING_MANAGER`: plan/subscription/billing permissions explicitly granted in later phases; do not presume pre-P5 rights. Until backend grants them, show unavailable navigation rather than role-inferred authority.
- Approved sensitive operations can require **recent MFA and/or second-operator approval**. A frontend role badge does not satisfy those requirements.
- Distinguish visible user role/membership (`owner`, `member`, etc. as actual domain supports) from Platform Admin operator roles. No Guest in either design.

## 8. Frontend ↔ backend contract reconciliation checklist

For **every** page and action, maintain a matrix with:

`page route | UI component/field | required data | actual API method/path | input schema | response schema | required capability | optimistic concurrency/idempotency | error states | implemented/unavailable | tests`.

**Specific constraints based on provided P1 handoff:**

- P0 Admin sign-in/MFA/session backend exists, but **actual current OpenAPI** controls the exact paths and payloads.
- The last reported P1 had **19 API endpoints**, including Dashboard/CSV, user state/bulk, Workspace/membership discovery; it explicitly **lacked** create/edit/owner-handover/member mutation operations and had generic response schemas. The backend may since have advanced. Do not assume either state without inspecting source and contracts.
- P2–P7 planned UI must have contract-state placeholders if corresponding APIs are missing. Avoid building fake forms wired only to client state in a production code path.
- If API data is generic and untyped, log contract gap and avoid brittle casts. Coordinate typed Zod/OpenAPI handoff and then integrate.
- Never expose operator CLI provisioning as if it were an HTTP endpoint.
- Use a separate browser deployment origin if architecture calls for it and validate real CORS/cookies; frontend cannot “fix” server cookie policy by storing privileged tokens client-side.

## 9. UI development phases and handoff checkpoints

| Frontend stage | Allowed scope | Exit criteria |
|---|---|---|
| F0 | Foundation, neutral shell, Admin auth/MFA, routing, permissions, typed API client, design token slots | P0 flows tested against real local API where available, no credentials leaking |
| F1 | Dashboard, Users, Workspaces, Memberships | Real P1 contract integration, read/write handling only if backend available, consistent loading/errors, owner consent workflow accurately represented |
| F2 | Security, Audit, Privacy | Scoped permission/approval UI, export/delete state machines, no invented recovery bypass |
| F3 | Operations, Jobs, Storage, Backup | Safe controls only, private-file exceptional path audited, restore guarded |
| F4 | Communications, Support, Moderation | Distinct public/internal messages, case-bound evidence viewer, safe broadcast approvals |
| F5 | Plans, Subscriptions, Billing | Flexible plan builder, subscription/seat/add-on workflows, correct invoice versioning, commercial activation gate off |
| F6 | Flags, Configuration, Settings & Maintenance | Preview/publish/rollback, effective evaluation, maintenance state control and client integration spec |
| F7 | Product Analytics | Approved event-driven reports, privacy thresholds, per-currency financial charts, scheduled exports |

The owner will approve visual design separately; **functional implementation can be integrated incrementally**. Do not report a stage complete merely because static pages render. Do not begin another stage in a way that hides a genuine upstream security blocker; safe independent shell/wireframes are allowed.

## 10. Test and verification expectations (not E2E)

- Unit tests for utilities, route permissions, form validation, state reducers, table filter/sort serialization, locale/timezone/currency rendering and CSV escaping when local.
- Contract/mock-adapter tests **explicitly separated** from real-integration tests; a mocked success cannot satisfy live mutation acceptance.
- Component/integration tests with controllable API fixtures for 401/403/409/422/429/503, stale session, approvals, expired subscription, pending invitation, empty result, race conflict, partial bulk results, missing metric and deadline overrun.
- Accessibility-focused interaction tests for keyboard/modal focus, RTL/LTR switching, label/errors and responsive overflow as feasible by stack; **do not write E2E tests**.
- Standard quality gates: typecheck, lint, build, unit/component tests, format, generated client contract checks; document commands and actual results.
- Sensitive-case tests: Super Admin private-file access limited to dedicated audited path; Moderator only case item; Support only ticket supplied info; invoice edit outputs version + adjustment; Admin ownership transfer remains pending successor consent; maintenance full mode no backend mutation bypass.
- Do not claim browser production cookie/CORS/HTTPS, provider Push, production restore or deployment verified from local UI mocks.

## 11. Error, empty and partial-state copy guidance

| Condition | Functional UI behavior |
|---|---|
| User not signed in | Redirect to independent Admin sign-in; restore allowed destination post MFA |
| Password accepted, MFA pending | Only MFA challenge/enrollment; no protected content |
| Forbidden | Dedicated permission-denied screen, no secret fields in error |
| Expired/revoked session | Clear client view state, reauthenticate; never retry unauthorized mutation silently |
| Missing endpoint | Mark `Not connected yet` / `Unavailable` and log handoff gap; no fake success |
| Empty list | Explain whether no entities exist or current filters yield none; clear filters action |
| Partial metric unavailable | Show `Unavailable` with coverage/source hint, not numeric zero |
| Revision conflict | Compare target/current server state; refresh/redo confirmation |
| Partial bulk execution | Display per-target result, successful targets not retried blindly |
| Waiting for second approval | Locked action with request ID/expiry and reviewer status |
| System Read-only maintenance | Reads allowed where backend permits; mutation buttons disabled with explanation; actual server enforcement authoritative |
| Full maintenance | Localized holding page/countdown + safe retry/check status; no claim of guaranteed ETA |
| Restore/database unavailable | Independent static maintenance fallback and no ordinary protected data access |
| Commercial monetization disabled | Plans/prices may be configured but no active charge, paywall or checkout claim |

## 12. Explicit deferred and forbidden frontend behavior

- Final visual design belongs to owner: no implied design approval from this functional spec.
- Do not implement customer-facing Planner UI inside the Admin app; produce requirements/handoff notes for it.
- Do not add Guest, Global Test Mode, Admin impersonation, unrestricted private-data search, direct owner-transfer bypass, paid auto-renew charging, independent A/B experiment builder, jurisdiction/legal approval activation gates or secret-config editor.
- Do not build public sign-up for Admins. P0 operator provisioning remains a separately secured operator process unless backend explicitly adds approved UI/API later.
- Do not expose arbitrary job code, SQL, shell or direct live restore execution.
- Do not claim feature payment, Push delivery, mail inbound replies, backups or data analytics is live before corresponding verified backend/service exists.

## 13. Deliverables for the frontend implementation agent

1. Route/page inventory aligned to the 22 modules in this spec, with status per route (`complete integrated`, `UI ready/backend pending`, `not started`, `blocked`).
2. Actual backend OpenAPI coverage matrix, with missing endpoints tracked explicitly (no invented endpoints).
3. Shared typed component library, functional neutral shell, tokens and i18n scaffolding ready for later visual owner approval.
4. Permission matrix and recent-MFA/second-approval interaction implementation backed by actual APIs.
5. Screens and behaviors described in §2 plus all required loading/empty/error/conflict/read-only/suspension/maintenance/expiry states.
6. Unit/component/contract tests without E2E; factual gate results and uncovered risk.
7. Handoff for separate Planner client screens needed for owner acceptance, support, maintenance and subscription notices.
8. `docs/platform-admin-frontend-progress.md` log containing route/action statuses, known API gaps, test evidence, latest checkpoint and Git status.

## 14. Suggested invocation for Codex (separate frontend assignment)

> Read `PLATFORM_ADMIN_FRONTEND_SPEC.md` in full, plus `PLATFORM_ADMIN_MASTER_SPEC.md`, current OpenAPI, `AGENTS.md`, existing ADRs and frontend repo conventions. Build the **independent Platform Admin frontend** according to the 22-module page/element/interaction specification. The owner will approve **visual design separately**, so use neutral functional styles and centralized tokens. Start by inspecting the current frontend and real backend contracts, reuse existing work, integrate only implemented endpoints, and label missing API functionality accurately. Maintain a route/action status matrix, update `docs/platform-admin-frontend-progress.md`, run typecheck/lint/build/unit/component tests, and report factual results. No subagents, no E2E, no Git commit/push/deployment without owner approval. Never fake success responses or bypass Admin authorization, MFA, owner consent, audit or privacy boundaries.

---

**End of frontend functional specification.** The source of truth for approved product behavior remains the backend master spec and owner decisions. This document specifies **screens, fields, controls, workflows, states and navigation**, leaving final visual design to the owner.

