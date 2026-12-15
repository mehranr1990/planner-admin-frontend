<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Repository rules (owner-approved, 2026-12-15)

- Purpose: the independent Planexa Platform Admin (Super Admin) frontend. Project state, coverage
  and open issues: `../planner-backend/PLANEXA_MASTER_STATE.md` (single authoritative document;
  update its Super Admin sections after each batch; do not create standalone handoff or progress
  files).
- Contracts come only from the Backend's committed OpenAPI via `npm run openapi:sync`; never
  hand-edit `openapi/admin.json`, `src/api/catalog.json` or generated schema types. Every Admin
  operation must stay bound to a screen (`npm run integration:check`).
- Run `npm run quality` once as the final gate of a batch; run affected tests while iterating.
  Never weaken assertions, timeouts or security checks; never delete reusable tests.
- `npm run test:live:local` is opt-in and loopback-only (`tests/live/`); credentials only from files
  outside the repository. Never point live tests at a deployed environment.
- Mock mode must stay excluded from production bundles (`npm run mock:check`).
- Never use, modify, lock or consume recovery codes of the five permanent Admin accounts.
- No commit, push, deployment or production mutation without explicit owner approval. No subagents
  or automated E2E unless the owner authorizes them.
