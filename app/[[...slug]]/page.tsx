/**
 * Every admin URL (spec §1.5 / §4 routes) resolves here; the client router in
 * the root layout (src/shell/AdminApp) renders the matching page so the shell
 * persists across navigations. This segment intentionally renders nothing.
 */
export default function CatchAll() {
  return null;
}
