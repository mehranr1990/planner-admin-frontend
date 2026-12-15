import { describe, expect, it } from 'vitest';
import { matchRoute } from './match';
import { MODULES } from './modules';
import { ROUTES } from './registry';
import { SCREEN_BINDINGS } from '@/api/screens';
import { isBackendPermission } from '@/lib/permissions';

describe('route registry', () => {
  it('contains the 112 spec routes, 2 engagement catalog routes and 3 system screens', () => {
    expect(ROUTES.filter((r) => r.mod !== 'system')).toHaveLength(114);
    expect(ROUTES.filter((r) => r.mod === 'system')).toHaveLength(3);
    expect(new Set(ROUTES.map((r) => r.path)).size).toBe(ROUTES.length);
  });

  it('covers all 22 modules plus account/operators', () => {
    const mods = new Set(ROUTES.map((r) => r.mod));
    for (const k of Object.keys(MODULES)) expect(mods.has(k as never)).toBe(true);
  });

  it('every module tab points to a registered route', () => {
    for (const m of Object.values(MODULES)) for (const [, href] of m.tabs ?? []) expect(ROUTES.some((r) => r.path === href)).toBe(true);
  });

  it('matches static routes before dynamic ones and extracts params', () => {
    expect(matchRoute('/users/bulk')?.meta.path).toBe('/users/bulk');
    const m = matchRoute('/users/0b7f8a9c-1111-4222-8333-444455556666');
    expect(m?.meta.path).toBe('/users/[userId]');
    expect(m?.params.userId).toBe('0b7f8a9c-1111-4222-8333-444455556666');
    expect(matchRoute('/workspaces/abc/members')?.meta.path).toBe('/workspaces/[workspaceRef]/members');
    expect(matchRoute('/plans/add-ons')?.meta.path).toBe('/plans/add-ons');
    expect(matchRoute('/plans/add-ons/add_1')?.meta.path).toBe('/plans/add-ons/[addOnId]');
    expect(matchRoute('/operations/health/incidents/INC-1')?.params.id).toBe('INC-1');
  });

  it('normalizes trailing slashes and query strings; unknown paths are 404', () => {
    expect(matchRoute('/dashboard/')?.meta.path).toBe('/dashboard');
    expect(matchRoute('/users?status=ACTIVE')?.meta.path).toBe('/users');
    expect(matchRoute('/nope')).toBeNull();
  });

  it('never exposes a Guest or impersonation route', () => {
    expect(ROUTES.some((r) => /guest|impersonat|test-mode|experiment/i.test(r.path))).toBe(false);
  });

  it('published P2–P7 bindings mark supported operations connected, with explicit prototype limits', () => {
    const later = ROUTES.filter((r) => r.mod !== 'system' && !['account', 'operators', 'dashboard', 'users', 'workspaces', 'memberships'].includes(r.mod));
    for (const r of later) {
      const binding = SCREEN_BINDINGS[r.path];
      expect(binding, r.path).toBeDefined();
      expect(r.av, r.path).toBe(binding.reads.length || binding.actions.length ? 'partial' : 'na');
    }
    for (const route of ROUTES) if (route.perm) expect(isBackendPermission(route.perm), route.path).toBe(true);
  });
});

describe('implementation completeness', () => {
  it('every registered route (112 spec routes + system) has a page component', async () => {
    const { PAGES } = await import('@/views/registry');
    const missing = ROUTES.filter((r) => !PAGES[r.path]).map((r) => r.path);
    expect(missing).toEqual([]);
  });
});
