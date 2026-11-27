# Patterns

## App shell

```
┌ Sidebar (248, floating, r 22) ┐ ┌ main ───────────────────────────────┐
│ workspace switcher            │ │ PageHeader: breadcrumb · title ·     │
│ GROUP LABEL                   │ │   mode · theme · notifications · AI  │
│ ▸ nav item        [badge]     │ │ Tabs (third level)                   │
│ ▸ nav item (active)           │ │ Alert (optional, page-level)         │
│   ▸ sub item                  │ │ StatCards row (2–4)                  │
│ GROUP LABEL …                 │ │ Cards / DataTable                    │
└───────────────────────────────┘ └──────────────────────────────────────┘
                     Drawer / AI panel slide in from the inline-end edge
```

- Shell padding `space-4`, gap `space-4`; the main column flexes, the sidebar is fixed width.
- Sidebar: at most two levels; groups like Workspace · Intelligence · Content · Performance · Configure.
- Details and configuration open in a **Drawer**, not a new page; **Modal** only for irreversible confirmations.
- An assistant panel (460px) uses the Drawer pattern and receives the current page as context.

## State library

Every module designs these states. Use the listed components.

| State | Component(s) | Rule |
|---|---|---|
| Loading (first load) | Skeleton | Same shape as the content |
| Processing (long job) | ProgressBar + Badge `info` | Show step and allow cancel |
| Empty | EmptyState | Why it's empty + next action |
| Healthy-empty | EmptyState, success icon | “All important pages are indexed” |
| Error | Alert `danger` | What happened, what is safe, next step |
| Disconnected | EmptyState with Reconnect | Name the missing data source |
| Permission denied | Alert `warning` with lock icon | Name the permission and who can grant it |
| Limit reached | Card with meter + options | Nothing already approved is affected |
| Success | Toast | One at a time, 3s, Undo when reversible |
| Partial | Badge `warning` | “2 of 3 succeeded” + retry failed |
| Waiting for user | Badge `warning` + inbox entry | “Waiting for you” |

## Simple / Advanced

Products can offer two experience levels with a SegmentedControl in the PageHeader. Advanced reveals extra tabs, columns and settings. Nothing is disabled in Simple — it is hidden, and its URL stays reachable.

## Responsive

| Width | Navigation | Overlays | KPI grid | Tables |
|---|---|---|---|---|
| ≥ 1280 | Sidebar 248 | Drawer 420–480 | 4 columns | Scroll in card |
| 1024–1279 | Sidebar collapsed (rail) | Drawer | 4 | Scroll |
| 768–1023 | Rail | Full-height sheet | 2 | Scroll, sticky first column |
| < 768 | Bottom tab bar (5 items) | Full-screen sheet | 1–2 | Stacked cards |

## RTL (Arabic, Persian, Hebrew)

- Set `dir="rtl"` and `lang` on `<html>`; the components use logical properties, so drawers open from the left and switches mirror automatically.
- **Mirror:** navigation order, chevrons and arrows (`flip`), breadcrumbs, progress direction.
- **Don't mirror:** logos, media controls, numbers, code, URLs, Latin brand names. Proposed: keep chart time axes left → right.
- Wrap numbers, prices, percentages, URLs and keys in `dir="ltr"`; use `dir="auto"` for user-generated titles.
- The `arabic` family (IBM Plex Sans Arabic → Vazirmatn) applies under `[dir=rtl]`; Vazirmatn also covers Persian.

## Rebranding a product

Change only these tokens, in both themes: `primary`, `onPrimary`, `primarySoft` (primary at 10–14% alpha), `primaryLine` (40–45% alpha), `accent`, `accentText`. Check `onPrimary` on `primary` ≥ 4.5:1 and `accentText` on `surface` ≥ 4.5:1. Optionally swap the `display` family. Everything else stays.
