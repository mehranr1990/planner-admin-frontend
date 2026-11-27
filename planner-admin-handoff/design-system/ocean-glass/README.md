# Ocean Glass

A dark-first, re-brandable design system for data-heavy SaaS dashboards: calm deep-teal surfaces, one confident accent, clear states, and full RTL support. It was extracted from the client app of an AI SEO platform and generalised for other products.

## Principles

1. **Quiet surfaces, one accent.** Dashboards are read for hours. Surfaces stay low-contrast and deep (`bg` → `surface` → `surface2`); colour is reserved for `primary` actions, selection and status.
2. **Borders, not shadows.** Cards are separated by a 1px `border`. Shadows (`shadow2`) only lift things that float: drawers, modals, menus, the floating sidebar.
3. **Every state is designed.** Each screen exposes list, detail, empty, loading, error, disconnected, permission-denied and limit-reached states (see Patterns).
4. **Honest data.** Estimates are labelled, sources are named ("Source: Search Console"), and colour never carries meaning alone — every status has a word.
5. **Direction-agnostic.** Layouts use logical properties, so Arabic/Persian RTL is a `dir` switch, not a redesign.

## Content fundamentals

- **Voice:** plain, specific, calm. Short sentences. No hype, no exclamation marks, no promises of outcomes.
- **Buttons are verbs that say what happens:** “Create refresh task”, “Save & enable”, “Reconnect” — not “Submit” or “OK”.
- **Errors** say what happened, what is safe, and the next step: “Application password was revoked. Publishing is paused; drafts are kept. Reconnect.”
- **Case:** sentence case everywhere; uppercase only in `overline` group labels.
- **Numbers:** tabular figures (`num` class), units and period always shown (“Clicks (28d)”). In RTL text, numbers, prices, URLs and codes sit in `dir="ltr"` spans.
- **Undecided values** are shown literally as `[TBD]` rather than invented.

## Visual foundations

**Colour.** Two themes share token names; `dark` is the default for apps, `light` is fully specified. Rebrand by swapping only `primary`, `onPrimary`, `primarySoft`, `primaryLine`, `accent` and `accentText`; keep the semantic set (`ok`, `warn`, `dng`, `info` and their `Soft` backgrounds) and the surface/text ramps unchanged so contrast stays valid. Text pairs meet WCAG AA in both themes (e.g. `muted` on `surface2`: 6.1:1 dark, 5.8:1 light; `onPrimary` on `primary`: 8.7:1 dark, 5.0:1 light). `faint` is below 4.5:1 and is only for disabled text and placeholders. Charts use `c1`–`c4` in order, `c3` for AI-generated series, and `cfill` for areas.

**Type.** `display` (Sora) for page and section titles and big numbers; `ui` (Inter) for everything else; `mono` (JetBrains Mono) for IDs, keys, URLs and DNS records; `arabic` (IBM Plex Sans Arabic, Vazirmatn fallback) switches in automatically under `[dir=rtl]`, one pixel larger with taller lines and no letter-spacing or italics.

**Space & shape.** A 4px base (`space-1` … `space-8`). Radii: `r-md` 12px for controls, `r-lg` 16px for cards, `r-xl` 24px for drawers and modals, `r-pill` for tags, chips and switches. Touch targets are at least 44px on tablet and phone.

**Motion.** 160–240ms with an ease-out curve (`cubic-bezier(.16,1,.3,1)`) for drawers and toasts; skeleton shimmer 1.4s. Everything stops under `prefers-reduced-motion`.

**Layering.** `z-sticky` top bar → `z-menu` → `z-overlay` (scrim, drawer, modal) → `z-toast`.

## Iconography

91 single-weight stroke icons (24px grid, 1.8 stroke, round caps) drawn as CSS masks, so they inherit `currentColor`: `<span class="ic i-search"></span>` or `<Icon name="search" />`. 18px default, 14px (`sm`) inside buttons and tags, 22px (`lg`) in empty states. Arrows and chevrons get the `flip` class to mirror in RTL. Social glyphs (`ig`, `fb`, `xx`, `tg`) are simplified placeholders; use each platform's official assets in production. No emoji in UI.

## Logo

This system ships no logo. The product using it supplies its own mark and wordmark; until then, set the product name in `display` at 600 weight.

## Using it

1. Load `tokens.css`, then `components/bundle.css`, and the Google fonts: Inter, Sora, JetBrains Mono, IBM Plex Sans Arabic.
2. Set `<html data-theme="dark">` (or `light`), and `dir="rtl" lang="ar"` for Arabic.
3. Use the React components from `window.OceanGlass` (React 18), or the plain CSS classes they render (`btn`, `seg`, `tabs`, `in`, `fl`, `sw`, `chk`, `tag`, `chip`, `card`, `kpi`, `tbl`, `bar`, `drawer`, `modal`, `toast`, `skel`, `empty`, `side`, `nav`) in any framework.
4. To rebrand, override the six brand tokens listed under Colour for both themes — nothing else.

See **Patterns** for the app shell, state library, responsive and RTL rules.
