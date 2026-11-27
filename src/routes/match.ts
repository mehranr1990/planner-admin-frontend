import { ROUTES } from './registry';
import type { MatchedRoute, RouteMeta } from './types';

interface Compiled {
  meta: RouteMeta;
  re: RegExp;
  keys: string[];
  /** Static routes win over dynamic ones (e.g. /users/bulk before /users/[userId]). */
  dynamic: number;
}

const compiled: Compiled[] = ROUTES.map((meta) => ({
  meta,
  re: new RegExp('^' + meta.path.replace(/\[(\w+)\]/g, '([^/]+)') + '$'),
  keys: (meta.path.match(/\[(\w+)\]/g) ?? []).map((k) => k.slice(1, -1)),
  dynamic: (meta.path.match(/\[/g) ?? []).length,
})).sort((a, b) => a.dynamic - b.dynamic);

export function normalizePath(path: string): string {
  const p = path.split('?')[0].split('#')[0].replace(/\/+$/, '');
  return p === '' ? '/' : p;
}

export function matchRoute(rawPath: string): MatchedRoute | null {
  const path = normalizePath(rawPath);
  for (const c of compiled) {
    const m = path.match(c.re);
    if (!m) continue;
    const params: Record<string, string> = {};
    c.keys.forEach((k, i) => {
      try {
        params[k] = decodeURIComponent(m[i + 1]);
      } catch {
        params[k] = m[i + 1];
      }
    });
    return { meta: c.meta, params, path };
  }
  return null;
}

export function routeByPath(path: string): RouteMeta | undefined {
  return ROUTES.find((r) => r.path === path);
}
