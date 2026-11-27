# Button

Use one primary per view; verbs say what happens ("Create refresh task").

## Usage

Buttons trigger an action; links navigate.

## Props

| Prop | Values |
|---|---|
| `variant` | `primary` · `secondary` (default) · `ghost` · `danger` |
| `size` | `sm` (30px) · default (38px) · `lg` |
| `icon` | icon name from the Icon set |
| `iconOnly` | hides children — always pass `aria-label` |
| `loading` | disables and swaps the icon to refresh |

## Consumer provides

React 18 on `window.React`/`ReactDOM`, `tokens.css`, `components/bundle.css` and the Google fonts listed in the README. Set `data-theme="dark"` or `"light"` on `<html>`.
