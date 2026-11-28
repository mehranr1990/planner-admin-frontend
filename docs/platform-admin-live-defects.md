# Platform Admin live defects and limits

2026-11-28. Backend source read-only. The owner accepted all four corrections and authorized source publication; deployment remains excluded. Verification-era deployment-pending qualifications remain in force.

| ID    | Type                                    | Reproduction / effect                                                                                                                                                                                                                                                                                 | Correction and evidence                                                                                                                                                                                                                                           |
| ----- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FE-01 | Request construction / response parsing | Catalog generator recursively removed real description fields. Workspace 200 rejected at request b8040874-a8e4-475a-aa5c-445198079eff; moderation/invoice forms also lost descriptions. Published OpenAPI is correct.                                                                                 | Preserve schema dictionaries and literal defaults; regenerate only catalog. Three regressions; actual workspace, moderation and billing workflows rechecked. Deployment pending.                                                                                  |
| FE-02 | Workflow binding                        | Recovery offered for TEAM/COMPANY; shared request returned 409 at 18578b68-2c0c-4779-8803-58ee5875123c. Admin recovery intentionally supports ACCOUNT only.                                                                                                                                           | Disable known shared recovery confirmation/next step, with EN/FA guidance. Three component cases; Personal recovery actually succeeded. Browser/deployment pending.                                                                                               |
| FE-03 | Response parsing                        | Authenticated provider session array rejected as generic opaque OpenAPI object at 200, request cd7952e2-271b-4070-8a99-e66136308707.                                                                                                                                                                  | Use existing dedicated Better Auth parsers; keep business schemas strict. Valid-array/missing-token regressions and real list/revoke workflows pass. Deployment pending.                                                                                          |
| FE-04 | Production request construction         | Shipped app sets API_ORIGIN to empty for same-origin routing, but generic builder calls new URL(relative) without a base. No request can be sent. Bundle hash and exact code excerpts retained in evidence. Earlier workflow runs used explicit HTTPS origin, which masked this configuration defect. | Resolve URLs against browser origin when needed. Two GET/POST regressions; actual empty-origin auth, GET, POST and PATCH checks pass. Other mutation workflows not replayed in this configuration; deployed UI still broken until separately approved deployment. |

## Backend and contract observations

- Unexpected 5xx observed: 0. No confirmed backend runtime defect was established; untested paths are not certified defect-free.
- C-01: GET `/api/v1/admin/workspaces/retention-policies` omits required metadata for context. Missing context returns 400 (6b633699-1681-457c-9ceb-d8fdde9943a1); explicit TEAM returns 200. Backend Zod requires context; existing frontend supplies it. Correct metadata in a separately approved backend change.
- Provider list-sessions still has the previously documented opaque object placeholder (G-05); dedicated provider parsing handles it without weakening business contracts.
- Manual maintenance reopening before startsAt is unsupported (409 MAINTENANCE_NOT_STARTED). The non-restrictive scheduled notice was reopened at the supported start; schedule became CANCELED and final public items are empty.
- Shared recovery is not supported by the Admin API. Only a newly created empty QA Team remains in seven-day CLOSING_GRACE; no existing data was physically purged.
- Expected 401, role/recent-MFA 403, stale-revision/state-transition 409, provider 429 and canceled-report 404 were retained. Verification-runner input mistakes are not product defects. Retry-After was honored.

## Remaining executable preconditions / exclusions

- `POST /api/v1/admin/auth/two-factor/verify-backup-code`: No disposable Admin; permanent Admin backup credentials preserved without consuming a code.
- `GET /api/v1/admin/moderation/cases/{id}/content`: ACCOUNT cases have no reported private resource; expected 404 observed.
- `GET /api/v1/admin/moderation/cases/{id}/evidence`: No user-supplied evidence artifact; no content fabrication.
- `POST /api/v1/admin/operations/backups`: Backup creation excluded by supplied brief; no backup artifact created.
- `GET /api/v1/admin/operations/backups/{id}`: No existing backup artifact; creation excluded.
- `POST /api/v1/admin/operations/jobs/{id}/cancel`: Dedicated QA job completed; no eligible created/retry QA target remained.
- `POST /api/v1/admin/operations/jobs/{id}/retry`: No failed dedicated QA job; infrastructure failures were not manufactured.
- `POST /api/v1/admin/operations/restores`: No eligible backup artifact; physical restore excluded.
- `POST /api/v1/admin/operations/restores/{id}/approve`: No eligible restore request or backup artifact.
- `GET /api/v1/admin/operations/storage/files/{id}/content`: No eligible QA file. Admin has no upload operation; Client seeding excluded.
- `POST /api/v1/admin/privacy/retention/expire`: Physically purges audit evidence; permanent purge of existing data excluded.
- `POST /api/v1/admin/security/admins/{id}/block-login`: Five permanent Admin accounts protected; no disposable operator.
- `POST /api/v1/admin/support/notices/{id}/read`: No eligible Admin support notice exists.
- `GET /api/v1/admin/support/tickets/{id}`: No support ticket/evidence exists. Admin has no ticket creation operation; ordinary Client seeding excluded.
- `POST /api/v1/admin/support/tickets/{id}/archive`: No support ticket/evidence exists. Admin has no ticket creation operation; ordinary Client seeding excluded.
- `POST /api/v1/admin/support/tickets/{id}/assign`: No support ticket/evidence exists. Admin has no ticket creation operation; ordinary Client seeding excluded.
- `GET /api/v1/admin/support/tickets/{id}/evidence`: No support ticket/evidence exists. Admin has no ticket creation operation; ordinary Client seeding excluded.
- `POST /api/v1/admin/support/tickets/{id}/replies`: No support ticket/evidence exists. Admin has no ticket creation operation; ordinary Client seeding excluded.
- `POST /api/v1/admin/support/tickets/{id}/state`: No support ticket/evidence exists. Admin has no ticket creation operation; ordinary Client seeding excluded.
- `POST /api/v1/admin/workspaces/{id}/memberships/remove`: Only owner remains; no accepted non-owner QA membership. Client acceptance not bypassed.
- `PATCH /api/v1/admin/workspaces/{id}/memberships/role`: No accepted non-owner QA member; invitation created/resent/canceled.
- `POST /api/v1/admin/workspaces/{id}/owner-transfers`: No eligible accepted successor; ordinary successor consent cannot be replaced.

Automatic review initially rejected broad session revocation based on ownership heuristics; it was not executed. The owner subsequently explicitly authorized all Super Admin 2 session revocations. The separately reviewed flow passed single/other/all revocation, observed 401 invalidation and reauthenticated. Other permanent Admins and passwords were preserved. Backup codes remain unconsumed.
