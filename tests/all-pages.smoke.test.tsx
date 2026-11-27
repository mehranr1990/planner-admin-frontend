import { render, screen, waitFor } from '@testing-library/react';
import { Suspense } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { mockDb } from '@/api/mock/db';
import { mockTransport } from '@/api/mock/transport';
import { liveTransport } from '@/api/live';
import { PageProvider } from '@/components/admin/page';
import { makeQueryClient } from '@/core/data';
import { ROUTES } from '@/routes/registry';
import { Providers } from '@/shell/Providers';
import { PAGES } from '@/views/registry';
import { resetMock, signInMock } from './utils';
import { testNav } from './setup';
import { SCREEN_BINDINGS } from '@/api/screens';
import { useAuth } from '@/core/auth';

let paymentId = '';
function AuthReady() { return <span data-testid="auth-ready">{useAuth().status}</span>; }

function paramsFor(path: string): Record<string, string> {
  const db = mockDb();
  const shared = db.workspaces.filter((w) => w.type !== 'PERSONAL');
  const m: Record<string, string> = {
    userId: db.users[0].id,
    workspaceRef: shared[0].id,
    eventId: 'evt_920113',
    requestId: 'PRV-5121',
    jobId: 'job_77120',
    backupId: 'bkp_weekly_1121',
    ticketId: 'TCK-4811',
    caseId: 'MOD-1188',
    planId: 'pln_team',
    addOnId: 'add_storage100',
    subscriptionId: `sub_${shared[0].id.slice(0, 8)}`,
    invoiceId: 'INV-2026-01182',
    paymentId,
    flagKey: 'planner.gantt_view',
    key: 'tasks.max_attachments_per_task',
    id: path.includes('incidents') ? 'INC-0193' : path.includes('templates') ? 'tpl_3' : 'CMP-771',
  };
  const keys = (path.match(/\[(\w+)\]/g) ?? []).map((k) => k.slice(1, -1));
  return Object.fromEntries(keys.map((k) => [k, m[k]]));
}

function renderRoute(path: string, transport = mockTransport) {
  const meta = ROUTES.find((r) => r.path === path)!;
  const params = paramsFor(path);
  testNav.pathname = Object.entries(params).reduce((p, [k, v]) => p.replace(`[${k}]`, v), path);
  testNav.search = new URLSearchParams();
  const Page = PAGES[path];
  return render(
    <Providers transport={transport} client={makeQueryClient()}>
      <PageProvider value={{ meta, params }}>
        <Suspense fallback={<span>loading-page</span>}>
          <Page />
          <AuthReady />
        </Suspense>
      </PageProvider>
    </Providers>,
  );
}

const shellRoutes = ROUTES.filter((r) => !r.auth && r.mod !== 'system');

describe('every page renders in Mock mode', () => {
  beforeAll(async () => {
    resetMock();
    await signInMock('SUPER_ADMIN');
    paymentId = (await mockTransport.provisional.read<Array<{ id: string }>>('billing.payments'))[0].id;
  });

  it.each(shellRoutes.map((r) => r.path))('%s', async (path) => {
    const { unmount, container } = renderRoute(path);
    await waitFor(() => expect(container.querySelector('h1')).toBeTruthy(), { timeout: 5000 });
    await waitFor(() => expect(container.querySelector('[aria-busy="true"]')).toBeNull(), { timeout: 5000 });
    expect(screen.queryByText('The server could not load this page (500).')).toBeNull();
    expect(screen.queryByText('This admin page does not exist')).toBeNull();
    expect(screen.queryByText('Not connected yet')).toBeNull();
    unmount();
  });
  it.each(ROUTES.filter((route) => route.mod === 'system').map((route) => route.path))('system page %s renders', async (path) => {
    const { container, unmount } = renderRoute(path);
    await waitFor(() => expect(container.querySelector('h1')).toBeTruthy());
    unmount();
  });
});

describe('Live mode: pages without an approved contract show Not connected yet', () => {
  const liveAuthed = { ...liveTransport, auth: { ...liveTransport.auth, session: async () => ({ id: '00000000-0000-4000-8000-000000000001', role: 'SUPER_ADMIN' as const, expiresAt: new Date(Date.now() + 3600e3).toISOString() }) } };
  const na = shellRoutes.filter((r) => r.av === 'na' && !['/admin-operators'].includes(r.path));
  it.each(na.map((r) => r.path))('%s', async (path) => {
    const { unmount } = renderRoute(path, liveAuthed);
    const explanation = SCREEN_BINDINGS[path]?.notice ?? 'Not connected yet';
    expect(await screen.findByText(explanation, {}, { timeout: 5000 })).toBeTruthy();
    unmount();
  });
});

describe('every published Live module screen renders without Mock fallback on server denial', () => {
  const liveAuthed = { ...liveTransport, auth: { ...liveTransport.auth, session: async () => ({ id: '00000000-0000-4000-8000-000000000001', role: 'SUPER_ADMIN' as const, expiresAt: new Date(Date.now() + 3600e3).toISOString() }) } };
  it.each(Object.keys(SCREEN_BINDINGS))('%s preserves its frame and handles the server result', async (path) => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: { code: 'FORBIDDEN', requestId: 'local-denial' } }), { status: 403, headers: { 'content-type': 'application/json' } })));
    const { container, unmount } = renderRoute(path, liveAuthed);
    try {
      await waitFor(() => expect(screen.getByTestId('auth-ready').textContent).toBe('authenticated'));
      await waitFor(() => expect(container.querySelector('[aria-busy="true"]')).toBeNull());
      expect(container.querySelector('h1')).toBeTruthy();
      expect(screen.queryByText('Atlas Studio')).toBeNull();
      expect(screen.queryByText('Server confirmed')).toBeNull();
    } finally { unmount(); vi.unstubAllGlobals(); }
  });
});
