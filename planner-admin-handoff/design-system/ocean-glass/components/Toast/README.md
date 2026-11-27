# Toast

Short confirmation after an action, bottom-centre, auto-dismiss after 3s.

## Usage

One at a time; `role="status"`. Offer Undo instead of a confirm dialog for reversible actions. Always dark.

## Props

| Prop | Values |
|---|---|
| `inline` | static (for docs) |
| `tone` | `danger` |
| `onUndo` | shows Undo |

## Consumer provides

React 18 on `window.React`/`ReactDOM`, `tokens.css`, `components/bundle.css` and the Google fonts listed in the README. Set `data-theme="dark"` or `"light"` on `<html>`.
