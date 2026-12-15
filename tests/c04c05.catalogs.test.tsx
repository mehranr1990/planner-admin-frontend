import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { liveTransport } from '@/api/live';
import { mockTransport, resetMockCatalogs } from '@/api/mock/transport';
import { emitRealmReset } from '@/api/events';
import type { ModerationReason, SupportCategory } from '@/api/types';
import { ServerResult } from '@/components/admin/contract-result';
import { PrefsProvider } from '@/core/prefs';
import { conflictMessage, initialValues, ModerationReasonsScreen, patchBody, SupportCategoriesScreen, validateValues } from '@/views/engagement-catalogs';
import { evidenceBlocked } from '@/views/live-screen';
import { operationFor } from '@/api/contracts';
import { render } from '@testing-library/react';
import { renderPage, resetMock, signInMock } from './utils';

beforeEach(() => {
  resetMock();
  resetMockCatalogs();
  emitRealmReset();
});
afterEach(() => vi.unstubAllGlobals());

const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
const id = '00000000-0000-4000-8000-0000000000a1';
const queueId = '00000000-0000-4000-8000-0000000000b1';
const category: SupportCategory = {
  id,
  key: 'account.access',
  name: 'Account access',
  description: null,
  translations: [{ locale: 'fa', name: 'دسترسی به حساب', description: null }],
  enabled: true,
  position: 10,
  archivedAt: null,
  revision: 4,
  createdAt: '2026-11-02T08:00:00.000Z',
  queueId,
};

describe('Support categories (C04)', () => {
  it('lists catalog state, keeps archived items visible and lets Super Admin create through the audited flow', async () => {
    const user = userEvent.setup();
    await signInMock('SUPER_ADMIN');
    const create = vi.spyOn(mockTransport.catalogs, 'createSupportCategory');
    renderPage(<SupportCategoriesScreen />, { routePath: '/support/categories' });
    expect((await screen.findAllByText('Old intake form')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Archived').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Inactive queue').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Disabled').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Create category' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox', { name: /Key/ }), 'Bad Key');
    await user.click(within(dialog).getByRole('button', { name: 'Create' }));
    expect(within(dialog).getAllByText(/Start with a lowercase letter/).length).toBeGreaterThan(0);
    expect(create).not.toHaveBeenCalled();

    await user.clear(within(dialog).getByRole('textbox', { name: /Key/ }));
    await user.type(within(dialog).getByRole('textbox', { name: /Key/ }), 'personal.finance');
    await user.selectOptions(within(dialog).getByRole('combobox', { name: /Queue/ }), 'General support');
    await user.type(within(dialog).getByRole('textbox', { name: /Default name/ }), 'Finance');
    await user.type(within(dialog).getByRole('textbox', { name: /Persian name/ }), 'مالی');
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Personal finance support launch');
    await user.click(within(dialog).getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    const [body, options] = create.mock.calls[0];
    expect(body).toMatchObject({ key: 'personal.finance', name: 'Finance', enabled: true, position: 0, reason: 'Personal finance support launch' });
    expect(body.translations).toEqual([{ locale: 'fa', name: 'مالی', description: null }]);
    expect(options.idempotencyKey).toBeTruthy();
    expect((await screen.findAllByText('Finance')).length).toBeGreaterThan(0);
  });

  it('Support can read the catalog but cannot configure it', async () => {
    await signInMock('SUPPORT');
    renderPage(<SupportCategoriesScreen />, { routePath: '/support/categories' });
    expect((await screen.findAllByText('Account access')).length).toBeGreaterThan(0);
    expect((screen.getByRole('button', { name: 'Create category' }) as HTMLButtonElement).disabled).toBe(true);
    for (const button of screen.getAllByRole('button', { name: 'Edit' })) expect((button as HTMLButtonElement).disabled).toBe(true);
  });

  it('edits resend the full current state with the server revision and surface a stale-revision conflict', async () => {
    const user = userEvent.setup();
    await signInMock('SUPER_ADMIN');
    const update = vi.spyOn(mockTransport.catalogs, 'updateSupportCategory');
    renderPage(<SupportCategoriesScreen />, { routePath: '/support/categories' });
    await screen.findAllByText('Account access');
    // Another operator changes the row after this page loaded it.
    const rows = await mockTransport.catalogs.supportCategories({ limit: 25 });
    const target = rows.items.find((x) => x.key === 'account.access')!;
    await mockTransport.catalogs.updateSupportCategory(target.id, { ...patchBody('support', initialValues(target), target, 'Concurrent edit'), revision: target.revision } as never, { idempotencyKey: 'other' });
    update.mockClear();

    const row = screen.getAllByText('Account access').map((x) => x.closest('tr')).find(Boolean)!;
    await user.click(within(row).getByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog');
    expect((within(dialog).getByRole('textbox', { name: /Persian name/ }) as HTMLInputElement).value).toBe('دسترسی به حساب');
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Clarify wording');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    expect(update.mock.calls[0][1]).toMatchObject({ name: 'Account access', archived: false, revision: target.revision, position: 10 });
    expect(await within(dialog).findByText(/409 revision conflict/)).toBeTruthy();
  });
});

describe('Moderation reasons (C05)', () => {
  it('Security Reviewer manages reasons; a used target type cannot be withdrawn', async () => {
    const user = userEvent.setup();
    await signInMock('SECURITY_REVIEWER');
    renderPage(<ModerationReasonsScreen />, { routePath: '/moderation/reasons' });
    const row = (await screen.findAllByText('Harassment')).map((x) => x.closest('tr')).find(Boolean)!;
    await user.click(within(row).getByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Message' }));
    expect(within(dialog).getByText(/rejects removing a target type/)).toBeTruthy();
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Narrow scope');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect(await within(dialog).findByText(/existing cases still use a target type you removed/)).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Refresh & reapply' })).toBeTruthy();
  });

  it('Billing Manager is denied the moderation catalog by the server', async () => {
    await signInMock('BILLING_MANAGER');
    renderPage(<ModerationReasonsScreen />, { routePath: '/moderation/reasons' });
    expect(await screen.findByText('You don’t have permission to open this page')).toBeTruthy();
  });

  it('explains generic 409s from what was submitted, never from hidden server codes', () => {
    expect(conflictMessage('support', true)()).toMatch(/key may already be used/);
    expect(conflictMessage('moderation', false, () => true)()).toMatch(/still use a target type you removed/);
    expect(conflictMessage('moderation', false, () => false)()).toBeNull();
  });

  it('validates target types and archive bodies keep the remaining state', () => {
    const reason: ModerationReason = { ...category, key: 'spam', targetKinds: ['ACCOUNT'] } as unknown as ModerationReason;
    expect(validateValues('moderation', { ...initialValues(reason), targetKinds: '' }, false).targetKinds).toBeTruthy();
    expect(patchBody('moderation', initialValues(reason), reason, 'Retire', true)).toEqual({
      name: 'Account access',
      description: null,
      translations: [{ locale: 'fa', name: 'دسترسی به حساب', description: null }],
      enabled: true,
      position: 10,
      archived: true,
      revision: 4,
      reason: 'Retire',
      targetKinds: ['ACCOUNT'],
    });
  });
});

describe('live catalog adapters', () => {
  it('PATCH sends the exact path, idempotency key and full body and validates the response schema', async () => {
    const fetcher = vi.fn<(input: RequestInfo | URL) => Promise<Response>>(async () => json({ ...category, revision: 5 }));
    vi.stubGlobal('fetch', fetcher);
    const body = patchBody('support', initialValues(category), category, 'Wording') as Parameters<typeof liveTransport.catalogs.updateSupportCategory>[1];
    const out = await liveTransport.catalogs.updateSupportCategory(id, body, { idempotencyKey: 'intent-1' });
    expect(out.revision).toBe(5);
    const request = fetcher.mock.calls[0][0] as unknown as Request;
    expect(request.method).toBe('PATCH');
    expect(new URL(request.url).pathname).toBe(`/api/v1/admin/support/categories/${id}`);
    expect(request.headers.get('idempotency-key')).toBe('intent-1');
    expect(await request.json()).toEqual({ ...body });
  });

  it('rejects a response that does not match the published catalog schema', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ items: [{ ...category, enabled: 'yes' }], nextCursor: null })));
    await expect(liveTransport.catalogs.supportCategories({ limit: 25 })).rejects.toMatchObject({ kind: 'server' });
  });

  it('passes the server cursor and target filter for reasons', async () => {
    const fetcher = vi.fn<(input: RequestInfo | URL) => Promise<Response>>(async () => json({ items: [], nextCursor: null }));
    vi.stubGlobal('fetch', fetcher);
    await liveTransport.catalogs.moderationReasons({ limit: 10, after: id, kind: 'MESSAGE' });
    const url = new URL((fetcher.mock.calls[0][0] as unknown as Request).url);
    expect(url.pathname).toBe('/api/v1/admin/moderation/reasons');
    expect(Object.fromEntries(url.searchParams)).toEqual({ limit: '10', after: id, kind: 'MESSAGE' });
  });
});

describe('ticket and case evidence presentation (C06)', () => {
  it('shows a null catalog reference as legacy text and blocks ineligible evidence downloads', () => {
    render(
      <PrefsProvider>
        <ServerResult data={{ category: 'Billing question', categoryId: null, evidence: [{ id, status: 'SCAN_PENDING', downloadEligible: false }] }} />
      </PrefsProvider>,
    );
    expect(screen.getByText('Legacy text only')).toBeTruthy();
    expect(screen.queryByText('UNKNOWN')).toBeNull();
    const download = operationFor('GET', 'support/tickets/{id}/evidence');
    expect(evidenceBlocked(download, { id, downloadEligible: false })).toBe(true);
    expect(evidenceBlocked(download, { id, downloadEligible: true })).toBe(false);
  });
});
