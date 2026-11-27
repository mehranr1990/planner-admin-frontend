'use client';
/** 01 Admin account pages (P0): profile, own sessions, account security, operator directory. */
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/og';
import { useFlow } from '@/components/admin/flow';
import { Fld, Inp, Sel } from '@/components/admin/forms';
import { useToast } from '@/components/admin/overlay';
import { ActBtn, ContractGate, Frame, GoBtn, PageState } from '@/components/admin/page';
import { Box, Checklist, IdCopy, Kv, Ltr, PCard, Person, Rel, St, Tag, Time } from '@/components/admin/primitives';
import { DTable } from '@/components/admin/table';
import { useAuth } from '@/core/auth';
import { useAdminQuery, useMode, useProvisional, useTransport } from '@/core/data';
import { useI18n, usePrefs } from '@/core/prefs';
import { isValidTz } from '@/lib/prefs';

const TZS = ['Asia/Tehran', 'Europe/Berlin', 'UTC'];

export function ProfilePage() {
  const { t, tf } = useI18n();
  const { session, refresh } = useAuth();
  const { prefs, setPrefs } = usePrefs();
  const toast = useToast();
  const [initialRole] = useState(session?.role);
  const [loadedAt] = useState(() => Date.now());
  const [lang, setLang] = useState(prefs.lang);
  const [cal, setCal] = useState(prefs.calendar === 'auto' ? (prefs.lang === 'fa' ? 'jalali' : 'gregorian') : prefs.calendar);
  const [tz, setTz] = useState(prefs.tz);
  const [busy, setBusy] = useState(false);
  const na = <span className="sub">{t('Not provided by the API')}</span>;
  return (
    <Frame
      onRefresh={async () => {
        setBusy(true);
        await refresh();
        setBusy(false);
      }}
      refreshing={busy}
      updatedAt={loadedAt}
    >
      {session && initialRole && session.role !== initialRole ? (
        <Box tone="warning" action={<Button size="sm" onClick={() => window.location.reload()}>{t('Reload permissions')}</Button>}>
          {t('Your role was changed by another operator while this page was open. Permissions were refreshed; some actions may no longer be available.')}
        </Box>
      ) : null}
      <div className="grid g2">
        <PCard title="Operator identity">
          <Kv
            pairs={[
              ['Admin ID', session ? <IdCopy id={session.id} /> : '—'],
              ['Name', na],
              ['Email', na],
              ['Operator role', session ? <Tag label={session.role} tone="ai" /> : '—'],
              ['Status', <St key="s" s="active" />],
              ['MFA', <Tag key="m" label="Enrolled · TOTP" tone="ok" dot />],
              ['Session expires', <Time key="e" iso={session?.expiresAt} />],
              ['Display language', prefs.lang === 'fa' ? 'فارسی' : 'English'],
              ['Timezone', <Ltr key="tz">{prefs.tz}</Ltr>],
            ]}
          />
          <span className="sub">{t('Name and email are not returned by the admin session API yet.')}</span>
        </PCard>
        <PCard title="Editable profile" sub={t('Only fields allowed by the server are editable')}>
          <Fld label="Display name">
            <Inp disabled value="" title={t('Not connected yet — backend contract pending. No request will be sent.')} />
          </Fld>
          <Fld label="Preferred language">
            <Sel opts={[['en', 'English'], ['fa', 'Persian (فارسی)']]} value={lang} onValue={(v) => setLang(v as 'en' | 'fa')} />
          </Fld>
          <Fld label="Date display" help="Display only. API timestamps stay in UTC.">
            <Sel opts={[['gregorian', 'Gregorian'], ['jalali', 'Jalali (Persian calendar)']]} value={cal} onValue={(v) => setCal(v as 'gregorian' | 'jalali')} />
          </Fld>
          <Fld label="Timezone">
            <Sel raw opts={TZS.includes(tz) ? TZS : [tz, ...TZS]} value={tz} onValue={(v) => isValidTz(v) && setTz(v)} />
          </Fld>
          <Box tone="info">{t('Your role is changed only through the operator provisioning process. You cannot promote yourself.')}</Box>
          <span className="sub">{t('Display preferences are stored only in this browser.')}</span>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button
              variant="primary"
              onClick={() => {
                setPrefs({ lang, calendar: cal, tz });
                toast(t('Display preferences saved on this device'));
              }}
            >
              {t('Save display preferences')}
            </Button>
          </div>
          <span className="sub">{tf('Required capability: {perm}', { perm: 'admin profile update (not in OpenAPI)' })}</span>
        </PCard>
      </div>
    </Frame>
  );
}

export function SessionsPage() {
  const { t } = useI18n();
  const tr = useTransport();
  const flow = useFlow();
  const { report } = useAuth();
  const qc = useQueryClient();
  const router = useRouter();
  const q = useAdminQuery(['own-sessions'], () => tr.auth.listSessions());
  const refetch = () => void qc.invalidateQueries({ queryKey: ['own-sessions'] });
  const revokeOthers = () =>
    flow({
      title: 'Sign out all other sessions',
      action: 'auth.revokeOtherSessions',
      target: t('All other sessions'),
      impact: ['Both sessions end immediately; this session stays signed in'],
      noReason: true,
      internal: false,
      confirm: 'Sign out others',
      danger: true,
      run: async () => {
        await tr.auth.revokeOtherSessions();
      },
      onDone: refetch,
    });
  const revokeAll = () =>
    flow({
      title: 'Revoke all sessions',
      action: 'auth.revokeSessions',
      target: t('All sessions'),
      impact: ['All sessions including this one end immediately. You will be signed out.'],
      noReason: true,
      internal: false,
      confirm: 'Revoke and sign out',
      danger: true,
      run: async () => {
        await tr.auth.revokeSessions();
      },
      onDone: () => router.push('/auth/sign-in'),
    });
  return (
    <Frame
      onRefresh={refetch}
      refreshing={q.isFetching}
      updatedAt={q.dataUpdatedAt || undefined}
      actions={
        <>
          <ActBtn label="Sign out all other sessions" variant="danger" size="md" perm="admin.session.revoke" onClick={revokeOthers} />
          <ActBtn label="Revoke all sessions" size="md" perm="admin.session.revoke" onClick={revokeAll} />
        </>
      }
    >
      <PageState q={q}>
        {(rows) => (
          <DTable
            title="Active sessions"
            sub={
              <>
                {t('IP addresses are partially masked')} · {t('Current session cannot be identified from the API response. Revoking a session that is yours signs you out.')}
              </>
            }
            nopager
            rows={rows.map((s, i) => ({ ...s, id: s.id ?? `s${i}` }))}
            cols={[
              {
                k: 'dev',
                l: 'Device',
                r: (x) => (
                  <>
                    <b dir="auto">{x.userAgent ?? t('Unknown')}</b>
                    <span className="sub">
                      <IdCopy id={x.id} />
                    </span>
                  </>
                ),
              },
              { k: 'ip', l: 'Network', r: (x) => <Ltr>{x.ipAddress ?? '—'}</Ltr> },
              { k: 'c', l: 'Created', r: (x) => <Time iso={x.createdAt} /> },
              { k: 'l', l: 'Last active', r: (x) => <Rel iso={x.updatedAt} /> },
              { k: 'e', l: 'Expires', r: (x) => <Time iso={x.expiresAt} /> },
            ]}
            actions={(x) => (
              <ActBtn
                label="Revoke"
                variant="danger"
                perm="admin.session.revoke"
                onClick={() =>
                  flow({
                    title: 'Revoke session',
                    action: 'auth.revokeSession',
                    targetId: x.id,
                    target: <Ltr>{x.id}</Ltr>,
                    impact: ['The session can no longer refresh and ends on its next request'],
                    noReason: true,
                    internal: false,
                    confirm: 'Revoke session',
                    danger: true,
                    run: async () => {
                      await tr.auth.revokeSession(x.token);
                    },
                    onDone: () => {
                      refetch();
                      // If the revoked session was this one, the next request returns 401.
                      tr.auth.session().catch(report);
                    },
                  })
                }
              />
            )}
          />
        )}
      </PageState>
    </Frame>
  );
}

export function SecurityPage() {
  const { t } = useI18n();
  const { session } = useAuth();
  const mode = useMode();
  const unavailable = <span className="sub">{t('Unavailable')}</span>;
  return (
    <Frame noRefresh>
      <div className="grid g2">
        <PCard title="Multi-factor authentication">
          <Kv
            pairs={[
              ['Method', t('TOTP authenticator')],
              ['Status', <Tag key="s" label="Enrolled" tone="ok" dot />],
              ['Enrolled on', unavailable],
              ['Last verified', unavailable],
              ['Backup codes left', unavailable],
            ]}
          />
          <Box tone="info">{t('MFA cannot be turned off for admin operators. There is no disable shortcut.')}</Box>
          <div className="row wrap" style={{ gap: 8 }}>
            <ActBtn label="Regenerate backup codes" icon="refresh" size="md" connected={false} />
          </div>
        </PCard>
        <PCard title="If you lose your MFA device">
          <Checklist
            items={[
              [true, 'Use one of your backup codes on the MFA challenge'],
              [true, 'Otherwise request recovery: identity check + second Super Admin approval'],
              ['x', 'Support staff cannot reset your MFA'],
              ['x', 'No reset link is ever emailed'],
            ]}
          />
          <div className="row wrap" style={{ gap: 8 }}>
            <GoBtn label="Start recovery request" href="/auth/recovery" size="md" />
            <GoBtn label="Admin recovery queue" href="/security/admin-recovery" variant="ghost" size="md" />
          </div>
          {mode === 'live' ? <Box tone="warning">{t('Recovery API (P2) not connected yet: the request form is informational only.')}</Box> : null}
        </PCard>
        <PCard title="Session security guidance">
          <Checklist
            items={[
              [true, 'Admin sessions are separate from your Planner account'],
              ['w', 'Sensitive actions ask for a fresh MFA code'],
              [true, 'Sign out on shared devices; revoke unknown sessions in My sessions'],
            ]}
          />
          {session ? (
            <span className="sub">
              {t('Session expires')}: <Time iso={session.expiresAt} />
            </span>
          ) : null}
        </PCard>
        <PCard title="Lockout status">
          <Kv
            pairs={[
              ['Failed sign-ins (24h)', unavailable],
              ['Lockout', <Tag key="l" label="Not locked" tone="ok" dot />],
              ['Last password change', unavailable],
            ]}
          />
        </PCard>
      </div>
    </Frame>
  );
}

interface OperatorRow {
  id: string;
  name: string;
  role: string;
  status: string;
  mfa: string;
  prov: string;
  last: string;
}

export function OperatorsPage() {
  const { t } = useI18n();
  const q = useProvisional<OperatorRow[]>('operators.list');
  return (
    <Frame onRefresh={() => void q.refetch()} refreshing={q.isFetching} updatedAt={q.dataUpdatedAt || undefined}>
      <Box tone="info" action={<GoBtn label="Runbook reference" href="/_support" icon="doc" />}>
        <b>{t('Operator provisioning is a secured CLI process in P0.')}</b> {t('This page has no create button and never sends provisioning requests over HTTP. Role changes follow the operator runbook and are audited.')}
      </Box>
      <ContractGate>
        <PageState q={q}>
          {(rows) => (
            <DTable
              title="Operators"
              rows={rows}
              total={rows.length}
              cols={[
                { k: 'name', l: 'Operator', r: (x) => <Person name={x.name} sub={x.id} /> },
                { k: 'role', l: 'Operator role', r: (x) => <Tag label={x.role} tone="ai" /> },
                { k: 'status', l: 'Status', r: (x) => <St s={x.status} /> },
                { k: 'mfa', l: 'MFA', r: (x) => <Tag label={x.mfa} tone={x.mfa === 'Enrolled' ? 'ok' : 'warn'} dot /> },
                { k: 'prov', l: 'Provisioning / recovery', r: (x) => t(x.prov) },
                { k: 'last', l: 'Last sign-in', r: (x) => <Rel iso={x.last} /> },
              ]}
              actions={(x) => <GoBtn label="Audit" href={`/audit?actorId=${encodeURIComponent(x.id)}`} variant="ghost" />}
            />
          )}
        </PageState>
      </ContractGate>
    </Frame>
  );
}
