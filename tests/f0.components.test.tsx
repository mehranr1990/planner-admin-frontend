import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { setNextMockOutcome } from '@/api/mock/control';
import { mockTransport } from '@/api/mock/transport';
import { liveTransport } from '@/api/live';
import { useFlow } from '@/components/admin/flow';
import { GoLink } from '@/components/admin/flow-bits';
import { Dialog } from '@/components/admin/overlay';
import { PageState } from '@/components/admin/page';
import { makeQueryClient, useAdminQuery, useProvisional } from '@/core/data';
import { Providers } from '@/shell/Providers';
import { AdminApp } from '@/shell/AdminApp';
import { ChallengePage, EnrollPage, RecoveryPage, SignInPage } from '@/views/auth';
import { SessionsPage } from '@/views/account';
import { renderPage, resetMock, signInMock } from './utils';
import { testNav } from './setup';

beforeEach(() => {
  resetMock();
  testNav.pathname = '/dashboard';
  testNav.search = new URLSearchParams();
  testNav.push.mockClear();
  testNav.replace.mockClear();
});

describe('auth flow (mock adapter, real UI)', () => {
  it('reauthentication ends the existing realm session and retains the return destination', async () => {
    const user = userEvent.setup();
    await signInMock();
    renderPage(<GoLink label="Sign in again" />, { routePath: '/users' });
    await user.click(await screen.findByRole('button', { name: 'Sign in again' }));
    await waitFor(() => expect(testNav.replace).toHaveBeenCalledWith('/auth/sign-in?next=%2Fusers'));
    await expect(mockTransport.auth.session()).rejects.toMatchObject({ kind: 'unauthorized' });
  });
  it('signs in, requires the MFA challenge, then reaches the destination', async () => {
    const user = userEvent.setup();
    testNav.search = new URLSearchParams('next=/users');
    render(
      <Providers transport={mockTransport} client={makeQueryClient()}>
        <SignInPage />
      </Providers>,
    );
    await user.type(await screen.findByLabelText(/Work email/), 'super@mock.example');
    await user.type(screen.getByLabelText(/Password/), 'pw');
    await user.click(screen.getByRole('button', { name: 'Continue to MFA' }));
    await waitFor(() => expect(testNav.push).toHaveBeenCalledWith('/auth/mfa/challenge?next=%2Fusers'));

    testNav.search = new URLSearchParams('next=/users');
    render(
      <Providers transport={mockTransport} client={makeQueryClient()}>
        <ChallengePage />
      </Providers>,
    );
    const digits = await screen.findAllByLabelText('Digit');
    await user.click(digits[0]);
    await user.keyboard('123456');
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }));
    await waitFor(() => expect(testNav.replace).toHaveBeenCalledWith('/users'));
  });

  it('shows a generic error for wrong credentials (never which field)', async () => {
    const user = userEvent.setup();
    render(
      <Providers transport={mockTransport} client={makeQueryClient()}>
        <SignInPage />
      </Providers>,
    );
    await user.type(await screen.findByLabelText(/Work email/), 'super@mock.example');
    await user.type(screen.getByLabelText(/Password/), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Continue to MFA' }));
    expect(await screen.findByText(/Email or password is not correct/)).toBeTruthy();
  });

  it('a password-only session (MFA not enrolled) is routed to enrollment, never to admin pages', async () => {
    await mockTransport.auth.signIn('new@mock.example', 'pw');
    testNav.pathname = '/users';
    render(
      <Providers transport={mockTransport} client={makeQueryClient()}>
        <AdminApp />
      </Providers>,
    );
    await waitFor(() => expect(testNav.replace).toHaveBeenCalledWith('/auth/mfa/enroll'));
    expect(screen.queryByText('User directory')).toBeNull();
  });

  it('signed-out deep links redirect to sign-in with a safe return path', async () => {
    testNav.pathname = '/workspaces';
    render(
      <Providers transport={mockTransport} client={makeQueryClient()}>
        <AdminApp />
      </Providers>,
    );
    await waitFor(() => expect(testNav.replace).toHaveBeenCalledWith('/auth/sign-in?next=%2Fworkspaces'));
  });

  it('presents enrollment QR and one-time backup codes, then requires a fresh sign-in', async () => {
    const user = userEvent.setup();
    await mockTransport.auth.signIn('new@mock.example', 'pw');
    renderPage(<EnrollPage />, { routePath: '/auth/mfa/enroll' });
    await user.type(await screen.findByLabelText(/Password \(required again/), 'pw');
    await user.click(screen.getByRole('button', { name: 'Start enrollment' }));
    expect(await screen.findByRole('img', { name: 'QR code for your authenticator app' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    const digits = await screen.findAllByLabelText('Digit');
    await user.click(digits[0]);
    await user.keyboard('123456');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByText(/Save these one-time backup codes now/);
    expect(document.querySelectorAll('.codes code')).toHaveLength(10);
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Finish enrollment' }));
    expect(await screen.findByText('MFA is set up')).toBeTruthy();
    expect(document.querySelectorAll('.codes code')).toHaveLength(0);
    expect(window.localStorage.getItem('token')).toBeNull();
    await expect(mockTransport.auth.session()).rejects.toMatchObject({ kind: 'unauthorized' });
  });

  it('keeps unauthenticated recovery unavailable and points operators to independent review', async () => {
    renderPage(<RecoveryPage />, { routePath: '/auth/recovery', transport: liveTransport });
    expect((await screen.findByRole('button', { name: 'Submit recovery request' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/MFA recovery requires independently reviewed identity evidence/)).toBeTruthy();
  });

  it('renders the 403 page for a route the role cannot open', async () => {
    await signInMock('BILLING_MANAGER');
    testNav.pathname = '/users';
    render(
      <Providers transport={mockTransport} client={makeQueryClient()}>
        <AdminApp />
      </Providers>,
    );
    expect(await screen.findByText('You don’t have permission to open this page')).toBeTruthy();
    expect(screen.getAllByText(/admin\.users\.read/).length).toBeGreaterThan(0);
  });

  it('unknown routes render 404 inside the shell', async () => {
    await signInMock();
    testNav.pathname = '/does-not-exist';
    render(
      <Providers transport={mockTransport} client={makeQueryClient()}>
        <AdminApp />
      </Providers>,
    );
    expect(await screen.findByText('This admin page does not exist')).toBeTruthy();
  });
});

function FlowHarness({ run, onConflict }: { run: () => Promise<void>; onConflict?: () => void }) {
  const flow = useFlow();
  return (
    <button
      type="button"
      onClick={() =>
        flow({
          title: 'Suspend account',
          action: 'users.suspend',
          targetId: 'u1',
          target: 'Sara',
          revision: 7,
          confirm: 'Suspend account',
          mfa: true,
          run,
          onConflict,
        })
      }
    >
      open
    </button>
  );
}

describe('ReasonDialog / SensitiveActionConfirm', () => {
  it('requires a reason, keeps the idempotency key on retry and renders the server conflict', async () => {
    const user = userEvent.setup();
    const keys: string[] = [];
    let calls = 0;
    const run = async () => {
      calls++;
      throw Object.assign(new (await import('@/api/errors')).ApiFailure({ kind: calls === 1 ? 'network' : 'conflict', status: calls === 1 ? undefined : 409 }));
    };
    await signInMock();
    renderPage(<FlowHarness run={run} />);
    await user.click(await screen.findByText('open'));
    await user.click(screen.getByRole('button', { name: 'Suspend account' }));
    expect(await screen.findByText('A reason is required.')).toBeTruthy();
    expect(calls).toBe(0);
    // Recent MFA is server-enforced: no client-side PIN inputs are rendered.
    expect(screen.queryAllByLabelText('Digit')).toHaveLength(0);

    await user.type(screen.getByRole('textbox', { name: /Public reason/ }), 'Spam');
    keys.push(screen.getByText(/Idempotency key/).parentElement!.textContent!);
    await user.click(screen.getByRole('button', { name: 'Suspend account' }));
    expect(await screen.findByText(/may not have reached the server/)).toBeTruthy();
    keys.push(screen.getByText(/Idempotency key/).parentElement!.textContent!);
    expect(keys[1]).toBe(keys[0]); // same intent → same key

    await user.click(screen.getByRole('button', { name: 'Suspend account' }));
    expect(await screen.findByText(/409 revision conflict/)).toBeTruthy();
    expect(calls).toBe(2);
  });
});

function Probe({ id }: { id: string }) {
  const q = useAdminQuery(['probe', id], () => mockTransport.users.list({}));
  return <PageState q={q}>{(d) => <span>rows:{d.items.length}</span>}</PageState>;
}

describe('PageState matrix', () => {
  it('renders data, then 403/500/429/503 for forced server outcomes', async () => {
    await signInMock();
    const r1 = renderPage(<Probe id="a" />, { routePath: '/users' });
    expect(await screen.findByText(/rows:/)).toBeTruthy();
    r1.unmount();

    setNextMockOutcome('forbidden');
    const r2 = renderPage(<Probe id="b" />, { routePath: '/users' });
    expect(await screen.findByText('You don’t have permission to open this page')).toBeTruthy();
    r2.unmount();

    // Reads are retried once on 5xx (bounded); a persistent failure is shown with its request ID.
    setNextMockOutcome('server', 2);
    const r3 = renderPage(<Probe id="c" />, { routePath: '/users' });
    expect(await screen.findByText('The server could not load this page (500).', {}, { timeout: 4000 })).toBeTruthy();
    r3.unmount();

    setNextMockOutcome('rate_limited');
    const r4 = renderPage(<Probe id="d" />, { routePath: '/users' });
    expect(await screen.findByText('Too many requests (429).')).toBeTruthy();
    expect((screen.getByRole('button', { name: /Retry in/ }) as HTMLButtonElement).disabled).toBe(true);
    r4.unmount();

    setNextMockOutcome('maintenance');
    renderPage(<Probe id="e" />, { routePath: '/users' });
    expect(await screen.findByText('Platform temporarily unavailable')).toBeTruthy();
  });

  it('Live mode never requests provisional (uncontracted) data and shows Not connected yet', async () => {
    function Prov() {
      const q = useProvisional<string[]>('operators.list');
      return <PageState q={q}>{() => <span>data</span>}</PageState>;
    }
    const sessionOk = { ...liveTransport, auth: { ...liveTransport.auth, session: async () => ({ id: '00000000-0000-4000-8000-000000000001', role: 'SUPER_ADMIN' as const, expiresAt: new Date(Date.now() + 3600e3).toISOString() }) } };
    renderPage(<Prov />, { routePath: '/admin-operators', transport: sessionOk });
    expect(await screen.findByText('Not connected yet')).toBeTruthy();
    expect(screen.queryByText('data')).toBeNull();
  });
});

describe('Mock "Next mock response" control', () => {
  it('is not consumed by an aborted read (StrictMode double-mount) or a shell background read', async () => {
    await signInMock();
    setNextMockOutcome('forbidden');
    const ac = new AbortController();
    ac.abort();
    await expect(mockTransport.users.list({}, { signal: ac.signal })).rejects.toMatchObject({ name: 'AbortError' });
    await expect(mockTransport.provisional.read('system.notifications', { shell: true })).resolves.toBeTruthy();
    await expect(mockTransport.users.list({})).rejects.toMatchObject({ kind: 'forbidden' });
    await expect(mockTransport.users.list({})).resolves.toBeTruthy();
  });
});

describe('Dialog accessibility', () => {
  it('focuses inside, closes on Escape and returns focus to the opener', async () => {
    function H() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            opener
          </button>
          <Dialog open={open} onClose={() => setOpen(false)} title="Example" footer={<button type="button">ok</button>}>
            <input aria-label="inside" />
          </Dialog>
        </>
      );
    }
    renderPage(<H />);
    const opener = await screen.findByText('opener');
    opener.focus();
    fireEvent.click(opener);
    await waitFor(() => expect(document.activeElement?.getAttribute('aria-label')).toBe('inside'));
    act(() => {
      fireEvent.keyDown(document, { key: 'Escape' });
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(opener);
  });
});

describe('Account sessions page', () => {
  it('lists own sessions from the transport and revokes others through a confirmed flow', async () => {
    const user = userEvent.setup();
    await signInMock();
    renderPage(<SessionsPage />, { routePath: '/account/sessions' });
    expect((await screen.findAllByText('Firefox 132 · Ubuntu')).length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: 'Sign out all other sessions' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sign out others' }));
    await waitFor(() => expect(screen.queryAllByText('Firefox 132 · Ubuntu')).toHaveLength(0));
  });
});

import { within } from '@testing-library/react';
