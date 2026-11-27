'use client';
/** App shell — port of sidebar()/topbar()/bottomTabs()/maintBanner() in prototype-src/shell.js. */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Avatar, Button, Icon, cx } from '@/components/og';
import { Dialog, useToast } from '@/components/admin/overlay';
import { Ltr, Rel, Tag, type TagTone } from '@/components/admin/primitives';
import { ENVIRONMENT_LABEL } from '@/api/config';
import { useAuth, useRole } from '@/core/auth';
import { useAdminQuery, useMode, useProvisional, useTransport } from '@/core/data';
import { useI18n, usePrefs } from '@/core/prefs';
import { tzOffsetLabel } from '@/lib/format';
import { can } from '@/lib/permissions';
import { MODULES, NAV_GROUPS } from '@/routes/modules';
import type { ModuleKey } from '@/routes/types';
import { MockBanner } from './MockBanner';
import { setMaintenanceMode, type MaintenanceMode } from '@/core/maintenance';
import { LiveApiStatus, LiveMaintenanceBanner, LiveNotifications } from './live-status';

/** Marks shell background reads so a forced Mock outcome targets the page request instead. */
const SHELL_READ = { shell: true };

type NavKey = Exclude<ModuleKey, 'system'>;
const MOCK_BADGES: Partial<Record<NavKey, number>> = { security: 3, support: 12, moderation: 7 };

export function Sidebar({ active, open, onClose }: { active: string; open: boolean; onClose: () => void }) {
  const { t, n } = useI18n();
  const role = useRole();
  const mode = useMode();
  const { session } = useAuth();
  const item = (k: NavKey) => {
    const m = MODULES[k];
    const financialOnly = k === 'analytics' && !can(role, m.perm) && can(role, 'admin.analytics.financial.read');
    const ok = can(role, m.perm) || financialOnly;
    const on = active === k;
    const badge = process.env.NODE_ENV !== 'production' && mode === 'mock' ? MOCK_BADGES[k] : undefined;
    return (
      <Link key={k} className={cx('nav', on && 'on')} href={financialOnly ? '/analytics/revenue' : m.home} aria-current={on ? 'page' : undefined} title={ok ? t(m.label) : `${t(m.label)} — ${t('No permission')}`} onClick={onClose}>
        <Icon name={m.icon} />
        <span className="f1">{t(m.label)}</span>
        {!ok ? (
          <Icon name="lock" size="sm" className="lk" />
        ) : badge ? (
          <span className="tag warn" style={{ padding: '0 7px' }}>
            <Ltr>{n(badge)}</Ltr>
          </span>
        ) : null}
      </Link>
    );
  };
  return (
    <nav className={cx('side', open && 'open')} aria-label={t('Platform Admin')} id="side">
      <div className="brand">
        <span className="mk">
          <Icon name="cal" />
        </span>
        <b>
          Mehran Planner
          <br />
          <span className="sub" style={{ fontFamily: 'var(--f-ui)', fontWeight: 500 }}>
            {t('Platform Admin')}
          </span>
        </b>
      </div>
      {NAV_GROUPS.map((g) => (
        <span key={g} style={{ display: 'contents' }}>
          <span className="gl">{t(g)}</span>
          {(Object.keys(MODULES) as NavKey[]).filter((k) => MODULES[k].group === g).map(item)}
        </span>
      ))}
      <span className="gl">{t('Account')}</span>
      <Link className={cx('nav', active === 'account' && 'on')} href="/account/profile" onClick={onClose}>
        <Icon name="users" />
        <span className="f1">{t('My account')}</span>
      </Link>
      <Link className={cx('nav', active === 'operators' && 'on')} href="/admin-operators" onClick={onClose}>
        <Icon name="key" />
        <span className="f1">{t('Admin operators')}</span>
        {role !== 'SUPER_ADMIN' ? <Icon name="lock" size="sm" className="lk" /> : null}
      </Link>
      <Link className={cx('nav', active === 'coverage' && 'on')} href="/_coverage" onClick={onClose}>
        <Icon name="checkc" />
        <span className="f1">{t('Page coverage')}</span>
      </Link>
      <div className="who">
        <Avatar name={role ?? '?'} />
        <div className="col" style={{ minWidth: 0 }}>
          <b style={{ fontSize: 13 }} dir="ltr">
            {session ? session.id.slice(0, 8) : '—'}
          </b>
          <span className="sub">{role ? t(role) : ''}</span>
        </div>
      </div>
    </nav>
  );
}

interface Notif {
  module: string;
  tone: TagTone;
  text: string;
  href: string;
  at: string;
}

function useOutside(ref: React.RefObject<HTMLElement | null>, on: boolean, close: () => void) {
  useEffect(() => {
    if (!on) return;
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', k);
    return () => {
      document.removeEventListener('mousedown', h);
      document.removeEventListener('keydown', k);
    };
  }, [ref, on, close]);
}

function GlobalSearch() {
  const { t } = useI18n();
  const tr = useTransport();
  const role = useRole();
  const [q, setQ] = useState('');
  const [deb, setDeb] = useState('');
  const box = useRef<HTMLDivElement>(null);
  useOutside(box, !!q, () => setQ(''));
  useEffect(() => {
    const id = setTimeout(() => setDeb(q.trim()), 300);
    return () => clearTimeout(id);
  }, [q]);
  const canUsers = can(role, 'admin.users.read');
  const canWs = can(role, 'admin.workspaces.read');
  const res = useAdminQuery(
    ['global-search', deb],
    async (signal) => {
      const [u, w] = await Promise.all([
        canUsers ? tr.users.list({ search: deb, limit: 4 }, { signal }) : Promise.resolve({ items: [], nextCursor: null }),
        canWs ? tr.workspaces.list({ search: deb, limit: 3 }, { signal }) : Promise.resolve({ items: [], nextCursor: null }),
      ]);
      return [
        ...u.items.map((x) => ['users', x.name, x.email, `/users/${x.id}`] as const),
        ...w.items.map((x) => ['layers', x.profile?.title ?? x.id, `${x.type} · ${x.id}`, `/workspaces/${x.id}`] as const),
      ];
    },
    { enabled: deb.length >= 2 && (canUsers || canWs) },
  );
  return (
    <div className="srch" role="search" ref={box}>
      <Icon name="search" size="sm" />
      <input className="in" type="search" placeholder={t('Search users, workspaces, tickets, invoices by ID or name')} aria-label={t('Global scoped search')} value={q} onChange={(e) => setQ(e.target.value)} />
      {q ? (
        <div className="menu" style={{ insetInlineStart: 0, insetInlineEnd: 'auto', width: '100%' }} role="listbox">
          <span className="sub" style={{ padding: '6px 10px' }}>
            {t('Metadata only · results limited to modules your role can open')}
          </span>
          {res.isFetching ? (
            <span className="sub" style={{ padding: 10 }}>
              {t('Loading')}
            </span>
          ) : res.data?.length ? (
            res.data.map((r) => (
              <Link key={r[3]} className="mi" href={r[3]} onClick={() => setQ('')}>
                <Icon name={r[0]} size="sm" />
                <span className="col">
                  <b style={{ fontSize: 13 }}>{r[1]}</b>
                  <span className="sub" dir="ltr" style={{ textAlign: 'start' }}>
                    {r[2]}
                  </span>
                </span>
              </Link>
            ))
          ) : (
            <span className="sub" style={{ padding: 10 }}>
              {t('No matching entities')}
            </span>
          )}
        </div>
      ) : null}
    </div>
  );
}

function Notifications() {
  const { t, n } = useI18n();
  const mode = useMode();
  const [open, setOpen] = useState(false);
  const q = useProvisional<Notif[]>('system.notifications', SHELL_READ);
  const count = q.data?.length;
  return (
    <>
      <span className="rel">
        <Button iconOnly icon="bell" variant="ghost" aria-label={t('Notifications')} onClick={() => setOpen(true)} />
        {count ? (
          <span className="pill-n" style={{ position: 'absolute', top: -4, insetInlineEnd: -4 }}>
            {n(count)}
          </span>
        ) : null}
      </span>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('Notifications')} footer={<Button onClick={() => setOpen(false)}>{t('Close')}</Button>}>
        {mode === 'live' ? (
          <LiveNotifications />
        ) : (
          (q.data ?? []).map((x, i) => (
            <Link key={i} className="msg" href={x.href} style={{ display: 'block', color: 'inherit', textDecoration: 'none' }} onClick={() => setOpen(false)}>
              <div className="mh">
                <Tag label={x.module} tone={x.tone} />
                <span className="f1" />
                <Rel iso={x.at} />
              </div>
              {t(x.text)}
            </Link>
          ))
        )}
      </Dialog>
    </>
  );
}

function UserMenu() {
  const { t, date } = useI18n();
  const { prefs, setPrefs } = usePrefs();
  const { session, signOut } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useOutside(box, open, () => setOpen(false));
  return (
    <span className="rel" ref={box}>
      <Button size="sm" icon="users" className="ltrb" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {session ? t(session.role) : t('Account')}
      </Button>
      {open ? (
        <div className="menu" role="menu">
          <div style={{ padding: '8px 10px' }} className="col">
            <b style={{ fontSize: 13 }} dir="ltr">
              {session?.id}
            </b>
            <span className="sub">
              {session ? t(session.role) : ''} · {t('session expires')} {session ? date(session.expiresAt, 't') : '—'}
            </span>
          </div>
          <hr className="hr" />
          <Link className="mi" href="/account/profile" role="menuitem" onClick={() => setOpen(false)}>
            <Icon name="users" size="sm" />
            {t('Profile')}
          </Link>
          <Link className="mi" href="/account/sessions" role="menuitem" onClick={() => setOpen(false)}>
            <Icon name="mobile" size="sm" />
            {t('My sessions')}
          </Link>
          <Link className="mi" href="/account/security" role="menuitem" onClick={() => setOpen(false)}>
            <Icon name="shield" size="sm" />
            {t('MFA & security')}
          </Link>
          <Link className="mi" href="/_support" role="menuitem" onClick={() => setOpen(false)}>
            <Icon name="help" size="sm" />
            {t('Admin help & support')}
          </Link>
          <hr className="hr" />
          <div className="row wrap" style={{ gap: 6, padding: '4px 10px' }}>
            <div className="seg" role="group" aria-label={t('Language')}>
              <button type="button" aria-pressed={prefs.lang === 'en'} onClick={() => setPrefs({ lang: 'en' })}>
                EN
              </button>
              <button type="button" aria-pressed={prefs.lang === 'fa'} onClick={() => setPrefs({ lang: 'fa' })}>
                فا
              </button>
            </div>
            <div className="seg" role="group" aria-label={t('Theme')}>
              <button type="button" aria-pressed={prefs.theme === 'dark'} onClick={() => setPrefs({ theme: 'dark' })}>
                {t('Dark')}
              </button>
              <button type="button" aria-pressed={prefs.theme === 'light'} onClick={() => setPrefs({ theme: 'light' })}>
                {t('Light')}
              </button>
            </div>
          </div>
          <hr className="hr" />
          <button
            className="mi"
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setConfirm(true);
            }}
          >
            <Icon name="logout" size="sm" className="flip" />
            {t('Sign out')}
          </button>
        </div>
      ) : null}
      <Dialog
        open={confirm}
        kind="modal"
        title={t('Sign out')}
        busy={busy}
        onClose={() => setConfirm(false)}
        footer={
          <>
            <Button onClick={() => setConfirm(false)} disabled={busy}>
              {t('Cancel')}
            </Button>
            <Button
              variant="primary"
              loading={busy}
              onClick={async () => {
                setBusy(true);
                await signOut().catch(() => toast(t('Local admin data was cleared, but server logout could not be confirmed. Retry sign-out when the connection is restored.'), 'danger'));
                setBusy(false);
                setConfirm(false);
                router.push('/auth/sign-in');
              }}
            >
              {t('Sign out')}
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>{t('End this admin session on this device? Your Planner (client) session is separate and is not affected.')}</p>
      </Dialog>
    </span>
  );
}

function ApiStatus() {
  const { t } = useI18n();
  const { status } = useAuth();
  const mode = useMode();
  const ok = status === 'authenticated';
  if (mode === 'live') return <LiveApiStatus />;
  return (
    <Link className={`tag ${ok ? 'ok' : 'dng'} hide-sm`} href="/operations/health" title={t('API status — open System Health')}>
      <span className="dot" />
      {mode === 'mock' ? t('Mock mode') : ok ? t('API reachable') : t('API unreachable')}
    </Link>
  );
}

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { t } = useI18n();
  const { prefs } = usePrefs();
  return (
    <div className="topbar">
      <Button iconOnly icon="menu" variant="ghost" className="mtoggle" aria-label={t('Menu')} onClick={onMenu} aria-controls="side" />
      <GlobalSearch />
      <span className="f1" />
      <span className="tag info hide-sm" title={t('Current environment')}>
        <Icon name="server" size="sm" />
        {t(ENVIRONMENT_LABEL)}
      </span>
      <ApiStatus />
      <span className="tag hide-sm" title={t('Display timezone. API timestamps stay UTC.')}>
        <Icon name="clock" size="sm" />
        <span dir="ltr">
          {prefs.tz} · {tzOffsetLabel(prefs.tz)}
        </span>
      </span>
      <Notifications />
      <UserMenu />
    </div>
  );
}

export function BottomTabs({ active, onMore }: { active: string; onMore: () => void }) {
  const { t } = useI18n();
  const tabs: Array<[string, string, string, string]> = [
    ['dashboard', 'home', '/dashboard', 'Dashboard'],
    ['users', 'users', '/users', 'Users'],
    ['support', 'chat', '/support', 'Support'],
    ['billing', 'dollar', '/billing', 'Billing'],
  ];
  return (
    <nav className="bt" aria-label={t('Quick navigation')}>
      {tabs.map((x) => (
        <Link key={x[0]} href={x[2]} className={active === x[0] ? 'on' : ''}>
          <Icon name={x[1]} />
          {t(x[3])}
        </Link>
      ))}
      <a
        href="#side"
        onClick={(e) => {
          e.preventDefault();
          onMore();
        }}
      >
        <Icon name="menu" />
        {t('More')}
      </a>
    </nav>
  );
}

/** MaintenanceNotice (spec §1.3). Live uses the generated public status contract. */
function MaintenanceBanner() {
  const { t } = useI18n();
  const dataMode = useMode();
  const q = useProvisional<{ mode: MaintenanceMode }>('settings.maintenance', SHELL_READ);
  const mode = q.data?.mode ?? 'off';
  useEffect(() => { if (dataMode === 'mock') setMaintenanceMode(mode); }, [mode, dataMode]);
  if (dataMode === 'live') return <LiveMaintenanceBanner />;
  if (mode === 'off') return null;
  const m: Record<Exclude<MaintenanceMode, 'off'>, [string, string]> = {
    notice: ['info', 'Scheduled maintenance (Notice): 26 Nov, 02:00–04:00 Asia/Tehran (estimated). The client app will switch to Read-only at start.'],
    readonly: ['warn', 'Read-only maintenance is active for the client app and admin mutations. Reads continue where the backend allows. Estimated completion 04:00 — advisory only.'],
    full: ['dng', 'Full maintenance is active for the client app. Users see the localized holding page. Reopening requires a passing health check — it never happens automatically at the ETA.'],
  };
  return (
    <div className={`banner ${m[mode][0]}`} role="status">
      <Icon name="alert" size="sm" />
      <span className="f1">{t(m[mode][1])}</span>
      <Link className="btn sm" href="/settings/maintenance">
        {t('Open control center')}
      </Link>
    </div>
  );
}

export function AppFrame({ active, children }: { active: string; children: ReactNode }) {
  const { t } = useI18n();
  const [navOpen, setNavOpen] = useState(false);
  return (
    <>
      <a className="sr" href="#main" style={{ position: 'absolute' }}>
        {t('Skip to content')}
      </a>
      <div className="app">
        <Sidebar active={active} open={navOpen} onClose={() => setNavOpen(false)} />
        <main className="main" id="main" tabIndex={-1}>
          <Topbar onMenu={() => setNavOpen((o) => !o)} />
          <MockBanner />
          <MaintenanceBanner />
          {children}
        </main>
      </div>
      {navOpen ? <button type="button" className="scrim" aria-label={t('Close')} style={{ position: 'fixed', zIndex: 44 }} onClick={() => setNavOpen(false)} /> : null}
      <BottomTabs active={active} onMore={() => setNavOpen(true)} />
    </>
  );
}
