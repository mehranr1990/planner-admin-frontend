# Sidebar

Floating app sidebar: grouped navigation with badges and a collapsed (mini) mode.

## Usage

Desktop ≥1280: 248px; tablet: collapsed rail; phone: bottom tab bar instead. Max two levels; third level is Tabs.

## Props

| Prop | Values |
|---|---|
| `groups` | `{label, items:[{value,label,icon,badge?}]}` |
| `active`, `onNavigate` | |
| `collapsed` | mini rail |
| `header`, `footer` | slots (workspace switcher, user) |

## Consumer provides

React 18 on `window.React`/`ReactDOM`, `tokens.css`, `components/bundle.css` and the Google fonts listed in the README. Set `data-theme="dark"` or `"light"` on `<html>`.
