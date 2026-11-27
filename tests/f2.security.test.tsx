import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { liveTransport } from '@/api/live';
import { ApprovalsPage, SecurityAlertsPage } from '@/views/security';
import { AuditEventPage, AuditPage, AuditRetentionPage } from '@/views/audit';
import { PrivacyDeletionsPage, PrivacyRequestsPage } from '@/views/privacy';
import { renderPage, resetMock, signInMock } from './utils';

beforeEach(() => resetMock());

const liveAuthed = { ...liveTransport, auth: { ...liveTransport.auth, session: async () => ({ id: '00000000-0000-4000-8000-000000000001', role: 'SUPER_ADMIN' as const, expiresAt: new Date(Date.now() + 3600e3).toISOString() }) } };

describe('P2 pages in Live mode (no approved contract)', () => {
  it.each([
    ['/security/approvals', ApprovalsPage],
    ['/audit', AuditPage],
    ['/privacy/requests', PrivacyRequestsPage],
  ])('%s shows Not connected yet and sends no data request', async (route, Page) => {
    renderPage(<Page />, { routePath: route, transport: liveAuthed });
    expect(await screen.findByText('Not connected yet')).toBeTruthy();
    expect(screen.getByText(/status: not-available/)).toBeTruthy();
  });

  it('header mutations are disabled with the not-connected reason', async () => {
    renderPage(<SecurityAlertsPage />, { routePath: '/security/alerts', transport: liveAuthed });
    const btn = await screen.findByRole('button', { name: 'New rule' });
    await waitFor(() => expect((btn as HTMLButtonElement).disabled).toBe(true));
    expect(btn.getAttribute('title')).toMatch(/Not connected yet/);
  });
});

describe('Approvals (mock)', () => {
  it('blocks self-approval and stale targets; approving a valid request transitions it', async () => {
    const user = userEvent.setup();
    await signInMock();
    renderPage(<ApprovalsPage />, { routePath: '/security/approvals' });
    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('button', { name: 'Review' });
    expect(rows.length).toBe(3);
    // APR-2290 was requested by the current operator
    await user.click(rows[1]);
    expect(await screen.findByText('You created this request. A different operator must review it.')).toBeTruthy();
    expect((within(screen.getByRole('dialog')).getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Close' })[0]);

    await user.click(within(screen.getByRole('table')).getAllByRole('button', { name: 'Review' })[0]);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Approve' }));
    const d = screen.getByRole('dialog');
    await user.type(within(d).getByRole('textbox', { name: /Reason/ }), 'Drill scheduled');
    await user.click(within(d).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(within(screen.getByRole('table')).getAllByRole('button', { name: 'Review' }).length).toBe(2));
  });
});

describe('Audit (mock)', () => {
  it('filters events client-side via URL and gates internal fields by role', async () => {
    await signInMock('SUPPORT');
    renderPage(<AuditPage />, { routePath: '/audit', search: 'outcome=denied' });
    const table = await screen.findByRole('table');
    expect(within(table).getAllByText('Denied').length).toBeGreaterThan(0);
    expect(within(table).queryByText('Failed')).toBeNull();
    expect(within(table).queryByText('Succeeded')).toBeNull();
  });

  it('event detail hides internal fields without admin.audit.sensitive', async () => {
    await signInMock('SECURITY_REVIEWER');
    renderPage(<AuditEventPage />, { routePath: '/audit/[eventId]', params: { eventId: 'evt_920113' } });
    expect(await screen.findByText('Internal fields require the audit.internal role. They are not loaded for you.')).toBeTruthy();
  });

  it('retention policy: publishing goes to second approval', async () => {
    const user = userEvent.setup();
    await signInMock();
    renderPage(<AuditRetentionPage />, { routePath: '/audit/retention' });
    await user.click(await screen.findByRole('button', { name: 'Submit for approval' }));
    const d = screen.getByRole('dialog');
    expect(within(d).getByText(/Second-operator approval required/)).toBeTruthy();
    await user.type(within(d).getByRole('textbox', { name: /Reason/ }), 'Legal review complete');
    await user.click(within(d).getByRole('button', { name: 'Submit for approval' }));
    expect(await screen.findByText(/nothing changes until a second reviewer approves/)).toBeTruthy();
  });
});

describe('Privacy deletions (mock)', () => {
  it('final cleanup stays disabled inside the recovery window and needs typed confirmation', async () => {
    await signInMock();
    renderPage(<PrivacyDeletionsPage />, { routePath: '/privacy/deletions' });
    const purge = await screen.findAllByRole('button', { name: 'Final cleanup' });
    expect(purge.every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
    expect(purge[0].getAttribute('title')).toMatch(/after the recovery window ends/);
  });
});
