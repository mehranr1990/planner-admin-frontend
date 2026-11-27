# Drawer

Side panel for details, configuration and the AI assistant.

## Usage

Opens from the inline-end edge (left in RTL); Esc and scrim close it; focus is trapped and returned. The parent needs `position: relative` (or use a fixed full-screen host).

## Props

| Prop | Values |
|---|---|
| `open`, `onClose`, `title` | |
| `footer` | buttons |

## Consumer provides

React 18 on `window.React`/`ReactDOM`, `tokens.css`, `components/bundle.css` and the Google fonts listed in the README. Set `data-theme="dark"` or `"light"` on `<html>`.
