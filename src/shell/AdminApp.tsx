'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, type ReactNode } from 'react';
import { Button, Icon } from '@/components/og';
import { Crumbs, Forbidden, LoadingBlock, NotFoundBlock, PageProvider, SessionExpired } from '@/components/admin/page';
import { API_ORIGIN } from '@/api/config';
import { useAuth, useRole } from '@/core/auth';
import { useMode } from '@/core/data';
import { useI18n, usePrefs } from '@/core/prefs';
import { can } from '@/lib/permissions';
import { PAGES } from '@/views/registry';
import { matchRoute, normalizePath } from '@/routes/match';
import type { MatchedRoute } from '@/routes/types';
import { AppFrame } from './Shell';

/** Only same-app relative paths are accepted as post-sign-in destinations. */
export function safeNext(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/auth/')) return '/dashboard';
  return raw;
}

function Redirect({ to }: { to: string }) {
  const router = useRouter();
  useEffect(() => router.replace(to), [router, to]);
  return <Splash />;
}

export function Splash() {
  const { t } = useI18n();
  return (
    <div className="authwrap" aria-busy="true">
      <span className="sub">{t('Loading admin session…')}</span>
    </div>
  );
}

function Unreachable({ retry }: { retry: () => void }) {
  const { t, tf } = useI18n();
  return (
    <div className="authwrap">
      <div className="card authcard col" style={{ gap: 14 }}>
        <span className="tag dng" style={{ alignSelf: 'flex-start' }}>
          <Icon name="alert" size="sm" />
          {t('API unreachable')}
        </span>
        <span className="t2">{tf('Could not reach the admin API at {origin}. Check that the backend is running and that this origin is allowed (CORS).', { origin: API_ORIGIN })}</span>
        <Button variant="primary" icon="refresh" onClick={retry}>
          {t('Retry')}
        </Button>
      </div>
    </div>
  );
}

function PageHost({ m }: { m: MatchedRoute }) {
  const Page = PAGES[m.meta.path];
  return (
    <PageProvider value={{ meta: m.meta, params: m.params }}>
      <Suspense fallback={<LoadingBlock />}>{Page ? <Page /> : <NotFoundBlock path={m.path} />}</Suspense>
    </PageProvider>
  );
}

function Denied({ m }: { m: MatchedRoute }) {
  const { t } = useI18n();
  return (
    <>
      <Crumbs meta={m.meta} title={t(m.meta.title)} />
      <h1 className="h1">{t(m.meta.title)}</h1>
      <Forbidden perm={m.meta.perm} />
    </>
  );
}

export function AdminApp() {
  const pathname = normalizePath(usePathname() ?? '/');
  const search = useSearchParams();
  const auth = useAuth();
  const role = useRole();
  const { ready } = usePrefs();
  useMode();
  const m = matchRoute(pathname);

  if (!ready) return <Splash />;
  const home = role === 'BILLING_MANAGER' ? '/billing' : '/dashboard';
  if (pathname === '/') {
    if (auth.status === 'checking') return <Splash />;
    return <Redirect to={auth.status === 'authenticated' ? home : auth.status === 'mfa_enroll' ? '/auth/mfa/enroll' : '/auth/sign-in'} />;
  }

  // Public auth pages and the static fallback render outside the shell.
  if (m?.meta.auth) {
    if (pathname === '/auth/sign-in' && auth.status === 'authenticated') return <Redirect to={search?.get('next') ? safeNext(search.get('next')) : home} />;
    if (pathname === '/auth/mfa/enroll' && auth.status === 'authenticated') return <Redirect to="/dashboard" />;
    return (
      <div className="authwrap" key={pathname}>
        <PageHost m={m} />
      </div>
    );
  }

  switch (auth.status) {
    case 'checking':
      return <Splash />;
    case 'unreachable':
      return <Unreachable retry={() => void auth.refresh()} />;
    case 'signed_out':
      return <Redirect to={`/auth/sign-in?next=${encodeURIComponent(pathname + (search?.toString() ? `?${search}` : ''))}`} />;
    case 'mfa_enroll':
      // A password-only session may only complete MFA enrollment.
      return <Redirect to="/auth/mfa/enroll" />;
    default:
      break;
  }

  const active = m ? (m.meta.mod === 'system' ? (pathname === '/_coverage' ? 'coverage' : '') : m.meta.mod) : '';
  let body: ReactNode;
  if (auth.status === 'expired') body = <SessionExpired />;
  else if (!m) body = <NotFoundBlock path={pathname} />;
  else if ((m.meta.only && role !== m.meta.only) || (m.meta.perm && !can(role, m.meta.perm))) body = <Denied m={m} />;
  else body = <PageHost key={pathname} m={m} />;
  return <AppFrame active={active}>{body}</AppFrame>;
}
