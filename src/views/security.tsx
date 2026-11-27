'use client';
/** 06 Security (P2) — no approved contract: Live shows "Not connected yet"; Mock uses fixtures. */
import { useState } from 'react';
import { Button, Icon } from '@/components/og';
import { HBars, LineChart } from '@/components/admin/charts';
import { DetailHeader } from '@/components/admin/detail';
import { Chips, Fld, Inp, LTabs, Sel, Seg } from '@/components/admin/forms';
import { Dialog } from '@/components/admin/overlay';
import { GoBtn } from '@/components/admin/page';
import { Box, Checklist, DiffTable, IdCopy, Kpis, Kv, Ltr, PCard, Person, Rel, St, Steps, Tag, Time, Timeline } from '@/components/admin/primitives';
import { DTable } from '@/components/admin/table';
import type { AdminUser } from '@/api/types';
import { useAdminQuery, useMode, useProvisional, useTransport } from '@/core/data';
import { useI18n } from '@/core/prefs';
import { formatDayLabel } from '@/lib/format';
import { UserCell } from './identity-shared';
import { PBtn, ProvPage, useFilteredRows, useProvAction, useProvFlow } from './prov';

interface Overview {
  kpis: Record<'events' | 'failed' | 'lockouts' | 'highCases' | 'approvals' | 'recovery' | 'sessions' | 'rateLimited', number>;
  labels: string[];
  failures: { users: number[]; admins: number[] };
  byType: Array<[string, number]>;
  recent: Array<{ id: string; t: string; tg: string; sev: string; at: string; type: string }>;
}

export function SecurityOverviewPage() {
  const { t, n, fmt } = useI18n();
  const [per, setPer] = useState('7d');
  return (
    <ProvPage<Overview> fixture="security.overview" params={{ per }} actions={<Seg label="Period" value={per} onValue={setPer} opts={[['24h', '24h'], ['7d', '7 days'], ['30d', '30 days']]} />}>
      {(d) => (
        <>
          <Kpis
            items={[
              { icon: 'shield', label: 'Security events (7d)', value: n(d.kpis.events), href: '/audit?category=Security' },
              { icon: 'x', label: 'Failed sign-ins (7d)', value: n(d.kpis.failed), trend: 'down', delta: '+6%' },
              { icon: 'lock', label: 'Account lockouts (7d)', value: n(d.kpis.lockouts), trend: 'flat', delta: '±0' },
              { icon: 'alert', label: 'Open high-severity cases', value: n(d.kpis.highCases), href: '/moderation?prio=high' },
              { icon: 'users', label: 'Pending approvals', value: n(d.kpis.approvals), href: '/security/approvals' },
              { icon: 'key', label: 'Admin recovery requests', value: n(d.kpis.recovery), href: '/security/admin-recovery' },
              { icon: 'mobile', label: 'Active user sessions', value: n(d.kpis.sessions) },
              { icon: 'clock', label: 'Rate-limited requests (7d)', value: n(d.kpis.rateLimited) },
            ]}
          />
          <div className="grid g2">
            <PCard title="Authentication failures" sub={t('Per day · Planner users vs admin operators')}>
              <LineChart
                labels={d.labels.map((x) => formatDayLabel(fmt, new Date(`${x}T12:00:00Z`)))}
                series={[
                  { name: 'Planner users', data: d.failures.users },
                  { name: 'Admin operators', data: d.failures.admins },
                ]}
                label="Authentication failures"
              />
            </PCard>
            <PCard title="Events by type" sub={t('Last 7 days')}>
              <HBars rows={d.byType} />
            </PCard>
          </div>
          <RecentEvents rows={d.recent} />
        </>
      )}
    </ProvPage>
  );
}

function RecentEvents({ rows }: { rows: Overview['recent'] }) {
  const { t } = useI18n();
  const f = useFilteredRows(rows, ['type', 'sev']);
  return (
    <DTable
      title="Recent security events"
      nopager
      rows={f.rows}
      filtered={f.filtered}
      onClear={f.reset}
      filters={[
        { k: 'type', l: 'Event type', o: [['auth', 'Authentication'], ['session', 'Session'], ['approval', 'Approval'], ['recovery', 'Recovery']] },
        { k: 'sev', l: 'Severity', o: [['high', 'High'], ['medium', 'Medium'], ['low', 'Low']] },
      ]}
      cols={[
        { k: 't', l: 'Event', r: (x) => t(x.t) },
        { k: 'tg', l: 'Target', r: (x) => <IdCopy id={x.tg} /> },
        { k: 'sev', l: 'Severity', r: (x) => <St s={x.sev} /> },
        { k: 'at', l: 'Time', r: (x) => <Time iso={x.at} /> },
      ]}
      actions={(x) => <GoBtn label="Open" href={`/audit/${x.id}`} />}
    />
  );
}

export function SecuritySessionsPage() {
  const { t, n } = useI18n();
  const tr = useTransport();
  const mode = useMode();
  const pflow = useProvFlow();
  const [s, setS] = useState('');
  const [user, setUser] = useState<AdminUser | null>(null);
  const search = useAdminQuery(['sec-user-search', s], (signal) => tr.users.list({ search: s, limit: 5 }, { signal }), { enabled: mode === 'mock' && s.trim().length >= 2 });
  const sessions = useProvisional<{ user: AdminUser | null; sessions: Array<{ id: string; dev: string; c: string; l: string; e: string }> }>('security.userSessions', { user: user?.id });
  return (
    <ProvPage<unknown> fixture="security.overview">
      {() => (
        <>
          <PCard>
            <div className="row wrap" style={{ gap: 10, alignItems: 'flex-end' }}>
              <Fld label="Find user" className="f1">
                <Inp ph="Email or user ID" ltr value={s} onValue={setS} />
              </Fld>
              <Fld label="Scope">
                <Sel opts={[['all', 'All Planner sessions'], ['web', 'Web only'], ['mobile', 'Mobile only']]} defaultValue="all" />
              </Fld>
            </div>
            <div className="col" style={{ gap: 6 }}>
              {(search.data?.items ?? []).map((u) => (
                <button key={u.id} type="button" className="chip" aria-pressed={user?.id === u.id} onClick={() => setUser(u)} style={{ justifyContent: 'flex-start', borderRadius: 12, padding: '8px 10px' }}>
                  <UserCell u={u} />
                </button>
              ))}
            </div>
          </PCard>
          {user && sessions.data ? (
            <>
              <DetailHeader
                avatar={user.name}
                title={user.name}
                id={user.id}
                state={<St s={user.status} />}
                meta={
                  <span>
                    <Ltr>{n(sessions.data.sessions.length)}</Ltr> {t('active sessions')}
                  </span>
                }
                actions={
                  <>
                    <PBtn label="Revoke all sessions" variant="danger" size="md" perm="admin.security.user_sessions.revoke" onClick={() => pflow({ title: 'Revoke all user sessions', op: 'security.users.revokeSessions', targetId: user.id, target: <UserCell u={user} />, impact: ['All Planner sessions for this user end; refresh tokens stop working', 'User can sign in again unless suspended'], publicReason: false, confirm: 'Revoke sessions', danger: true, mfa: true })} />
                    <PBtn label="Block sign-in" size="md" perm="admin.security.user_login.restrict" onClick={() => pflow({ title: 'Block sign-in', op: 'security.users.blockLogin', targetId: user.id, target: <UserCell u={user} />, impact: ['User cannot sign in until unblocked', 'Existing sessions are revoked', 'Owned Workspaces keep working for other members'], mfa: true, confirm: 'Block sign-in', danger: true })} />
                    <PBtn label="Start secure recovery" size="md" perm="admin.security.user_recovery.initiate" onClick={() => pflow({ title: 'Send recovery email', op: 'security.users.recovery', targetId: user.id, target: <UserCell u={user} />, impact: ['A standard password-reset email is sent to the verified address', 'The link is never shown to operators'], publicReason: false, confirm: 'Send recovery email', mfa: true })} />
                  </>
                }
              />
              <DTable
                title="Planner sessions"
                sub={t('Realm: Planner client. Admin sessions are never listed here.')}
                nopager
                rows={sessions.data.sessions}
                cols={[
                  { k: 'dev', l: 'Client', r: (x) => (<><b>{x.dev}</b><span className="sub"><IdCopy id={x.id} /></span></>) },
                  { k: 'c', l: 'Created', r: (x) => <Time iso={x.c} /> },
                  { k: 'l', l: 'Last refresh', r: (x) => <Rel iso={x.l} /> },
                  { k: 'e', l: 'Expires', r: (x) => <Time iso={x.e} /> },
                ]}
                actions={(x) => <PBtn label="Revoke" variant="danger" perm="admin.security.user_sessions.revoke" onClick={() => pflow({ title: 'Revoke session', op: 'security.users.revokeSession', targetId: x.id, target: t('1 Planner session'), impact: ['The session cannot refresh and ends on its next request'], publicReason: false, confirm: 'Revoke', danger: true })} />}
              />
              <Box tone="info">{t('Revoked sessions cannot refresh. If the user is not blocked they can sign in again with their password and MFA.')}</Box>
            </>
          ) : null}
        </>
      )}
    </ProvPage>
  );
}

interface Approval {
  id: string;
  act: string;
  tgt: string;
  by: string;
  at: string;
  exp: string;
  st: string;
  dig: string;
  rv: string | null;
  self: boolean;
  stale: boolean;
  diff?: Array<[string, string, string]>;
}

export function ApprovalsPage() {
  const { t, n } = useI18n();
  const [tab, setTab] = useState('pending');
  const [open, setOpen] = useState<Approval | null>(null);
  return (
    <ProvPage<Approval[]> fixture="security.approvals">
      {(all) => {
        const rows = all.filter((a) => tab === 'all' || a.st === tab);
        return (
          <>
            <LTabs
              value={tab}
              onValue={setTab}
              opts={[
                ['pending', 'Pending', <Ltr key="p">{n(all.filter((a) => a.st === 'pending').length)}</Ltr>],
                ['approved', 'Approved'],
                ['denied', 'Denied'],
                ['expired', 'Expired'],
                ['all', 'All'],
              ]}
            />
            <DTable
              nopager
              rows={rows}
              cols={[
                { k: 'id', l: 'Request', r: (a) => <IdCopy id={a.id} /> },
                { k: 'act', l: 'Action', r: (a) => (<><b>{t(a.act)}</b><span className="sub">{t('Digest')} <code className="mono" dir="ltr">{a.dig}</code></span></>) },
                { k: 'tgt', l: 'Target', r: (a) => <code className="mono" dir="ltr">{a.tgt}</code> },
                { k: 'by', l: 'Requested by', r: (a) => (<>{a.by}{a.self ? <> <Tag label="You" tone="ai" /></> : null}</>) },
                { k: 'exp', l: 'Expires', r: (a) => (a.st === 'pending' ? <Time iso={a.exp} /> : '—') },
                { k: 'st', l: 'Status', r: (a) => (<span className="row wrap" style={{ gap: 4 }}><St s={a.st === 'pending' ? 'pending approval' : a.st} />{a.stale ? <Tag label="Target changed" tone="warn" /> : null}</span>) },
                { k: 'rv', l: 'Reviewer', r: (a) => a.rv ?? '—' },
              ]}
              actions={(a) => (
                <Button size="sm" variant={a.st === 'pending' ? 'primary' : undefined} onClick={() => setOpen(a)}>
                  {t(a.st === 'pending' ? 'Review' : 'View')}
                </Button>
              )}
            />
            {open ? <ReviewDrawer a={open} onClose={() => setOpen(null)} /> : null}
          </>
        );
      }}
    </ProvPage>
  );
}

function ReviewDrawer({ a, onClose }: { a: Approval; onClose: () => void }) {
  const { t } = useI18n();
  const pflow = useProvFlow();
  const pend = a.st === 'pending';
  const blocked = a.self || a.stale;
  const decide = (approve: boolean) => {
    onClose();
    pflow({
      title: approve ? 'Approve' : 'Reject',
      op: approve ? 'security.approvals.approve' : 'security.approvals.reject',
      targetId: a.id,
      target: `${a.id} · ${t(a.act)}`,
      current: [['Action digest', <code key="d" className="mono" dir="ltr">{a.dig}</code>]],
      publicReason: false,
      mfa: true,
      confirm: approve ? 'Approve' : 'Reject',
      danger: !approve,
      done: approve ? 'Approved' : 'Rejected',
    });
  };
  return (
    <Dialog
      open
      wide
      onClose={onClose}
      title={`${t('Review')} ${a.id}`}
      footer={
        pend ? (
          <>
            <PBtn label="Reject" variant="danger" size="md" perm="admin.security.critical.approve" disabled={blocked} onClick={() => decide(false)} />
            <PBtn label="Approve" variant="primary" size="md" perm="admin.security.critical.approve" disabled={blocked} onClick={() => decide(true)} />
          </>
        ) : (
          <Button onClick={onClose}>{t('Close')}</Button>
        )
      }
    >
      <Kv
        pairs={[
          ['Action', t(a.act)],
          ['Target', <code key="t" className="mono" dir="ltr">{a.tgt}</code>],
          ['Action digest', <code key="d" className="mono" dir="ltr">{a.dig}</code>],
          ['Requested by', a.by],
          ['Requested', <Time key="r" iso={a.at} />],
          ['Expires', <Time key="e" iso={a.exp} />],
          ['Status', <St key="s" s={pend ? 'pending approval' : a.st} />],
        ]}
      />
      {a.diff ? <DiffTable rows={a.diff} /> : null}
      {a.stale ? <Box tone="warning">{t('The target changed after this request was created. Approving is blocked; the requester must create a new request.')}</Box> : null}
      {a.self ? <Box tone="danger">{t('You created this request. A different operator must review it.')}</Box> : null}
      <Timeline items={[{ t: 'Requested', m: <>{a.by} · <Time iso={a.at} /></> }, ...(a.rv ? [{ t: a.st === 'approved' ? 'Approved' : 'Denied', tone: (a.st === 'approved' ? 'ok' : 'dng') as 'ok' | 'dng', m: a.rv }] : a.st === 'expired' ? [{ t: 'Expired without review', m: <Time iso={a.exp} /> }] : [])]} />
    </Dialog>
  );
}

interface Recovery {
  id: string;
  op: string;
  opid: string;
  stg: number;
  at: string;
  ev: number;
  checklist?: Array<[true | 'w', string]>;
  evidence?: string[];
}
const REC_STAGES = ['Requested', 'Identity verification', 'Second approval', 'Re-enrollment', 'Completed'];

export function AdminRecoveryPage() {
  const { t, n } = useI18n();
  const pflow = useProvFlow();
  const act = useProvAction();
  const [open, setOpen] = useState<Recovery | null>(null);
  return (
    <ProvPage<Recovery[]> fixture="security.recovery">
      {(rows) => (
        <>
          <DTable
            nopager
            rows={rows}
            cols={[
              { k: 'id', l: 'Request', r: (x) => <IdCopy id={x.id} /> },
              { k: 'op', l: 'Operator', r: (x) => <Person name={x.op} sub={x.opid} /> },
              { k: 'stg', l: 'Stage', r: (x) => <Tag label={REC_STAGES[x.stg]} tone={x.stg === 4 ? 'ok' : 'warn'} dot /> },
              { k: 'ev', l: 'Evidence', num: true, r: (x) => <Ltr>{n(x.ev)}</Ltr> },
              { k: 'at', l: 'Created', r: (x) => <Time iso={x.at} /> },
            ]}
            actions={(x) => (
              <Button size="sm" variant="primary" onClick={() => setOpen(x)}>
                {t('Open')}
              </Button>
            )}
          />
          <Dialog
            open={!!open}
            wide
            onClose={() => setOpen(null)}
            title={`${t('Recovery')} ${open?.id ?? ''}`}
            footer={
              <>
                <PBtn label="Mark evidence insufficient" variant="danger" size="md" onClick={() => open && void act('security.recovery.insufficient', open.id, 'Server confirmed')} />
                <PBtn
                  label="Approve recovery"
                  variant="primary"
                  size="md"
                  onClick={() => {
                    const o = open;
                    setOpen(null);
                    if (o) pflow({ title: 'Approve admin MFA recovery', op: 'security.recovery.approve', targetId: o.id, target: o.opid, impact: ['Operator must re-enroll MFA at next sign-in through the provider flow', 'Old MFA factor is invalidated; no reset code is shown to anyone'], mfa: true, publicReason: false, confirm: 'Approve recovery' });
                  }}
                />
              </>
            }
          >
            {open ? (
              <>
                <Steps list={REC_STAGES} cur={open.stg} />
                <PCard title="Identity verification checklist">
                  <Checklist items={open.checklist ?? []} />
                </PCard>
                <PCard title="Evidence" sub={t('Owner-supplied only · PDF/PNG up to 10 MB · never rendered inline')}>
                  {(open.evidence ?? []).map((f) => (
                    <div key={f} className="row" style={{ gap: 8 }}>
                      <Icon name="doc" size="sm" className="mut" />
                      <span className="f1" dir="ltr" style={{ textAlign: 'start' }}>
                        {f}
                      </span>
                      <PBtn label="Download (audited)" variant="ghost" icon="download" onClick={() => void act('security.recovery.evidenceDownload', f, 'Download audited')} />
                    </div>
                  ))}
                </PCard>
                <Box tone="info" icon="users">
                  {t('Second approval: waiting for a Super Admin other than the requester and the verifier.')}
                </Box>
              </>
            ) : null}
          </Dialog>
        </>
      )}
    </ProvPage>
  );
}

interface Rule {
  id: string;
  name: string;
  type: string;
  sev: string;
  th: string;
  ch: string;
  sil: string;
  on: boolean;
  min: string | null;
}

export function SecurityAlertsPage() {
  const { t } = useI18n();
  const [edit, setEdit] = useState<Rule | 'new' | null>(null);
  return (
    <ProvPage<Rule[]> fixture="security.rules" actions={<PBtn label="New rule" variant="primary" icon="plus" size="md" onClick={() => setEdit('new')} />}>
      {(rules) => (
        <>
          <Box tone="info">{t('Rate limiting by proxy and IP stays enforced. No IP allowlist is required for admins. Rules can be tightened but never set below their minimum.')}</Box>
          <DTable
            nopager
            rows={rules}
            cols={[
              { k: 'name', l: 'Rule', r: (x) => <b>{t(x.name)}</b> },
              { k: 'type', l: 'Type', r: (x) => t(x.type) },
              { k: 'sev', l: 'Severity', r: (x) => <St s={x.sev} /> },
              { k: 'th', l: 'Threshold', r: (x) => (<><Ltr>{x.th}</Ltr>{x.min ? <span className="sub">{t('Minimum')} <Ltr>{x.min}</Ltr></span> : null}</>) },
              { k: 'ch', l: 'Channel', r: (x) => t(x.ch) },
              { k: 'sil', l: 'Silence window', r: (x) => t(x.sil) },
              { k: 'on', l: 'Enabled', r: (x) => (x.on ? <Tag label="Enabled" tone="ok" dot /> : <Tag label="Disabled" dot />) },
            ]}
            actions={(x) => <PBtn label="Edit" onClick={() => setEdit(x)} />}
          />
          {edit ? <RuleDrawer rule={edit === 'new' ? null : edit} onClose={() => setEdit(null)} /> : null}
        </>
      )}
    </ProvPage>
  );
}

function RuleDrawer({ rule, onClose }: { rule: Rule | null; onClose: () => void }) {
  const { t } = useI18n();
  const act = useProvAction();
  const [name, setName] = useState(rule?.name ?? '');
  const [sev, setSev] = useState(rule?.sev ?? 'high');
  const [th, setTh] = useState('10');
  const [ch, setCh] = useState<string[]>(['email', 'inapp']);
  const min = 5;
  const tooLow = Number(th) < min;
  return (
    <Dialog
      open
      onClose={onClose}
      title={t('Edit alert rule')}
      footer={
        <>
          <PBtn label="Validate" onClick={() => void act('security.rules.validate', rule?.id ?? 'new', tooLow ? 'Validation failed: threshold below minimum' : 'Validation passed')} />
          <PBtn label="Save draft" onClick={() => { void act('security.rules.saveDraft', rule?.id ?? 'new'); onClose(); }} />
          <PBtn label="Save & enable" variant="primary" disabled={tooLow || !name.trim()} title={tooLow ? t('Fix validation errors first') : undefined} onClick={() => { void act('security.rules.enable', rule?.id ?? 'new', 'Server confirmed'); onClose(); }} />
        </>
      }
    >
      <Fld label="Rule name">
        <Inp value={name} onValue={setName} />
      </Fld>
      <Fld label="Severity">
        <Sel opts={[['high', 'High'], ['medium', 'Medium'], ['low', 'Low']]} value={sev} onValue={setSev} />
      </Fld>
      <div className="row wrap" style={{ gap: 10 }}>
        <Fld label="Threshold" err={tooLow ? 'Below the minimum of 5. The minimum cannot be weakened.' : null} style={{ flex: 1 }}>
          <Inp type="number" min={min} value={th} onValue={setTh} ltr />
        </Fld>
        <Fld label="Window" style={{ flex: 1 }}>
          <Sel opts={['15 min', '1 hour', '24 hours']} />
        </Fld>
      </div>
      <Fld label="Channels" group>
        <Chips opts={[['email', 'Email'], ['inapp', 'In-app'], ['push', 'Push (not configured)']]} values={ch} onToggle={(v) => v !== 'push' && setCh((c) => (c.includes(v) ? c.filter((x) => x !== v) : [...c, v]))} />
      </Fld>
      <Fld label="Silence window" help="Security-critical alerts are still recorded during silence.">
        <Inp defaultValue="None" />
      </Fld>
      <PCard title="Preview of target effects">{t('Over the last 7 days this rule would have fired 41 times (vs 28 now) for 33 accounts.')}</PCard>
    </Dialog>
  );
}
