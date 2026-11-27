# StatCard

KPI tile: icon, big number, label and change.

## Usage

Numbers use tabular figures and stay LTR in RTL layouts. Show the period in the label.

## Props

| Prop | Values |
|---|---|
| `value`, `label` | required |
| `delta` | change text |
| `trend` | `up` (default) · `down` · `flat` |
| `icon` | icon name |

## Consumer provides

React 18 on `window.React`/`ReactDOM`, `tokens.css`, `components/bundle.css` and the Google fonts listed in the README. Set `data-theme="dark"` or `"light"` on `<html>`.
