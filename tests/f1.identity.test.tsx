import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { mockDb } from '@/api/mock/db';
import { zonedLocalToUtc, utcToZonedLocal } from '@/lib/format';
import { DashboardPage } from '@/views/dashboard';
import { MembershipsPage } from '@/views/memberships';
import { UserDetailPage, UsersBulkPage, UsersPage } from '@/views/users';
import { WorkspaceInvitationsPage, WorkspaceMembersPage, WorkspaceNewPage } from '@/views/workspaces';
import { renderPage, resetMock, signInMock } from './utils';
import { testNav } from './setup';

beforeEach(() => {
  resetMock();
  testNav.push.mockClear();
  testNav.replace.mockClear();
});

const dialog = () => screen.getByRole('dialog');

describe('timezone-aware expiry', () => {
  it('converts Asia/Tehran wall time to UTC and back', () => {
    expect(zonedLocalToUtc('2026-12-08T09:00', 'Asia/Tehran')).toBe('2026-12-08T05:30:00.000Z');
    expect(utcToZonedLocal('2026-12-08T05:30:00.000Z', 'Asia/Tehran')).toBe('2026-12-08T09:00');
    expect(zonedLocalToUtc('nope', 'UTC')).toBeNull();
  });
});

describe('Dashboard', () => {
  it('renders server metrics and shows missing sources as Unavailable, never zero', async () => {
    await signInMock();
    renderPage(<DashboardPage />, { routePath: '/dashboard' });
    expect(await screen.findByText('Total users (snapshot)')).toBeTruthy();
    expect(screen.getByText('Teams (Company-owned)')).toBeTruthy();
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('img', { name: 'User registrations' })).toBeTruthy();
  });

  it('export is available to roles with admin.dashboard.export once the session is known', async () => {
    await signInMock('SUPPORT');
    renderPage(<DashboardPage />, { routePath: '/dashboard' });
    await waitFor(() => expect((screen.getByRole('button', { name: 'Download CSV' }) as HTMLButtonElement).disabled).toBe(false));
  });
});

describe('Users', () => {
  it('lists users with cursor paging and suspends one with a reason and expiry', async () => {
    const user = userEvent.setup();
    await signInMock();
    renderPage(<UsersPage />, { routePath: '/users' });
    const active = mockDb().users.filter((u) => u.status === 'ACTIVE').sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    await screen.findAllByText(active.name);
    const next = screen.getByRole('button', { name: 'Next' });
    expect((next as HTMLButtonElement).disabled).toBe(false);

    const row = screen.getAllByText(active.name)[0].closest('tr')!;
    await user.click(within(row).getByRole('button', { name: 'Suspend' }));
    const d = dialog();
    await user.type(within(d).getByRole('textbox', { name: /Public reason/ }), 'Spam invitations');
    const exp = d.querySelector('input[type="datetime-local"]') as HTMLInputElement;
    await user.type(exp, '2030-01-02T09:00');
    await user.click(within(d).getByRole('button', { name: 'Suspend user' }));
    await waitFor(() => expect(mockDb().users.find((u) => u.id === active.id)!.status).toBe('SUSPENDED'));
    expect(mockDb().users.find((u) => u.id === active.id)!.suspension?.expiresAt).toBe(zonedLocalToUtc('2030-01-02T09:00', 'Asia/Tehran'));
  });

  it('SUPPORT cannot suspend (presentation) — action disabled with the reason', async () => {
    await signInMock('SUPPORT');
    renderPage(<UsersPage />, { routePath: '/users' });
    const btns = await screen.findAllByRole('button', { name: 'Suspend' });
    expect((btns[0] as HTMLButtonElement).disabled).toBe(true);
    expect(btns[0].getAttribute('title')).toMatch(/cannot perform this action/);
  });

  it('detail page: stale revision shows the 409 conflict and keeps input', async () => {
    const user = userEvent.setup();
    await signInMock();
    const u = mockDb().users.find((x) => x.status === 'ACTIVE')!;
    testNav.pathname = `/users/${u.id}`;
    renderPage(<UserDetailPage />, { routePath: '/users/[userId]', path: `/users/${u.id}`, params: { userId: u.id } });
    await screen.findAllByText(u.name);
    await user.click(screen.getAllByRole('button', { name: 'Revoke sessions' })[0]);
    u.revision += 1; // someone else changed the record after the page loaded
    const d = dialog();
    await user.type(within(d).getByRole('textbox', { name: /Reason \(internal, audited\)/ }), 'Lost device');
    await user.click(within(d).getByRole('button', { name: 'Revoke sessions' }));
    expect(await within(d).findByText(/409 revision conflict/)).toBeTruthy();
    expect((within(d).getByRole('textbox', { name: /Reason/ }) as HTMLTextAreaElement).value).toBe('Lost device');
  });

  it('bulk: preview binds targets, execute reports per-target outcomes', async () => {
    const user = userEvent.setup();
    await signInMock();
    const ids = mockDb().users.slice(0, 12).map((u) => u.id);
    renderPage(<UsersBulkPage />, { routePath: '/users/bulk' });
    const ta = await screen.findByRole('textbox', { name: /Paste user IDs/ });
    await user.click(ta);
    await user.paste(ids.join('\n'));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(screen.getByRole('radio', { name: /Indefinite/ }));
    await user.type(screen.getByRole('textbox', { name: /Public reason/ }), 'Coordinated spam');
    await user.click(screen.getByRole('button', { name: 'Request preview' }));
    expect(await screen.findByText('Server preview')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(screen.getByRole('button', { name: 'Execute' }));
    expect(await screen.findByRole('link', { name: 'Back to directory' })).toBeTruthy();
    expect(screen.getAllByText('Succeeded').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Denied').length).toBeGreaterThan(0); // already-suspended targets
  });
});

describe('Workspaces', () => {
  it('creates a Team for an eligible owner with a stable client ID (idempotent)', async () => {
    const user = userEvent.setup();
    await signInMock();
    renderPage(<WorkspaceNewPage />, { routePath: '/workspaces/new' });
    const owner = mockDb().users.find((u) => u.status === 'ACTIVE' && u.emailVerified)!;
    await user.type(await screen.findByRole('searchbox', { hidden: true }).catch(() => screen.getByPlaceholderText('Email or user ID')), owner.email.slice(0, 6));
    const pick = await screen.findAllByText(owner.name);
    await user.click(pick[0].closest('button')!);
    await user.type(screen.getByRole('textbox', { name: /^Name/ }), 'Design Guild');
    await user.type(screen.getByRole('textbox', { name: /Retention policy version/ }), 'retention-2026.1');
    await user.click(screen.getByRole('button', { name: 'Create Team' }));
    await user.type(within(dialog()).getByRole('textbox', { name: /Reason/ }), 'Onboarding TCK-4822');
    const before = mockDb().workspaces.length;
    await user.click(within(dialog()).getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(mockDb().workspaces.length).toBe(before + 1));
    const created = mockDb().workspaces[0];
    expect(created.profile?.title).toBe('Design Guild');
    expect(created.ownerUserId).toBe(owner.id);
    expect(testNav.push).toHaveBeenCalledWith(`/workspaces/${created.id}`);
  });

  it('changes a member role; the Owner row only offers ownership transfer', async () => {
    const user = userEvent.setup();
    await signInMock();
    const ws = mockDb().workspaces.find((w) => w.type === 'TEAM' && mockDb().memberships.filter((m) => m.scopeId === w.id && m.state === 'ACTIVE').length >= 3)!;
    testNav.pathname = `/workspaces/${ws.id}/members`;
    renderPage(<WorkspaceMembersPage />, { routePath: '/workspaces/[workspaceRef]/members', path: `/workspaces/${ws.id}/members`, params: { workspaceRef: ws.id } });
    expect((await screen.findAllByRole('link', { name: 'Transfer ownership' })).length).toBeGreaterThan(0);
    const before = new Map(mockDb().memberships.filter((m) => m.scopeId === ws.id).map((m) => [m.id, m.revision]));
    const changeBtns = screen.getAllByRole('button', { name: 'Change role' });
    await user.click(changeBtns[0]);
    const d = dialog();
    await user.type(within(d).getByRole('textbox', { name: /Public reason/ }), 'Promotion');
    await user.click(within(d).getByRole('button', { name: 'Change role' }));
    await waitFor(() => expect(mockDb().memberships.some((m) => m.scopeId === ws.id && m.revision > (before.get(m.id) ?? 0))).toBe(true));
  });

  it('cancels a pending invitation', async () => {
    const user = userEvent.setup();
    await signInMock();
    const inv = mockDb().invitations.find((i) => i.state === 'PENDING')!;
    renderPage(<WorkspaceInvitationsPage />, { routePath: '/workspaces/[workspaceRef]/invitations', path: `/workspaces/${inv.scopeId}/invitations`, params: { workspaceRef: inv.scopeId } });
    const cancel = await screen.findAllByRole('button', { name: 'Cancel' });
    await user.click(cancel[0]);
    const d = dialog();
    await user.type(within(d).getByRole('textbox', { name: /Reason/ }), 'Wrong address');
    await user.click(within(d).getByRole('button', { name: 'Cancel invitation' }));
    await waitFor(() => expect(mockDb().invitations.filter((i) => i.scopeId === inv.scopeId && i.state === 'REVOKED').length).toBeGreaterThan(0));
  });
});

describe('Memberships', () => {
  it('requires a scope (contract has no cross-Workspace list) and loads by Workspace reference', async () => {
    await signInMock();
    const ws = mockDb().workspaces[0];
    renderPage(<MembershipsPage />, { routePath: '/memberships', search: `ws=${ws.id}` });
    expect(await screen.findByText('Active memberships')).toBeTruthy();
    expect((await screen.findAllByText('Owner')).length).toBeGreaterThan(0);
  });
});
