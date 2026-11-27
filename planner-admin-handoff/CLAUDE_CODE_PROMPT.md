# Prompt to paste into Claude Code (VS Code)

Put the `planner-admin-handoff/` folder at the root of your frontend workspace (or next to it), then paste the text below.

---

I'm attaching `planner-admin-handoff/`. Build the independent **Mehran Planner Platform Admin** frontend (`planner-admin`) from it.

Read these first, completely, in this order:
1. `planner-admin-handoff/HANDOFF.md`
2. `planner-admin-handoff/spec/PLATFORM_ADMIN_FRONTEND_SPEC.md`
3. `planner-admin-handoff/design-system/ocean-glass/START-HERE.md`, `README.md`, `Patterns.md`, `components/index.d.ts`
4. `planner-admin-handoff/spec/COVERAGE.md`

Then open `planner-admin-handoff/prototype/index.html` (and read `prototype-src/`) as the approved visual and interaction reference for every page.

Rules:
- Ocean Glass is the approved design system. Use its tokens and components exactly; do not invent new colors, radii, fonts or a new design system. Port `components/bundle.js` to typed components with the same markup/class names, and port `prototype-src/admin.css`.
- The spec defines functionality; the prototype defines layout, copy and states; the live OpenAPI defines real endpoints. Never invent endpoints or fake successful mutations, metrics or money. Missing APIs → “Not connected yet”, action disabled, gap logged.
- Use the existing repo tooling and conventions if a frontend repo already exists. If there is none, propose a stack (e.g. React + TypeScript + Vite + React Router + TanStack Query + OpenAPI-generated client + Zod) and wait for my approval before scaffolding.
- Do not modify the ordinary Planner client. Do not implement or change the backend.
- English + Persian (RTL), dark + light, Jalali display for Persian, per-currency money, full state matrix, permission gate + server 403 handling, responsive behaviour — as described in HANDOFF.md.
- Do not ship the prototype's Design review bar or synthetic data.
- No subagents, no E2E tests, no git commit/push/deploy without my explicit approval.

Work in the stages F0 → F7 from HANDOFF.md §10. Start with F0 only:
1. Inspect the current repo and the live backend OpenAPI; report what exists and the contract availability per module.
2. Give me a short plan for F0 and wait for my OK.
3. After each stage: run typecheck, lint, build and unit/component tests, update `docs/platform-admin-frontend-progress.md` and the checklist in `spec/COVERAGE.md`, and report factual results before continuing.
