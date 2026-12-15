import { readFileSync } from 'node:fs';
import ts from 'typescript';

/** Evaluate only the local declarative bindings; the generated client is replaced by a lookup. */
export function integrationData() {
  const catalog = JSON.parse(readFileSync('src/api/catalog.json', 'utf8'));
  const source = readFileSync('src/api/screens.ts', 'utf8');
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const screenExports = {};
  const lookup = (method, relative) => {
    const op = catalog.operations.find((o) => o.method === method && o.path === `/api/v1/admin/${relative}`);
    if (!op) throw new Error(`Unapproved binding ${method} ${relative}`);
    return op;
  };
  new Function('require', 'exports', output)((name) => {
    if (name !== './contracts') throw new Error(`Unexpected binding dependency ${name}`);
    return { operationFor: lookup };
  }, screenExports);
  const bindings = screenExports.SCREEN_BINDINGS;
  const sourceRoutes = readFileSync('src/routes/registry.ts', 'utf8');
  const routes = [...sourceRoutes.matchAll(/\{ path: "([^"]+)", mod: "([^"]+)", title: "([^"]+)"[^\n]*?av: "([^"]+)"/g)].map((m) => ({
    path: m[1],
    mod: m[2],
    title: m[3],
    av: bindings[m[1]] && (bindings[m[1]].reads.length || bindings[m[1]].actions.length) ? 'partial' : m[4],
  }));
  const operationScreens = new Map(catalog.operations.map((o) => [o.id, new Set()]));
  for (const [route, binding] of Object.entries(bindings)) {
    if (!routes.some((r) => r.path === route)) throw new Error(`Missing UI route ${route}`);
    for (const entry of [...binding.reads, ...binding.actions]) {
      const [method, path] = entry.split(' ');
      operationScreens.get(lookup(method, path).id).add(route);
    }
  }
  const oldRoutes = (op) => {
    const path = op.path.replace('/api/v1/admin/', '');
    if (path === 'session') return ['/account/profile', '/account/security'];
    if (path.startsWith('auth/')) {
      if (path.includes('sign-in')) return ['/auth/sign-in'];
      if (path.includes('two-factor/enable')) return ['/auth/mfa/enroll'];
      if (path.includes('two-factor/verify')) return ['/auth/mfa/enroll', '/auth/mfa/challenge'];
      return ['/account/sessions'];
    }
    if (path.startsWith('dashboard')) return ['/dashboard'];
    if (path.startsWith('users/bulk/')) return ['/users/bulk'];
    if (path === 'users') return ['/users', '/security/sessions', '/workspaces/new'];
    if (path === 'users/{id}/memberships') return ['/users/[userId]', '/memberships'];
    if (path.startsWith('users/{id}')) return ['/users/[userId]'];
    if (path === 'workspaces/retention-policies') return ['/workspaces/new', '/privacy/policies'];
    if (path === 'workspaces' && op.method === 'POST') return ['/workspaces/new'];
    if (path === 'workspaces') return ['/workspaces', '/memberships'];
    if (path.includes('/invitations')) return ['/workspaces/[workspaceRef]/invitations', '/memberships/invitations'];
    if (path.includes('/memberships'))
      return [
        '/workspaces/[workspaceRef]/members',
        '/memberships',
        ...(op.method === 'GET' ? ['/workspaces/[workspaceRef]/transfer'] : []),
      ];
    if (path.includes('/owner-transfers')) return ['/workspaces/[workspaceRef]/transfer'];
    if (path.startsWith('workspaces/{id}')) return ['/workspaces/[workspaceRef]'];
    return [];
  };
  const existing = readFileSync('src/api/live.ts', 'utf8');
  for (const match of existing.matchAll(/client\.(GET|POST|PATCH|PUT|DELETE)\('([^']+)'/g)) {
    const op = catalog.operations.find((o) => o.method === match[1] && o.path === match[2]);
    if (!op) throw new Error(`Unapproved adapter ${match[1]} ${match[2]}`);
    for (const route of oldRoutes(op)) operationScreens.get(op.id).add(route);
  }
  for (const op of catalog.operations) if (!operationScreens.get(op.id).size) throw new Error(`Unmapped operation ${op.id}`);
  return { catalog, bindings, routes, operationScreens };
}
