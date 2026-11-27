# Icon

91 stroke icons (24px grid, 1.8 stroke) drawn with CSS masks, so they take `currentColor`.

## Usage

Default 18px; `sm` 14px; `lg` 22px. Decorative by default (`aria-hidden`); pass `label` when the icon is the only content. Arrows and chevrons flip in RTL (add class `flip`). Platform glyphs (ig, fb, xx, tg) are simplified — use official brand assets in production.

## Props

| Prop | Values |
|---|---|
| `name` | see grid |
| `size` | `sm` · default · `lg` |
| `label` | accessible name |

## Consumer provides

React 18 on `window.React`/`ReactDOM`, `tokens.css`, `components/bundle.css` and the Google fonts listed in the README. Set `data-theme="dark"` or `"light"` on `<html>`.
