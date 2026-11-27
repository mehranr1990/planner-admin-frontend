# Field

Label + control + help or error text, wired for accessibility.

## Usage

Wrap every Input, Select or textarea. The error replaces the help text and sets `aria-invalid`.

## Props

| Prop | Values |
|---|---|
| `label` | required |
| `help` | helper text |
| `error` | error text (turns the field red) |
| children | exactly one control |

## Consumer provides

React 18 on `window.React`/`ReactDOM`, `tokens.css`, `components/bundle.css` and the Google fonts listed in the README. Set `data-theme="dark"` or `"light"` on `<html>`.
