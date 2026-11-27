import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { makeQueryClient } from '@/core/data';
import { PageProvider } from '@/components/admin/page';
import { mockTransport, resetMockAuth, setMockLatency, MOCK_ACCOUNTS } from '@/api/mock/transport';
import '@/api/mock/fixtures/all';
import { setNextMockOutcome } from '@/api/mock/control';
import { resetMockDb } from '@/api/mock/db';
import type { AdminRole } from '@/lib/permissions';
import { routeByPath } from '@/routes/match';
import { Providers } from '@/shell/Providers';
import type { AdminTransport } from '@/api/transport';
import { testNav } from './setup';

setMockLatency(0);

/** Signs the mock adapter in as `role` through the real sign-in + TOTP flow. */
export async function signInMock(role: AdminRole = 'SUPER_ADMIN'): Promise<void> {
  const acct = MOCK_ACCOUNTS.find((a) => a.role === role && a.enrolled)!;
  await mockTransport.auth.signIn(acct.email, 'secret');
  await mockTransport.auth.verifyTotp('123456');
}

export function resetMock(): void {
  window.sessionStorage.clear();
  resetMockAuth();
  resetMockDb();
  setNextMockOutcome('ok');
}

export function renderPage(ui: ReactElement, opts: { path?: string; routePath?: string; params?: Record<string, string>; transport?: AdminTransport; search?: string } = {}) {
  testNav.pathname = opts.path ?? opts.routePath ?? '/dashboard';
  testNav.search = new URLSearchParams(opts.search ?? '');
  const meta = routeByPath(opts.routePath ?? opts.path ?? '/dashboard')!;
  const client = makeQueryClient();
  const utils = render(
    <Providers transport={opts.transport ?? mockTransport} client={client}>
      <PageProvider value={{ meta, params: opts.params ?? {} }}>{ui}</PageProvider>
    </Providers>,
  );
  return { ...utils, client };
}
