# Platform Admin live verification

2026-11-28, Asia/Tehran. **PARTIAL: all independently executable authorized verification completed; remaining target/constraint limits are explicit.**

## Coverage

Successful actual frontend-adapter results: **190/212**, partitioned into **28 unchanged live adapter operations** and **162 operations affected by local corrections; deployment/full same-origin workflow recheck pending**. The 190 workflows used an explicit HTTPS origin. They do not establish that the shipped empty-origin frontend can execute them: FE-04 prevents the generic request builder from reaching fetch. Targeted empty-origin live GET/POST/PATCH checks passed after correction; other mutations were not replayed under that configuration. These classifications are not deployed UI acceptance. API-only successful unique operations: **0**. Partial: 1; blocked: 18; explicit exclusions: 3. See [212-operation matrix](platform-admin-live-api-matrix.md), [sanitized evidence](platform-admin-live-evidence.json) and [defects](platform-admin-live-defects.md).

All 22 modules inspected and exercised where eligible; completeness varies. All 112 specification routes and three system pages served 200 HTML with no-store, DENY and nosniff. These are shell checks, not browser workflows. **Live browser-rendered workflow routes: 0**; no browser/computer-use session was available. Loading/empty/success feedback, role navigation and cache behavior have local component/source evidence only. Four unsupported prototype screens were preserved. No ordinary Client app was tested.

Owner-reported deployed frontend: `7fa43a96d2f0f72420113947d825337386bafadc`; backend: `7f8582224af97d713ae6c09183917f38ce1db48d`. At the verification checkpoint, local HEADs matched. Eight of nine fetched JS assets matched the pre-change local build; one had no local counterpart. A server-attested backend SHA was not exposed; full deployed identity was not independently established. Local fixes were never deployed.

## Authentication, roles and diagnostics

All five password identities reached real provider flows, TOTP and role sessions across SUPER_ADMIN, SUPPORT, SECURITY_REVIEWER and BILLING_MANAGER. Four accounts were enrolled only after explicit owner authorization; original Admin 1 TOTP and all passwords preserved. Keys/backup codes are in memory and the owner-authorized ignored Windows-DPAPI CurrentUser handoff `.verification/admin-totp.dpapi.json`. No plaintext credential, cookie, session token, verification link, email body or backup code was persisted in evidence. Session-cookie attributes were Secure, HttpOnly, host-only, SameSite Strict, Admin prefix and /api/v1/admin path; actual browser enforcement remains untested.

401 invalidation, recent MFA expiry/reauthentication, role 403 and provider 429/Retry-After observed. Super Admin 2 single/other/all provider-session revocations were separately authorized and succeeded, followed by reauthentication. Backup codes were not consumed. Registration filters/history/unknown evidence, resend, exact email retry and manual verification ran against a fenced owner test identity. SMTP acceptance is not inbox delivery; inbox remains UNKNOWN absent external proof.

## Genuine workflows and restoration

- Users: exact UUID/email checks and original snapshots; update, suspend/reactivate, bulk preview/execute, session controls, secure resend/retry, manual verification and recovery. Name restored; manual verified state intentionally retained.
- Workspaces: dedicated Team create/read/title update/suspend/reactivate; owner membership read; actual invitation create/resend/cancel. Membership acceptance and successor consent were not bypassed.
- Security/privacy: distinct requester/approver, approve/reject/execute; original-value security/retention updates with zero eligible expiry records. Personal deletion/recovery succeeded and original account name restored. Newly created empty QA Team remains in shared closing grace until 2026-12-05; Admin shared recovery unsupported.
- Commerce: private plan/features/version/price, grants, subscription/terms/pause/reactivate/renew/change/cancel; invoice issue/correct/void/write-off; manual payment verify/refund, credits, promotions, currency ledger/history. No external transaction, charging or enforcement. QA feature/product archived, price/method disabled, subscription canceled; financial/audit history retained.
- Configuration: flag create/preview/publish/history/events/effective/rollback/kill and distinct-operator kill release. Task default priority and platform locale changed then restored. Global READ_ONLY ran from 08:23:16.094 to 08:24:04.374 UTC (~48 seconds); approved recovery and readiness preceded activation. Separate SCHEDULED_NOTICE exercised schedule creation/read; manual reopen at supported start canceled it. Final public items empty; no READ_ONLY/FULL fence or pending reopening schedule remains.
- Operations/support/moderation: actual health/check/repair; QA outbox dispatch and matching completed pg-boss job; empty cleanup preview/apply removed zero objects; support queue create/update/deactivate; case triage/warning/escalation/closure/read; template create/independent approval/archive and controlled IN_APP preview/test/send/cancel.
- Analytics/exports: actual definitions/query/compare/financial results; cohort policy changed/restored; READY JSON report (2,469 bytes) downloaded through adapter; recurring report canceled; actual dashboard/audit CSV bytes fetched. Scanner, inbox delivery, physical file deletion and backup/restore were not fabricated.

Original global values are recorded in evidence and restored: commerce enforcement false/policy values, analytics cohort threshold, security/health/engagement values, tasks priority NONE, locale en, QA flag false/not killed, no active maintenance. Revisions and audit history advanced legitimately. New definitions remain because no delete API exists.

## Remaining QA records

| Record                                                 | Final state                                                                                       |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| Commercial Team `3f84e66e-3cc2-4cd1-8d8d-710423cc2c29` | Retained test ledger/history; no real charging                                                    |
| Recovery Team `21f044ae-4297-404f-8f6e-65f0dfd6e7cb`   | CLOSING_GRACE, deadline 2026-12-05; empty test-created scope                                      |
| Account request `4229ac99-1dcd-4cd6-b37a-99a7c171fedb` | RECOVERED; original account name restored                                                         |
| Designated user `7bf87607-ee9b-432b-859b-fc9527587fa6` | Original display name restored, manually verified test state retained                             |
| QA catalog / queue / template                          | Archived/deactivated; subscription canceled                                                       |
| QA moderation / reports / audit / billing              | Cases closed, recurring work canceled, durable evidence/history retained                          |
| TOTP handoff                                           | Ignored DPAPI encrypted file; four newly enrolled accounts; same Windows user required to decrypt |

## Tests and exact commands

Original baseline 436 preserved; ten meaningful regressions added. Final **446/446 tests, 14 files, zero failed/skipped**. Final targeted command `node node_modules/vitest/vitest.mjs run tests/published-integration.test.tsx src/api/api.test.ts --reporter=dot` passed 156 cases, exit 0.

An intermediate full gate had 441/442 passing: architecture check rejected a literal API path in the recovery guard. It was fixed with relativePath without weakening the test. Original failure remains in `.verification/final-tests.json` and `.verification/6.log`; successful affected reruns supersede it. Earlier 439 and 442 passing checkpoints were genuine intermediate results.

| Gate                                                          | Exact native command                                                                                       | Result                                         |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| API contract verification                                     | `node scripts/openapi-sync.mjs --check`                                                                    | PASS; exit 0 (unchanged input evidence reused) |
| API contract verification                                     | `node scripts/integration-catalog.mjs --check`                                                             | PASS; exit 0 (unchanged input evidence reused) |
| Operation-to-screen matrix                                    | `node scripts/integration-matrix.mjs --check`                                                              | PASS; exit 0 (unchanged input evidence reused) |
| Typecheck                                                     | `node node_modules/typescript/bin/tsc --noEmit`                                                            | PASS; exit 0                                   |
| ESLint                                                        | `node node_modules/eslint/bin/eslint.js . --max-warnings 0`                                                | PASS; exit 0                                   |
| Formatting                                                    | `node scripts/format.mjs --check`                                                                          | PASS; exit 0                                   |
| Unit and component tests, including permissions and transport | `node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=.verification/live-final-tests.json` | PASS; exit 0                                   |
| Production build                                              | `node node_modules/next/dist/bin/next build`                                                               | PASS; exit 0                                   |
| Production Mock isolation                                     | `node scripts/mock-isolation.mjs`                                                                          | PASS; exit 0                                   |

`node scripts/acceptance.mjs` ran all mandatory gates; after confirmed corrections, `node .verification/final-affected-gates.cjs` reran affected type/lint/format/all unit-component/build/isolation checks and reused unchanged successful contract/matrix checks. [Acceptance manifest](platform-admin-local-acceptance.json). No E2E created/executed. Live verification ran via the four ignored JS runners, using repository TS adapters and native HTTPS; per-request statuses, timestamps, request IDs and semantic proof snapshots are in evidence. No Mock response counted as Live.

## Scope, Git and next action

Local changes: generator/catalog, provider parser, recovery guard, production URL base, EN/FA guidance, ten regression cases and requested evidence docs. Backend source/migrations and pre-existing compose modification preserved. No local backend, database access/reset/restore, Docker/volume change, infrastructure change, real transfer or existing-data purge. No commit, push or deployment. No unresolved credential interaction for the completed flows. Remaining fixture/contract/exclusion limits are itemized in the matrix.

The owner has accepted the corrections and authorized source publication. Deployment and expanded seeding scope remain outside this publication.

## Deployed-origin qualification

The served application bundle proves API_ORIGIN is empty and the old generic URL constructor lacks a base. Evidence includes asset SHA256 and exact non-secret excerpts. The actual corrected client was reloaded with that empty origin and browser-relative Request semantics; 13 distinct operations were live-rechecked (auth/session plus GET/POST/PATCH). No response was mocked. This targeted check validates the shared URL fix but does not replay every financial, privacy or maintenance mutation under the corrected production configuration. Earlier absolute-origin API workflow evidence remains valid for backend behavior and adapter parsing; full deployed UI recheck requires approval and deployment.

Additional command: node node_modules/vitest/vitest.mjs run tests/same-origin-transport.test.ts --reporter=dot: 2 passed, exit 0. Initial fixture/syntax authoring failures were corrected; no required test was weakened or skipped.

## Verification-era Git state (before publication)

Frontend: eight tracked files modified and five new files, all local/uncommitted. Exact status:

```text
M docs/platform-admin-local-acceptance.json
 M scripts/integration-catalog.mjs
 M src/api/catalog.json
 M src/api/live.ts
 M src/api/request.ts
 M src/i18n/integration-copy.ts
 M src/views/live-screen.tsx
 M tests/published-integration.test.tsx
?? docs/platform-admin-live-api-matrix.md
?? docs/platform-admin-live-defects.md
?? docs/platform-admin-live-evidence.json
?? docs/platform-admin-live-verification.md
?? tests/same-origin-transport.test.ts
```

Backend remains only the pre-existing modified compose.yaml. Its SHA256 is C42657021CD05DA9AD7412DD67E675470B8029FFDABCCB4B55035A363623CF20, matching the preserved owner baseline. No Git commit/push or deployment occurred. The encrypted TOTP handoff is ignored by Git and was protected/round-trip verified as the owner Windows identity.

Documentation validation: provisioned Prettier checked the three required Markdown reports, sanitized evidence JSON, acceptance manifest and new regression file; exit 0. git diff --check: exit 0. These documentation checks do not replace the retained 446-case acceptance evidence.

## Owner acceptance and publication review

The owner accepted the four frontend corrections and retained 446-test acceptance evidence, and authorized publication to origin/main with the specified fix commit message. This authorizes source publication only; deployment remains excluded. Verification-era local/uncommitted notes above describe the pre-publication checkpoint.

Publication review confirmed the four scoped fixes and ten regression cases. Ordinary test-account names/email addresses and provider session IDs were removed from published evidence; protocol cookie attributes contain no cookie values. The encrypted TOTP handoff and all raw runners/logs remain ignored under .verification/. Existing quality gates were reused unchanged; only the publication privacy, staging and documentation checks were run.
