import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ApiFailure, failureFromResponse, kindForStatus, parseRetryAfter } from './errors';
import { SCREEN_BINDINGS, screenOperations } from './screens';

describe('failure classification', () => {
  it('maps HTTP statuses to the state matrix', () => {
    expect(kindForStatus(401)).toBe('unauthorized');
    expect(kindForStatus(403)).toBe('forbidden');
    expect(kindForStatus(404)).toBe('not_found');
    expect(kindForStatus(409)).toBe('conflict');
    expect(kindForStatus(412)).toBe('conflict');
    expect(kindForStatus(422)).toBe('validation');
    expect(kindForStatus(400)).toBe('validation');
    expect(kindForStatus(429)).toBe('rate_limited');
    expect(kindForStatus(503)).toBe('maintenance');
    expect(kindForStatus(500)).toBe('server');
  });

  it('parses the backend ApiError envelope and Retry-After', () => {
    const f = failureFromResponse(
      429,
      { error: { code: 'RATE_LIMITED', message: 'slow down', requestId: 'r-1', details: [{ path: 'reason', code: 'too_small' }] } },
      new Headers({ 'retry-after': '38' }),
    );
    expect(f).toBeInstanceOf(ApiFailure);
    expect(f.kind).toBe('rate_limited');
    expect(f.requestId).toBe('r-1');
    expect(f.retryAfter).toBe(38);
    expect(f.details).toEqual([{ path: 'reason', code: 'too_small' }]);
    expect(parseRetryAfter(null)).toBeUndefined();
  });
});

/**
 * Contract check: every path the live transport calls must exist, with the
 * same method, in the approved OpenAPI subset (openapi/admin.json, synced
 * from the backend's committed snapshot). Prevents invented endpoints.
 */
describe('live transport ↔ OpenAPI contract', () => {
  const spec = JSON.parse(readFileSync(join(process.cwd(), 'openapi/admin.json'), 'utf8')) as { paths: Record<string, Record<string, unknown>> };
  const src = readFileSync(join(process.cwd(), 'src/api/live.ts'), 'utf8');
  const calls = [...src.matchAll(/client\.(GET|POST|PATCH|PUT|DELETE)\('([^']+)'/g)].map((m) => [m[1].toLowerCase(), m[2]] as const);

  it('uses only operations that exist in the approved contract', () => {
    expect(calls.length).toBeGreaterThan(30);
    for (const [method, path] of calls) {
      expect(spec.paths[path], `${method} ${path}`).toBeDefined();
      expect(spec.paths[path][method], `${method} ${path}`).toBeDefined();
    }
  });

  it('covers every approved admin operation', () => {
    const used = new Set(calls.map(([m, p]) => `${m} ${p}`));
    for (const binding of Object.values(SCREEN_BINDINGS)) {
      const { reads, actions } = screenOperations(binding);
      for (const op of [...reads, ...actions]) used.add(`${op.method.toLowerCase()} ${op.path}`);
    }
    const all = Object.entries(spec.paths).flatMap(([p, ops]) => Object.keys(ops).filter((m) => ['get', 'post', 'patch', 'put', 'delete'].includes(m)).map((m) => `${m} ${p}`));
    expect(all.filter((op) => !used.has(op))).toEqual([]);
  });

  it('no source file outside the transport issues raw fetch calls to the API', () => {
    const offenders: string[] = [];
    const walk = (d: string) => {
      for (const f of readdirSync(d)) {
        const p = join(d, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(f) && !f.endsWith('.test.ts') && !f.endsWith('.test.tsx') && !p.includes(`${join('src', 'api')}`)) {
          if (/\bfetch\(|['"`]\/api\/v1\//.test(readFileSync(p, 'utf8'))) offenders.push(p);
        }
      }
    };
    walk(join(process.cwd(), 'src'));
    expect(offenders).toEqual([]);
  });

  it('never stores tokens or credentials in web storage', () => {
    const files = ['src/api/live.ts', 'src/core/auth.tsx', 'src/lib/prefs.ts', 'src/views/auth.tsx'];
    for (const f of files) expect(readFileSync(join(process.cwd(), f), 'utf8')).not.toMatch(/localStorage\.setItem\([^)]*(token|password|secret|code)/i);
  });
});
