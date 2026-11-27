# Ocean Glass — handoff for a new chat

This folder is a complete, re-brandable dashboard design system. It was extracted from the client app of an AI SEO platform. Give this whole folder (or the zip) to Claude in a new chat, together with your project files.

## What's inside

| File | What it is |
|---|---|
| `README.md` | Brand book: principles, content rules, colour, type, spacing, icons, how to use it |
| `Patterns.md` | App shell, state library, Simple/Advanced, responsive breakpoints, RTL rules, rebranding steps |
| `tokens.json` | Source of truth for all tokens (2 themes: dark first, light) |
| `tokens.css` | The same tokens as CSS variables; switch with `<html data-theme="dark|light">` |
| `components/bundle.css` | Component styles and 91 mask icons (plain CSS classes, framework-agnostic) |
| `components/bundle.js` | 24 React 18 components on `window.OceanGlass` (no build step) |
| `components/index.d.ts` | Props for every component |
| `components/<Name>/README.md` | Guidelines per component |
| `components/<Name>/preview.html` | Example usage per component. These run inside the design-system viewer, which preloads the CSS, React and the bundle. On their own, use them as code examples. |
| `demo.html` | A standalone page with sidebar, header, KPIs, table, drawer and toast, plus EN/AR and dark/light switches. Open it in a browser; it needs internet for React and the fonts. |

Online version (for your account only, unless you share it): https://claude.ai/artifact/Bwe8o6twj8cnuH1XjiqdxE

## Prompt to paste in the new chat

> I'm attaching my project and the **Ocean Glass** design system (folder `ocean-glass/`). Read `ocean-glass/START-HERE.md`, `README.md` and `Patterns.md` first. Then restyle and rebuild my app's dashboard/UI with this design system:
> - Use the tokens from `tokens.css` / `tokens.json`. Don't hard-code colours, radii or fonts.
> - Reuse the components. If my project is React, port `components/bundle.js` into proper components. Otherwise, use the CSS classes from `components/bundle.css`.
> - Follow the app shell, state library, responsive and RTL rules in `Patterns.md`.
> - Brand: replace only `primary`, `onPrimary`, `primarySoft`, `primaryLine`, `accent` and `accentText` with my brand colour **[your colour]**, in both themes, and check contrast.
> - Dark theme is the default; light must also work.
> - Ask me before changing business logic, APIs or routes. This is a UI/design change.

## Notes for the implementer

- **React projects:** `bundle.js` uses `React.createElement` and globals. In a bundled app, port each component to a module file. The markup and class names stay the same, and the CSS works unchanged.
- **Non-React projects (Vue, Angular, server-rendered HTML):** use the class names from `bundle.css`:
  - Controls: `btn` (with `p` / `g` / `d` / `sm` / `lg` / `ic-only`), `seg`, `tabs`, `in`, `fl`, `help`, `sw`, `chk`, `chip`
  - Data display: `tag` (with `ok` / `warn` / `dng` / `info` / `ai`), `card`, `kpi`, `tbl` inside `tw`, `bar`
  - Overlays and feedback: `drawer`, `modal`, `scrim`, `toast`, `skel`, `empty`
  - Navigation: `side`, `nav`, `gl`
  - Icons: `ic i-<name>`
- **Positioning:** drawers, modals, scrims and toasts are `position: absolute`. Put them inside a container with `position: relative`, or change them to `fixed` in your app.
- **Fonts:** Inter, Sora, JetBrains Mono and IBM Plex Sans Arabic come from Google Fonts. Self-host them if needed.
- **Brand-neutral:** there is no logo; the product supplies its own.
- **Status:** this is a design deliverable. No formal testing (visual regression, accessibility audit) has been done.
