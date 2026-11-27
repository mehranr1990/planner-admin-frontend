'use client';
/**
 * AdminPageHeader + module tabs + PermissionGate line + PageState (state
 * matrix, spec §1.4 / HANDOFF §7). Ports frame(), stateBody(), deny(),
 * naBlock(), notFound() and maint503() from prototype-src/shell.js.
 */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { Button, Icon } from '@/components/og';
import type { ApiFailure } from '@/api/errors';
import { useAuth, useRole } from '@/core/auth';
import { useMode } from '@/core/data';
import { useMaintenanceMode } from '@/core/maintenance';
import { useI18n, type TKey } from '@/core/prefs';
import { can } from '@/lib/permissions';
import { MODULES } from '@/routes/modules';
import type { Availability, RouteMeta } from '@/routes/types';
import { Box, Code, Kv, Ltr, PCard, Skel, Tag, Time } from './primitives';
import { GoLink } from './flow-bits';

export const AV_LABEL: Record<Availability, [TKey, '' | 'ok' | 'warn' | 'info' | 'dng']> = {
  impl: ['API implemented', 'ok'],
  partial: ['Partially implemented', 'warn'],
  contract: ['Contract only', 'info'],
  na: ['UI ready · backend pending', ''],
  blocked: ['Blocked', 'dng'],
};

/* ---------------- Page context: route + permission + contract presentation ---------------- */
export interface PageCtx {
  meta: RouteMeta;
  params: Record<string, string>;
}
const PageContext = createContext<PageCtx | null>(null);
export const PageProvider = PageContext.Provider;
export function usePage(): PageCtx {
  const v = useContext(PageContext);
  if (!v) throw new Error('usePage outside page');
  return v;
}

/** Live mode shows real data only where the page's contract is (partially) implemented. */
export function useConnected(meta?: RouteMeta): boolean {
  const mode = useMode();
  const page = useContext(PageContext);
  const m = meta ?? page?.meta;
  return mode === 'mock' || (!!m && (m.av === 'impl' || m.av === 'partial'));
}

export function useOnline(): boolean {
  const [on, setOn] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOn(true);
    const down = () => setOn(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return on;
}

/**
 * Why a mutation must be disabled (prototype mutBlocked): offline,
 * missing capability (presentation), or operation not in the approved
 * contract in Live mode. Empty string = allowed (server still decides).
 */
export function useMutationBlock(opts: { perm?: string; connected?: boolean; maintenanceExempt?: boolean }): string {
  const { t } = useI18n();
  const role = useRole();
  const online = useOnline();
  const mode = useMode();
  const maint = useMaintenanceMode();
  if (!online) return t('Disabled while offline. Nothing will be retried automatically.');
  if (!opts.maintenanceExempt && (maint === 'readonly' || maint === 'full')) return t('Disabled: read-only maintenance is active. Server enforcement is authoritative.');
  if (opts.perm && !can(role, opts.perm)) return t('Your operator role cannot perform this action (server returns 403).');
  if (mode === 'live' && opts.connected === false) return t('Not connected yet — backend contract pending. No request will be sent.');
  return '';
}

/** Button for a mutation: disabled with the reason as tooltip text when blocked. */
export function ActBtn({
  label,
  perm,
  connected,
  onClick,
  variant,
  size = 'sm',
  icon,
  disabled,
  title,
  maintenanceExempt,
}: {
  label: TKey;
  perm?: string;
  connected?: boolean;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'lg' | 'md';
  icon?: string;
  disabled?: boolean;
  title?: string;
  maintenanceExempt?: boolean;
}) {
  const { t } = useI18n();
  const why = useMutationBlock({ perm, connected, maintenanceExempt });
  return (
    <Button variant={variant} size={size === 'md' ? undefined : size} icon={icon} disabled={!!why || disabled} title={why || title} onClick={onClick}>
      {t(label)}
    </Button>
  );
}

export function GoBtn({ label, href, variant, icon, size = 'sm' }: { label: TKey; href: string; variant?: 'primary' | 'ghost' | 'secondary'; icon?: string; size?: 'sm' | 'md' | 'lg' }) {
  const { t } = useI18n();
  const v = { primary: 'p', ghost: 'g', secondary: '' }[variant ?? 'secondary'];
  return (
    <Link href={href} className={`btn ${v} ${size === 'sm' ? 'sm' : size === 'lg' ? 'lg' : ''}`}>
      {icon ? <Icon name={icon} size={size === 'sm' ? 'sm' : undefined} /> : null}
      {t(label)}
    </Link>
  );
}

/* ---------------- Header ---------------- */
export function Crumbs({ meta, extra, title }: { meta: RouteMeta; extra?: Array<[ReactNode, string?]>; title: ReactNode }) {
  const { t } = useI18n();
  if (meta.mod === 'system') return null;
  const m = MODULES[meta.mod];
  const parts: Array<[ReactNode, string | undefined]> = [];
  if (m.group !== m.label) parts.push([t(m.group), undefined]);
  parts.push([t(m.label), m.home]);
  (extra ?? []).forEach(([l, h]) => parts.push([l, h]));
  if (meta.path !== m.home) parts.push([title, undefined]);
  return (
    <nav className="crumbs" aria-label={t('Breadcrumb')}>
      {parts.map((p, i) => (
        <span key={i} className="row" style={{ gap: 6, display: 'contents' }}>
          {i ? <Icon name="right" size="sm" className="flip" /> : null}
          {p[1] ? <Link href={p[1]}>{p[0]}</Link> : <span>{p[0]}</span>}
        </span>
      ))}
    </nav>
  );
}

export interface FrameProps {
  title?: ReactNode;
  status?: ReactNode;
  actions?: ReactNode;
  crumbs?: Array<[ReactNode, string?]>;
  /** Last successful server update (dataUpdatedAt). */
  updatedAt?: number;
  onRefresh?: () => void;
  refreshing?: boolean;
  noRefresh?: boolean;
  children: ReactNode;
}

export function Frame({ title, status, actions, crumbs, updatedAt, onRefresh, refreshing, noRefresh, children }: FrameProps) {
  const { t, tf } = useI18n();
  const { meta } = usePage();
  const role = useRole();
  const pathname = usePathname();
  const mode = useMode();
  const m = meta.mod === 'system' ? null : MODULES[meta.mod];
  const av = AV_LABEL[mode === 'mock' ? meta.av : meta.av];
  const heading = title ?? t(meta.title);
  const perm = meta.perm ?? `admin.${meta.mod}.read`;
  const writable = role === 'SUPER_ADMIN' || can(role, perm);
  useEffect(() => {
    if (typeof heading === 'string') document.title = `${heading} · Mehran Planner Admin`;
  }, [heading]);
  return (
    <>
      <header className="col" style={{ gap: 6 }}>
        <Crumbs meta={meta} extra={crumbs} title={heading} />
        <div className="row wrap" style={{ gap: 10, alignItems: 'flex-start' }}>
          <div className="col f1" style={{ minWidth: 260, gap: 4 }}>
            <div className="row wrap" style={{ gap: 8 }}>
              <h1 className="h1">{heading}</h1>
              {status}
            </div>
            {meta.purpose ? (
              <p className="ph-purpose" style={{ margin: 0 }}>
                {t(meta.purpose)}
              </p>
            ) : null}
            <div className="metaline">
              {m ? <Tag label={tf('Module {n} · {phase}', { n: m.n, phase: m.phase })} raw /> : null}
              <span className={`tag ${av[1]}`} title={t('Server-contract availability for this page')}>
                <Icon name="hook" size="sm" />
                {t(av[0])}
              </span>
              {meta.scope ? (
                <span>
                  {t('Scope')}: {t(meta.scope)}
                </span>
              ) : null}
              {updatedAt ? (
                <span>
                  <Icon name="clock" size="sm" /> {t('Last updated')} <Time iso={new Date(updatedAt).toISOString()} mode="t" />
                </span>
              ) : null}
            </div>
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            {noRefresh || !onRefresh ? null : (
              <Button icon="refresh" size="sm" onClick={onRefresh} loading={refreshing}>
                {t('Refresh')}
              </Button>
            )}
            {actions}
          </div>
        </div>
      </header>
      {m?.tabs ? (
        <nav className="tabs" aria-label={t(m.label)}>
          {m.tabs.map(([l, h]) => (
            <Link key={h} href={h} role="tab" aria-selected={h === meta.tabOf || h === meta.path || h === pathname} style={{ display: 'inline-block' }}>
              {t(l)}
            </Link>
          ))}
        </nav>
      ) : null}
      <div className="metaline">
        <Icon name="lock" size="sm" />
        <span>
          {t('Required capability')}: <code className="mono" dir="ltr">{perm}</code> · {writable ? t('you can view and act') : t('read-only for your role — actions are hidden or disabled')} · {t('server enforcement is authoritative')}
        </span>
      </div>
      {children}
    </>
  );
}

/* ---------------- State matrix blocks ---------------- */
export function LoadingBlock() {
  const { t } = useI18n();
  return (
    <div className="col" style={{ gap: 16 }} aria-busy="true" aria-live="polite">
      <span className="sr">{t('Loading')}</span>
      <div className="grid g4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card kpi">
            <div className="col f1" style={{ gap: 8 }}>
              <Skel h={24} w="50%" />
              <Skel h={12} w="80%" />
            </div>
          </div>
        ))}
      </div>
      <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Skel h={18} w={220} />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="row" style={{ gap: 12 }}>
            <Skel h={14} w={32} />
            <Skel h={14} />
            <Skel h={14} w="30%" />
            <Skel h={14} w={90} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function LockBox({ icon, iconStyle, title, children, actions, titleClass = 'h2' }: { icon: string; iconStyle?: React.CSSProperties; title: ReactNode; children?: ReactNode; actions?: ReactNode; titleClass?: string }) {
  return (
    <PCard>
      <div className="lockbox">
        <span className="ib" style={iconStyle}>
          <Icon name={icon} size="lg" />
        </span>
        <b className={titleClass}>{title}</b>
        {children}
        {actions ? (
          <div className="row" style={{ gap: 8 }}>
            {actions}
          </div>
        ) : null}
      </div>
    </PCard>
  );
}

export function Forbidden({ perm }: { perm?: string }) {
  const { t } = useI18n();
  return (
    <LockBox
      icon="lock"
      title={t('You don’t have permission to open this page')}
      actions={
        <>
          <GoBtn label="Back to dashboard" href="/dashboard" />
          <GoBtn label="Request access" href="/_support" variant="ghost" />
          <GoLink label="Sign in again" />
        </>
      }
    >
      <span className="sub" style={{ maxWidth: 480 }}>
        {t('Either your role lacks the capability or your MFA verification is older than 5 minutes. Nothing changed.')} <code dir="ltr">{perm}</code>
      </span>
    </LockBox>
  );
}

export function SessionExpired() {
  const { t } = useI18n();
  const pathname = usePathname();
  return (
    <LockBox icon="clock" iconStyle={{ background: 'var(--infoSoft)', color: 'var(--info)' }} title={t('Your admin session expired')} actions={<GoBtn label="Sign in again" href={`/auth/sign-in?next=${encodeURIComponent(pathname)}`} variant="primary" size="md" />}>
      <span className="sub" style={{ maxWidth: 460 }}>
        {t('We cleared the cached view. Sign in again with MFA to continue — you will return to this page. Unsaved changes were not submitted and nothing will be retried automatically.')}
      </span>
    </LockBox>
  );
}

export function NotConnected({ meta, operation }: { meta: RouteMeta; operation?: string }) {
  const { t } = useI18n();
  const m = meta.mod === 'system' ? null : MODULES[meta.mod];
  return (
    <LockBox
      icon="hook"
      iconStyle={{ background: 'var(--surface2)', color: 'var(--muted)' }}
      title={t('Not connected yet')}
      actions={<GoBtn label="View coverage matrix" href="/_coverage" variant="ghost" />}
    >
      <span className="sub" style={{ maxWidth: 520 }}>
        {t('The backend contract for this page is not available in the current OpenAPI. The layout below is the approved design; no data is shown and no action can be submitted. The gap is logged for the backend handoff.')}
      </span>
      <Code style={{ maxWidth: 520, width: '100%' }}>
        {`route: ${meta.path}\nmodule: ${m ? `${m.n} ${m.label} (${m.phase})` : meta.mod}\nrequired: ${meta.perm ?? `admin.${meta.mod}.read`}\n${operation ? `operation: ${operation}\n` : ''}status: not-available`}
      </Code>
    </LockBox>
  );
}

export function NotFoundBlock({ path }: { path: string }) {
  const { t, tf } = useI18n();
  return (
    <LockBox
      icon="compass"
      iconStyle={{ background: 'var(--surface2)', color: 'var(--muted)' }}
      title={
        <>
          <b className="h1">404</b>
          <br />
          <span className="h2">{t('This admin page does not exist')}</span>
        </>
      }
      titleClass=""
      actions={
        <>
          <GoBtn label="Go to dashboard" href="/dashboard" variant="primary" size="md" />
          <GoBtn label="Open page coverage" href="/_coverage" size="md" />
        </>
      }
    >
      <span className="sub">{tf('No route matches {path}. It may have moved, or the link is mistyped.', { path })}</span>
    </LockBox>
  );
}

export function Maintenance503() {
  const { t } = useI18n();
  return (
    <div className="card col" style={{ padding: 32, gap: 14, alignItems: 'center', textAlign: 'center' }}>
      <span className="tag warn">
        <Icon name="alert" size="sm" />
        {t('Static fallback · served without the database')}
      </span>
      <b className="h1">{t('Platform temporarily unavailable')}</b>
      <span className="t2" style={{ maxWidth: 560 }}>
        {t('The server returned 503. Maintenance, restore or a dependency failure may restrict access. Check authoritative status before retrying.')}
      </span>
      <div className="row" style={{ gap: 8 }}>
        <Button icon="refresh" onClick={() => window.location.reload()}>
          {t('Check status now')}
        </Button>
        <GoBtn label="External status page" href="/_fallback" variant="ghost" icon="ext" size="md" />
      </div>
    </div>
  );
}

export function RequestId({ id }: { id?: string }) {
  if (!id) return null;
  return (
    <code className="mono" dir="ltr">
      {id}
    </code>
  );
}

/** Renders the right state for a failure; null if the failure is mutation-scoped. */
export function FailureBlock({ error, onRetry, meta }: { error: ApiFailure; onRetry?: () => void; meta: RouteMeta }) {
  const { t, tf } = useI18n();
  switch (error.kind) {
    case 'validation':
      return <Box tone="danger"><b>{t('Validation failed. Your input is kept.')}</b>{error.details.map((issue) => <div key={issue.path}><Ltr>{issue.path}</Ltr> · {t(issue.code)}</div>)}</Box>;
    case 'conflict':
      return <Box tone="warning" action={onRetry ? <Button onClick={onRetry}>{t('Refresh & reapply')}</Button> : undefined}>{t('Someone else changed this record (409 revision conflict).')} {t('Your changes were not saved. Compare the current server state, then reapply.')}</Box>;
    case 'unauthorized':
      return <SessionExpired />;
    case 'forbidden':
      return <Forbidden perm={meta.perm} />;
    case 'not_found':
      return <NotFoundBlock path={typeof window === 'undefined' ? meta.path : window.location.pathname} />;
    case 'not_connected':
      return <NotConnected meta={meta} operation={error.operation} />;
    case 'maintenance':
      return <Maintenance503 />;
    case 'rate_limited':
      return <RateLimited seconds={error.retryAfter ?? 30} onRetry={onRetry} />;
    case 'offline':
    case 'network':
      return (
        <div className="banner dng" role="alert">
          <Icon name="alert" size="sm" />
          <span className="f1">{error.kind === 'offline' ? t('You are offline. Actions are paused and will not be retried automatically.') : t('Network error. Nothing was changed.')}</span>
          {onRetry ? (
            <Button size="sm" onClick={onRetry}>
              {t('Check connection')}
            </Button>
          ) : null}
        </div>
      );
    default:
      return (
        <Box
          tone="danger"
          action={
            onRetry ? (
              <Button size="sm" icon="refresh" onClick={onRetry}>
                {t('Retry')}
              </Button>
            ) : undefined
          }
        >
          <b>{t('The server could not load this page (500).')}</b> {t('Nothing was changed. Request ID')} <RequestId id={error.requestId} />. {t('Retry, or share the request ID with engineering.')}
          {error.status && error.status !== 500 ? <> {tf('Server returned {status}. Nothing was changed.', { status: error.status })}</> : null}
        </Box>
      );
  }
}

function RateLimited({ seconds, onRetry }: { seconds: number; onRetry?: () => void }) {
  const { t, tf } = useI18n();
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);
  return (
    <Box
      tone="warning"
      action={
        <Button size="sm" disabled={left > 0} onClick={onRetry}>
          {left > 0 ? tf('Retry in {seconds}s', { seconds: left }) : t('Retry')}
        </Button>
      }
    >
      <b>{t('Too many requests (429).')}</b> {tf('Try again in {seconds}s.', { seconds: left })} {t('Nothing was submitted twice.')}
    </Box>
  );
}

/**
 * PageState: loading → skeleton; failure → matrix block; offline with cached
 * data → banner + data; otherwise renders children(data).
 */
export function PageState<D>({ q, children, skeleton }: { q: UseQueryResult<D, ApiFailure>; children: (d: D) => ReactNode; skeleton?: ReactNode }) {
  const { meta } = usePage();
  const { t } = useI18n();
  const online = useOnline();
  const auth = useAuth();
  if (q.isPending && q.fetchStatus !== 'idle') return <>{skeleton ?? <LoadingBlock />}</>;
  if (q.isPending) return <NotConnected meta={meta} />;
  if (q.isError && q.data === undefined) {
    if (q.error.kind === 'unauthorized') auth.report(q.error);
    return <FailureBlock error={q.error} onRetry={() => void q.refetch()} meta={meta} />;
  }
  return (
    <>
      {!online ? (
        <div className="banner dng" role="alert">
          <Icon name="alert" size="sm" />
          <span className="f1">
            {t('You are offline. Showing data cached at')} <Time iso={new Date(q.dataUpdatedAt).toISOString()} mode="t" />. {t('Actions are paused and will not be retried automatically.')}
          </span>
        </div>
      ) : null}
      {q.isError ? <FailureBlock error={q.error} onRetry={() => void q.refetch()} meta={meta} /> : null}
      {children(q.data as D)}
    </>
  );
}

/** Not-connected page body in Live mode for routes without an approved contract. */
export function ContractGate({ children }: { children: ReactNode }) {
  const { meta } = usePage();
  const connected = useConnected();
  if (!connected) return <NotConnected meta={meta} />;
  return <>{children}</>;
}

export function KvBlock({ pairs }: { pairs: Parameters<typeof Kv>[0]['pairs'] }) {
  return <Kv pairs={pairs} />;
}

export { Ltr };
