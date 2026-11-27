import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { liveTransport } from '@/api/live';
import { mockDb } from '@/api/mock/db';
import { BillingPage, BillingReportsPage, BillingSettingsPage, InvoicePage } from '@/views/billing';
import { GrantPage, SubscriptionPage } from '@/views/commerce';
import { renderPage, resetMock, signInMock } from './utils';

beforeEach(() => resetMock());

describe('Commerce rules (mock)', () => {
  it('billing overview shows one KPI block per currency and never a merged total', async () => {
    await signInMock();
    renderPage(<BillingPage />, { routePath: '/billing' });
    expect((await screen.findAllByText('Receivables (open invoices)')).length).toBe(3);
    expect(screen.getByText('Amounts are never summed across currencies.')).toBeTruthy();
    expect(screen.getByText('Undefined — no recognition model')).toBeTruthy();
  });

  it('reports show recognized revenue as Unavailable, not zero', async () => {
    await signInMock();
    renderPage(<BillingReportsPage />, { routePath: '/billing/reports' });
    expect(await screen.findByText('No recognition model defined')).toBeTruthy();
  });

  it('online charging is locked off', async () => {
    await signInMock();
    renderPage(<BillingSettingsPage />, { routePath: '/billing/settings' });
    const off = await screen.findByRole('checkbox', { name: 'Off' });
    expect((off as HTMLInputElement).disabled).toBe(true);
    expect((off as HTMLInputElement).checked).toBe(false);
  });

  it('issued invoices are corrected only through a new version with approval', async () => {
    const user = userEvent.setup();
    await signInMock();
    renderPage(<InvoicePage />, { routePath: '/billing/invoices/[invoiceId]', params: { invoiceId: 'INV-2026-01182' } });
    expect(await screen.findByText(/cannot be edited in place/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Correct invoice' }));
    const d = screen.getByRole('dialog');
    expect(within(d).getByText('A new version is issued and referenced to the original')).toBeTruthy();
    expect(within(d).getByText(/Second-operator approval required/)).toBeTruthy();
  });

  it('pause requires an explicit expiry-clock choice', async () => {
    const user = userEvent.setup();
    await signInMock();
    const ws = mockDb().workspaces.filter((w) => w.type !== 'PERSONAL')[0];
    renderPage(<SubscriptionPage />, { routePath: '/subscriptions/[subscriptionId]', params: { subscriptionId: `sub_${ws.id.slice(0, 8)}` } });
    await user.click(await screen.findByRole('button', { name: 'Pause' }));
    const d = screen.getByRole('dialog');
    await user.type(within(d).getByRole('textbox', { name: /Public reason/ }), 'Customer request');
    await user.click(within(d).getByRole('button', { name: 'Pause' }));
    expect(await within(d).findByText('Choose how the expiry clock behaves during the pause')).toBeTruthy();
    await user.click(within(d).getByRole('radio', { name: /Freeze expiry clock/ }));
    await user.click(within(d).getByRole('button', { name: 'Pause' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('gift grants are flagged as excluded from revenue; automatic renewal is not selectable', async () => {
    const user = userEvent.setup();
    await signInMock();
    renderPage(<GrantPage />, { routePath: '/subscriptions/grant' });
    await user.click(await screen.findByRole('radio', { name: /Complimentary \(gift\)/ }));
    expect(screen.getByText('Gift: excluded from revenue')).toBeTruthy();
    const auto = screen.getByRole('option', { name: /Automatic \(disabled until commercial activation\)/ }) as HTMLOptionElement;
    expect(auto.disabled).toBe(true);
  });

  it('Live mode: commerce pages are not connected and send no request', async () => {
    const liveAuthed = { ...liveTransport, auth: { ...liveTransport.auth, session: async () => ({ id: '00000000-0000-4000-8000-000000000001', role: 'SUPER_ADMIN' as const, expiresAt: new Date(Date.now() + 3600e3).toISOString() }) } };
    renderPage(<BillingPage />, { routePath: '/billing', transport: liveAuthed });
    expect(await screen.findByText('Not connected yet')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('Receivables (open invoices)')).toBeNull());
  });
});
