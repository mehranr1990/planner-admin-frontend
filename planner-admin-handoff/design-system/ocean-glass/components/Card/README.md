# Card

Container for a titled block of content.

## Usage

Cards sit on `bg`; nested rows use `surface2`. No shadows on cards — only borders.

## Props

| Prop | Values |
|---|---|
| `title`, `subtitle` | header |
| `actions` | node(s) at header end |
| `padding` | px, default 18 |

## Consumer provides

React 18 on `window.React`/`ReactDOM`, `tokens.css`, `components/bundle.css` and the Google fonts listed in the README. Set `data-theme="dark"` or `"light"` on `<html>`.
