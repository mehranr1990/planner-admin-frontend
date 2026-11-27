# Platform Admin integration work record

## 2026-11-27 — authoritative contract reconciliation

Scope: Admin frontend only. Backend and ordinary Client are read-only. No E2E,
subagents, deployment, server configuration, commit or push.

Authoritative backend: `7f8582224af97d713ae6c09183917f38ce1db48d`.
Inventory: 212 Admin / 1,363 ordinary-public / 1,575 total operations.

Initial evidence: all frontend files are untracked; preserve them. Backend HEAD
matches the requested revision; its existing `compose.yaml` modification is
unrelated and will be preserved. Previous frontend contract was b9746e1, 37
operations. All 112 specification routes and three system routes exist; modules
06–22 reject provisional Live requests and use Mock-only shapes. No Live
verification has been performed.

Read: existing AGENTS.md, progress/coverage, approved handoff/spec and relevant
Next 16.4.5 local client/fetching guides; final backend consolidated handoff,
readiness matrix, diagnostics record, generated API reference and P4–P7 handoffs.
Read-only Git uses a command-local safe.directory setting, with no global config.

## Final checkpoint — complete contract-driven frontend integration

The published source and frontend mirror parse identically. `openapi/admin.json`,
the generated Admin/public maintenance types, runtime input/output catalog and
four closed role catalogs now use the exact revision above. Unknown capability
aliases deny for every role. Auth operations retain their provider state machine,
without an invented business capability.

All 22 modules are implemented and contract-connected. The full named module
inventory and every operation-to-screen binding are in
[the API integration matrix](platform-admin-api-integration-matrix.md).
Shared policy/configuration operations are counted once in the phase totals:

| Phase | Modules | Distinct Admin operations | Local status |
|---|---|---:|---|
| F0 | 01 Authentication / RBAC | 10 | Implemented; contract-connected; local checks pass |
| F1 | 02 Dashboard, 03 Users, 04 Workspaces, 05 Memberships | 29 | Implemented; contract-connected; local checks pass |
| F2 | 06 Security, 07 Audit, 08 Privacy / Retention | 29 | Implemented; contract-connected; local checks pass |
| F3 | 09 Health, 10 Jobs, 11 Storage, 12 Backup / Restore | 24 | Implemented; contract-connected; local checks pass |
| F4 | 13 Communications, 14 Support, 15 Moderation | 39 | Implemented; contract-connected; local checks pass |
| F5 | 16 Plans, 17 Subscriptions, 18 Billing | 51 | Implemented; contract-connected; local checks pass |
| F6 | 19 Flags, 20 Product Configuration, 21 Settings / Maintenance | 17 | Implemented; contract-connected; local checks pass |
| F7 | 22 Product Analytics | 13 | Implemented; contract-connected; local checks pass |
| Total | 22 modules | 212 | Live verification pending |

All **112 specification routes and three system pages** are retained. **108/112**
specification routes connect approved HTTP workflows. Four retain intentionally
unavailable HTTP functionality: unauthenticated MFA recovery, operator directory,
Admin-on-behalf portability exports and independent aggregate Support reports.
They have explicit localized explanations. All 115 pages have local component
coverage; 111/112 specification pages have Mock component coverage (the public
recovery boundary is checked in Live mode with local transport injection).
See [COVERAGE.md](../planner-admin-handoff/spec/COVERAGE.md).

### Implementation evidence

- Existing F1 screens/adapters and Ocean Glass tokens, shell, routes, styles,
  components and responsive behavior are preserved. Later existing routes bind
  to shared typed workflows using the same frames, structured form controls,
  tables, pagination, detail drawers and confirmation components. The preserved
  development implementations are removed from production import branches.
- Real credentialed Admin auth remains separate from Planner. QR and recovery
  codes are held in memory for enrollment presentation; finishing enrollment
  ends that session and requires a new password plus actual second-factor
  challenge. Reauthentication now signs out before returning to password/MFA,
  avoiding the authenticated sign-in redirect loop. Server expiry, periodic/focus
  session checks, revocation and exact role changes clear caches, baskets,
  dialogs and in-memory keys. Responses started in a previous realm are discarded.
- Registration uses independent verification, suspension and recorded-login
  filters and nullable historical evidence. No inference from active sessions.
  Secure resend uses current revision, reason and stable Idempotency-Key and
  acknowledges queueing only. Manual verification and recovery remain separate.
- Communications has unified System Email Delivery Logs: exact filters/search,
  cursor pages, safe detail, retained attempt counts/timestamps, sanitized failure,
  source/recipient evidence and only returned retryActions. Verification/recovery
  retries use the current account revision; notice retry uses exact attempts.
  SMTP and local sink acceptance never establish inbox delivery. Missing inbox,
  bounce or historical evidence remains UNKNOWN. No mail body/proof/secret UI.
- The provisioned retention catalog replaces the obsolete manual-only Live
  policy input. Successor selection uses active membership IDs; acceptance and
  reauthentication stay with the ordinary successor. Owned Workspaces reuses
  the scoped OWNER membership list. Unsupported per-user relationship shortcuts
  remain unavailable; legacy audit links use exact actorId/targetId filters.
- Sensitive workflows preserve previews, revision/fingerprint/expiry evidence,
  explicit acknowledgements and independent approval. Customer, subscription,
  invoice, draft/version, queue job and durable control identities remain distinct.
  Actual job/report/status reads poll durable pending state; unsafe mutations
  never retry automatically. Retry-After is honored across manual attempts.
- Downloads are attachments with sanitized names. Every download action makes a
  fresh authorized/audited read, including report expiry checks. Private file and
  reported-content reads remain exact, reason-bound and separately authorized.
- Money stays exact integer strings with currency separation. Display uses
  BigInt/string formatting, not a second ledger. Commercial enforcement activation
  and future online-method activation are rejected by the integration. No live
  charging, FX or physical restore execution is offered.
- Public maintenance status is generated and validated separately. Active and
  scheduled/scoped fences are translated explicitly; countdown/progress never
  releases them. Actual readiness, independent approval and scheduled/manual
  reopen operations remain accessible to authorized control operators.
- Analytics uses returned periods, configurable thresholds, suppression/nulls,
  coverage and freshness. Existing metric cards/charts use actual returned points;
  gaps remain gaps. Financial reports keep currencies separate and no historical
  MRR is manufactured. All new static copy and closed field/enum labels have EN/FA
  coverage; existing calendars/timezone, RTL/LTR and themes remain in use.

### Mandatory final local acceptance

`node scripts/acceptance.mjs` ran all gates against the final implementation.
Native commands, exit codes, timestamps and log locations are retained in
[platform-admin-local-acceptance.json](platform-admin-local-acceptance.json).
Verbose logs and the full Vitest JSON report remain in ignored `.verification/`.

| Gate | Result | Native exit code |
|---|---|---:|
| Published OpenAPI/types/catalog/role verification | PASS — 212 Admin operations; mirror matched | 0, 0 |
| Operation-to-screen matrix | PASS — 212 operations, 22 modules, 115 routes | 0 |
| Typecheck | PASS | 0 |
| ESLint, zero warnings required | PASS | 0 |
| Formatting | PASS — 18 integration files via provisioned Prettier 3.9.10; 111 source files checked for whitespace/conflict markers | 0 |
| Unit/component tests, including permission and transport checks | **436/436 passed, 13 files, 0 failed, 0 skipped** | 0 |
| Next.js 16.4.5 production build | PASS | 0 |
| Production Mock isolation | PASS — 83 JavaScript artifacts scanned | 0 |

The repository had no formatter gate at the initial checkpoint. The new formatting
gate fully formats integration additions and preserves existing source layout;
no dependency was installed. It uses the already provisioned formatter from the
frontend or read-only backend toolchain. Existing React test `act` notices in the
maintenance probe are non-blocking; no assertion or product guard was bypassed.

Earlier checkpoints are retained honestly: the initial suite ran 196 cases,
187 passed and nine failed (stale permission/coverage assertions, translation
gaps and a legacy prototype button gate). A targeted 60-case run found one new
optional-undefined serialization issue; it was fixed at the JSON/query boundary.
The subsequent 20 diagnostic cases passed. A full 428-case checkpoint passed;
219 affected auth/system cases passed. A later 160-case affected run had only a
missing activity-chart translation, which was added. The first full acceptance
passed all eight gates and 435 cases; final relationship/pagination fixes added
one case. The complete final acceptance above supersedes those checkpoints.
No failed command is relabeled passed, and no test was removed or weakened to
avoid a real requirement. Existing contract assertions were updated to the
published 212-operation and four-role catalog instead of the obsolete snapshot.

### Live verification and retained limits

**Live-verified: 0/212 operations; 0/112 specification routes.** The local backend
at `localhost:3000` was unreachable and no authorized Admin test credentials were
supplied. Component fetch doubles and Mock tests do not establish real backend
behavior. No real Admin credential, MFA challenge, role permission, expiry,
revocation, validation/conflict or mutation was Live-verified.

Further Live verification needs a provisioned local backend/PostgreSQL/worker,
published migrations, trusted Admin origin, operator identities/MFA, keys,
retention policies and private storage. Real SMTP/Push/inbound/scanner evidence,
trusted bounce ingestion if required, inbox receipt, off-host backups, physical
restore/deletion-replay and deployment traffic checks remain operator work.
No frontend code blocker or new approved backend contract defect was identified.
Optional prototype limits are enumerated in the matrix, including unavailable
profile/MFA metadata, directory totals, global relationship directories, general
content access, direct physical restore, automatic charging and historical metrics.

Next eligible verification: run the documented real role/auth/error/workflow
checks only against a safe provisioned development environment with authorized
identities. Do not add E2E or deploy as part of this work record.

### Final Git / preservation evidence

Frontend `git status --short` still reports these untracked top-level entries;
the index is empty. There were no commits in the supplied frontend repository,
so ordinary tracked-file diff summaries cannot represent the existing baseline.

```text
?? .gitignore
?? AGENTS.md
?? README.md
?? app/
?? docs/
?? eslint.config.mjs
?? next.config.ts
?? openapi/
?? package-lock.json
?? package.json
?? planner-admin-handoff/
?? public/
?? scripts/
?? src/
?? tests/
?? tsconfig.json
?? vitest.config.mts
```

Backend HEAD remains the exact authoritative revision. Its only status entry is
the pre-existing ` M compose.yaml`; no backend write was performed. Ordinary
Client source, configuration/secrets, owner files and unrelated work were not
changed. No dependency installation, subagent, E2E, server configuration change,
deployment, commit or push occurred.
