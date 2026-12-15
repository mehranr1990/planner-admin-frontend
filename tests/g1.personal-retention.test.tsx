import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { liveTransport } from '@/api/live';
import { mockTransport } from '@/api/mock/transport';
import { emitRealmReset } from '@/api/events';
import { operationFor, resolveSchema } from '@/api/contracts';
import { requestIssues } from '@/api/request';
import { PersonalRetentionPolicyCard } from '@/views/personal-retention';
import { renderPage, resetMock, signInMock } from './utils';

beforeEach(() => {
  resetMock();
  emitRealmReset();
});
afterEach(() => vi.unstubAllGlobals());

const personal = {
  version: 'personal-erasure-v1',
  applicableContexts: ['PERSONAL'],
  marketScope: 'OWNER_APPROVED_PERSONAL',
  accountDeletionGraceDays: 7,
  backupExpiryMaximumDays: 30,
  retentionAcknowledgementRequired: true,
  automaticResourceDeletion: false,
  resourceRules: [{ resource: 'TASK', behavior: 'RECOVERABLE_DELETE', recoveryDays: 7 }],
};

describe('G-1 Personal retention policy', () => {
  it('publishes context as required and includes PERSONAL', () => {
    const op = operationFor('GET', 'workspaces/retention-policies');
    const context = op.parameters.find((p) => p.name === 'context')!;
    expect(context.required).toBe(true);
    expect(resolveSchema(context.schema).enum).toEqual(['TEAM', 'COMPANY', 'PERSONAL']);
    expect(requestIssues(op, { query: {} }).map((i) => i.path)).toContain('query.context');
  });

  it('live adapter requests context=PERSONAL and validates the Personal variant', async () => {
    const fetcher = vi.fn<(input: RequestInfo | URL) => Promise<Response>>(
      async () => new Response(JSON.stringify({ items: [personal] }), { headers: { 'content-type': 'application/json' } }),
    );
    vi.stubGlobal('fetch', fetcher);
    const out = await liveTransport.workspaces.retentionPolicies('PERSONAL');
    expect(out.items).toHaveLength(1);
    const url = new URL((fetcher.mock.calls[0][0] as unknown as Request).url);
    expect(url.pathname).toBe('/api/v1/admin/workspaces/retention-policies');
    expect(url.searchParams.get('context')).toBe('PERSONAL');
  });

  it('rejects a Personal payload that breaks the published fixed values', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ items: [{ ...personal, accountDeletionGraceDays: 30 }] }), { headers: { 'content-type': 'application/json' } })));
    await expect(liveTransport.workspaces.retentionPolicies('PERSONAL')).rejects.toMatchObject({ kind: 'server' });
  });

  it('shows the read-only policy to Super Admin without any edit control', async () => {
    await signInMock('SUPER_ADMIN');
    const read = vi.spyOn(mockTransport.workspaces, 'retentionPolicies');
    renderPage(<PersonalRetentionPolicyCard />, { routePath: '/privacy/policies' });
    expect(await screen.findByText('Personal retention policy')).toBeTruthy();
    expect(read).toHaveBeenCalledWith('PERSONAL', expect.anything());
    expect((await screen.findAllByText(/7 days/)).length).toBeGreaterThan(0);
    expect(screen.getByText(/30 days/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Edit|Save|Publish/ })).toBeNull();
  });

  it('roles without the Admin catalog capability see nothing and send no request', async () => {
    await signInMock('SUPPORT');
    const read = vi.spyOn(mockTransport.workspaces, 'retentionPolicies');
    renderPage(<PersonalRetentionPolicyCard />, { routePath: '/privacy/policies' });
    await waitFor(() => expect(screen.queryByText('Personal retention policy')).toBeNull());
    expect(read).not.toHaveBeenCalled();
  });
});
