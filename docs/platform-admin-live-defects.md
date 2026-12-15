# Platform Admin live defects and limits

2026-11-28. Final deployed same-origin recheck. Backend read-only; no new frontend source changes, commit or deployment.

| ID    | Type                                    | Reproduction / effect                                                                                                                                                                                                                                                                                                    | Correction and evidence                                                                                                                                                                                                                       |
| ----- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FE-01 | Request construction / response parsing | Catalog generator recursively removed real description fields. Workspace 200 rejected at request b8040874-a8e4-475a-aa5c-445198079eff; moderation/invoice forms also lost descriptions. Published OpenAPI is correct.                                                                                                    | Preserve schema dictionaries and literal defaults; regenerate only catalog. Three regressions; actual workspace, moderation and billing workflows rechecked. Served corrected bundle confirmed; affected same-origin workflows passed.        |
| FE-02 | Workflow binding                        | Recovery offered for TEAM/COMPANY; shared request returned 409 at 18578b68-2c0c-4779-8803-58ee5875123c. Admin recovery intentionally supports ACCOUNT only.                                                                                                                                                              | Disable known shared recovery confirmation/next step, with EN/FA guidance. Three component cases; Personal recovery actually succeeded. Served guard confirmed; Personal recovery passed. Browser UI not executed.                            |
| FE-03 | Response parsing                        | Authenticated provider session array rejected as generic opaque OpenAPI object at 200, request cd7952e2-271b-4070-8a99-e66136308707.                                                                                                                                                                                     | Use existing dedicated Better Auth parsers; keep business schemas strict. Valid-array/missing-token regressions and real list/revoke workflows pass. Served corrected bundle confirmed; affected same-origin workflows passed.                |
| FE-04 | Production request construction         | Before 44519bc, the shipped app set API_ORIGIN to empty for same-origin routing, but generic builder calls new URL(relative) without a base. No request can be sent. Bundle hash and exact code excerpts retained in evidence. Earlier workflow runs used explicit HTTPS origin, which masked this configuration defect. | Resolve URLs against browser origin when needed. Two GET/POST regressions; actual empty-origin auth, GET, POST and PATCH checks pass. All 162 affected operations replayed with deployed empty-origin configuration. Browser UI not executed. |

## Backend and contract observations

- Unexpected 5xx observed: 0. No confirmed backend runtime defect was established; untested paths are not certified defect-free.
- C-01: GET `/api/v1/admin/workspaces/retention-policies` omits required metadata for context. Missing context returns 400 (6b633699-1681-457c-9ceb-d8fdde9943a1); explicit TEAM returns 200. Backend Zod requires context; existing frontend supplies it. Correct metadata in a separately approved backend change.
- Provider list-sessions still has the previously documented opaque object placeholder (G-05); dedicated provider parsing handles it without weakening business contracts.
- Manual maintenance reopening before startsAt is unsupported (409 MAINTENANCE_NOT_STARTED). The non-restrictive scheduled notice was reopened at the supported start; schedule became CANCELED and final public items are empty.
- Shared recovery is not supported by the Admin API. Two newly created empty QA Teams remain in seven-day CLOSING_GRACE; no existing data was physically purged.
- Expected 401, role/recent-MFA 403, stale-revision/state-transition 409, provider 429 and canceled-report 404 were retained. Verification-runner input mistakes are not product defects. Retry-After was honored.

## Final remaining preconditions / exclusions

- POST `/api/v1/admin/auth/two-factor/verify-backup-code`: No disposable Admin; permanent Admin backup credentials preserved without consuming a code.
- GET `/api/v1/admin/moderation/cases/{id}/content`: ACCOUNT case has no reported private resource. Expected 404 observed again; successful content payload unavailable.
- GET `/api/v1/admin/moderation/cases/{id}/evidence`: No user-supplied evidence artifact; no content fabrication.
- POST `/api/v1/admin/operations/backups`: Backup creation excluded by supplied brief; no backup artifact created.
- GET `/api/v1/admin/operations/backups/{id}`: No existing backup artifact; creation excluded.
- POST `/api/v1/admin/operations/jobs/{id}/cancel`: Only planner.delivery jobs are created; cancellation supports planner.sweep/outbox. Controlled QA outbox is completed.
- POST `/api/v1/admin/operations/jobs/{id}/retry`: Fresh failed/retry inventory empty; QA outbox completed. No infrastructure failure manufactured.
- POST `/api/v1/admin/operations/restores`: No eligible backup artifact; physical restore excluded.
- POST `/api/v1/admin/operations/restores/{id}/approve`: No eligible restore request or backup artifact.
- GET `/api/v1/admin/operations/storage/files/{id}/content`: Fresh storage inventory empty. No Admin upload operation or authenticated ordinary Client fixture; no content fabricated.
- POST `/api/v1/admin/privacy/retention/expire`: Physically purges audit evidence; permanent purge of existing data excluded.
- POST `/api/v1/admin/security/admins/{id}/block-login`: Five permanent Admin accounts protected; no disposable operator.
- GET `/api/v1/admin/support/tickets/{id}`: Fresh ticket inventory empty. Admin has no ticket creation operation; no authenticated ordinary Client fixture available through the authorized Admin runners.
- POST `/api/v1/admin/support/tickets/{id}/archive`: Fresh ticket inventory empty. Admin has no ticket creation operation; no authenticated ordinary Client fixture available through the authorized Admin runners.
- POST `/api/v1/admin/support/tickets/{id}/assign`: Fresh ticket inventory empty. Admin has no ticket creation operation; no authenticated ordinary Client fixture available through the authorized Admin runners.
- GET `/api/v1/admin/support/tickets/{id}/evidence`: Fresh ticket inventory empty. Admin has no ticket creation operation; no authenticated ordinary Client fixture available through the authorized Admin runners.
- POST `/api/v1/admin/support/tickets/{id}/replies`: Fresh ticket inventory empty. Admin has no ticket creation operation; no authenticated ordinary Client fixture available through the authorized Admin runners.
- POST `/api/v1/admin/support/tickets/{id}/state`: Fresh ticket inventory empty. Admin has no ticket creation operation; no authenticated ordinary Client fixture available through the authorized Admin runners.
- POST `/api/v1/admin/workspaces/{id}/memberships/remove`: Only owner remains; no accepted non-owner QA membership. Client acceptance not bypassed.
- PATCH `/api/v1/admin/workspaces/{id}/memberships/role`: No accepted non-owner QA member; invitation created/resent/canceled.
- POST `/api/v1/admin/workspaces/{id}/owner-transfers`: No eligible accepted successor; ordinary successor consent cannot be replaced.

Support notice read is now verified. Zero-candidate cleanup proves the control workflow only. Exact Git SHA attestation and browser execution remain unavailable. No new runtime product defect confirmed. Runner input mistakes, stale population fingerprints and throttling are diagnostics, not product defects. The first campaign was suppressed after early template archival; the worker-delivery recheck delays archival until completion.
