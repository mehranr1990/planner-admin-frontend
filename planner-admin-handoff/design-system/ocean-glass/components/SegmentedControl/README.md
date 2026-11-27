# SegmentedControl

Switch between 2–5 mutually exclusive views or modes of the same content.

## Usage

Filters, Simple/Advanced, theme, preview states.

## Props

| Prop | Values |
|---|---|
| `options` | strings or `{value,label}` |
| `value`, `onChange` | controlled |
| `label` | group aria-label (required) |

## Consumer provides

React 18 on `window.React`/`ReactDOM`, `tokens.css`, `components/bundle.css` and the Google fonts listed in the README. Set `data-theme="dark"` or `"light"` on `<html>`.
