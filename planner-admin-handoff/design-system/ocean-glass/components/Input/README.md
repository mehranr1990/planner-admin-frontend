# Input

Text input and textarea.

## Usage

Use `mono` for URLs, keys and codes (forces `dir="ltr"` inside RTL). Always inside a Field or with `aria-label`.

## Props

| Prop | Values |
|---|---|
| `mono` | monospace + LTR |
| `multiline` | renders a textarea |
| other | native input props |

## Consumer provides

React 18 on `window.React`/`ReactDOM`, `tokens.css`, `components/bundle.css` and the Google fonts listed in the README. Set `data-theme="dark"` or `"light"` on `<html>`.
