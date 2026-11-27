# DataTable

Data table in a card with horizontal scroll, row selection and an empty state.

## Usage

Under 768px turn rows into stacked cards. Keep row actions visible (no hover-only actions).

## Props

| Prop | Values |
|---|---|
| `columns` | `{key,label,numeric?,render?}` |
| `rows` | objects with `id` |
| `selectedId`, `onRowClick` | selection |
| `emptyTitle`, `emptyText` | empty state |

## Consumer provides

React 18 on `window.React`/`ReactDOM`, `tokens.css`, `components/bundle.css` and the Google fonts listed in the README. Set `data-theme="dark"` or `"light"` on `<html>`.
