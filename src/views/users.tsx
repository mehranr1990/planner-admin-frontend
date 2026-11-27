'use client';
/** 03 Users (P1) — /users, /users/[userId], /users/bulk on the approved P1 contract. */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Avatar, Button, Icon } from '@/components/og';
import { SuspensionFields, suspensionExpiry, DetailHeader } from '@/components/admin/detail';
import { useFlow, type FlowSpec } from '@/components/admin/flow';
import { Fld, Inp, LTabs, RadioCards, Ta } from '@/components/admin/forms';
import { Dialog, useToast } from '@/components/admin/overlay';
import { ActBtn, ContractGate, Frame, GoBtn, PageState, usePage } from '@/components/admin/page';
import { Box, Checklist, IdCopy, Kpi, Kv, Ltr, PCard, Rel, St, Steps, Tag, Time, Timeline, type TimelineItem } from '@/components/admin/primitives';
import { DTable, Pager, presetRange, useCursor } from '@/components/admin/table';
import { asFailure, type ApiFailure } from '@/api/errors';
import { onRealmReset } from '@/api/events';
import { contractLabel } from '@/i18n/contract-labels';
import { ServerResult } from '@/components/admin/contract-result';
import { requestJson } from '@/api/request';
import type { AdminUser, BulkExecute, BulkPreview, UserListQuery } from '@/api/types';
import { useRole } from '@/core/auth';
import { useAdminQuery, useProvisional, useTransport, useUrlQuery } from '@/core/data';
import { useI18n, usePrefs } from '@/core/prefs';
import { can } from '@/lib/permissions';
import { RoleTag, UserCell, VerifiedTag, WsRef } from './identity-shared';

/* In-memory bulk basket (never persisted; cleared on reload). */
const basket = new Set<string>();
onRealmReset(() => basket.clear());

function useUserActions(onChanged: () => void) {
  const flow = useFlow();
  const tr = useTransport();
  const { prefs } = usePrefs();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const base = (u: AdminUser): Pick<FlowSpec, 'target' | 'targetId' | 'revision' | 'onDone' | 'onConflict'> => ({
    target: <UserCell u={u} />,
    targetId: u.id,
    revision: u.revision,
    onDone: () => { onChanged(); void queryClient.invalidateQueries({ queryKey: ['contract'] }); },
    onConflict: onChanged,
  });
  return {
    resend: (u: AdminUser) => flow({
      ...base(u), title: 'Resend verification email', action: 'users.resendVerification',
      publicReason: false, mfa: true, confirm: 'Queue email',
      impact: ['A fresh authorized message is queued. The server rechecks current recipient and source authority. Queueing never confirms delivery.'],
      validate: (v) => v.reason.length >= 5 ? null : { reason: t('Enter at least five characters.') },
      run: async (v) => {
        const result = await tr.users.resendVerification(u.id, { revision: u.revision, reason: v.reason, internalNote: v.note || undefined }, { idempotencyKey: v.idempotencyKey });
        return { kind: 'queued', reference: result.queuedDeliveryId };
      },
    }),
    suspend: (u: AdminUser) =>
      flow({
        ...base(u),
        title: 'Suspend user',
        action: 'users.suspend',
        current: [
          ['Status', <St key="s" s={u.status} />],
          ['Active sessions', <Ltr key="a">{u.security.activeSessions}</Ltr>],
        ],
        impact: ['User is signed out of all sessions and cannot sign in', 'Owned Workspaces are NOT frozen; members keep working', 'User sees the public reason on the sign-in screen'],
        fields: (v, set, errors) => <SuspensionFields v={v} set={set} errors={errors} />,
        initial: { stype: 'temp' },
        validate: (v) => (suspensionExpiry(v.values, prefs.tz).error ? { expiresAt: 'invalid' } : null),
        confirm: 'Suspend user',
        danger: true,
        mfa: true,
        run: async (v) => {
          const { expiresAt } = suspensionExpiry(v.values, prefs.tz);
          await tr.users.suspend(u.id, { reason: v.reason, internalNote: v.note || undefined, revision: u.revision, expiresAt });
        },
      }),
    reactivate: (u: AdminUser) =>
      flow({
        ...base(u),
        title: 'Reactivate user',
        action: 'users.reactivate',
        current: [
          ['Status', <St key="s" s={u.status} />],
          ['Suspended until', u.suspension?.expiresAt ? <Time key="e" iso={u.suspension.expiresAt} /> : t('Indefinite')],
        ],
        impact: ['User can sign in again', 'Previous sessions stay revoked'],
        confirm: 'Reactivate',
        mfa: true,
        run: async (v) => {
          await tr.users.reactivate(u.id, { reason: v.reason, internalNote: v.note || undefined, revision: u.revision });
        },
      }),
    revoke: (u: AdminUser) =>
      flow({
        ...base(u),
        title: 'Revoke all user sessions',
        action: 'users.revokeSessions',
        impact: ['All Planner sessions for this user end; refresh tokens stop working', 'User can sign in again unless suspended'],
        publicReason: false,
        confirm: 'Revoke sessions',
        danger: true,
        mfa: true,
        run: async (v) => {
          await tr.users.revokeSessions(u.id, { reason: v.reason, internalNote: v.note || undefined, revision: u.revision });
        },
      }),
    recovery: (u: AdminUser) =>
      flow({
        ...base(u),
        title: 'Send recovery email',
        action: 'users.recovery',
        impact: ['A standard password-reset email is sent to the verified address', 'The link is never shown to operators'],
        publicReason: false,
        confirm: 'Send recovery email',
        mfa: true,
        run: async (v) => {
          await tr.users.recovery(u.id, { reason: v.reason, internalNote: v.note || undefined, revision: u.revision });
        },
      }),
    verify: (u: AdminUser) =>
      flow({
        ...base(u),
        title: 'Verify email (exceptional)',
        action: 'users.verifyEmail',
        lead: 'Use only when the user proved ownership through a support ticket.',
        impact: ['Email is marked verified without the user clicking a link'],
        current: [['Email', <Ltr key="e">{u.email}</Ltr>]],
        publicReason: false,
        mfa: true,
        confirm: 'Mark as verified',
        run: async (v) => {
          await tr.users.verifyEmail(u.id, { reason: v.reason, internalNote: v.note || undefined, revision: u.revision, email: u.email });
        },
      }),
  };
}

const STATUS_OPTS: Array<[string, string]> = [
  ['ACTIVE', 'Active'],
  ['INACTIVE', 'Inactive'],
  ['SUSPENDED', 'Suspended'],
];

export function UsersPage() {
  const { t, lang } = useI18n();
  const tr = useTransport();
  const role = useRole();
  const router = useRouter();
  const qc = useQueryClient();
  const { q, set, reset } = useUrlQuery();
  const filters = useMemo(() => ({ search: q.search, status: q.status as UserListQuery['status'], verificationStatus: q.verificationStatus as UserListQuery['verificationStatus'], loginStatus: q.loginStatus as UserListQuery['loginStatus'], loginHistory: q.loginHistory as UserListQuery['loginHistory'], reg: q.reg, sort: (q.sort as UserListQuery['sort']) ?? 'createdAt_desc' }), [q.search, q.status, q.verificationStatus, q.loginStatus, q.loginHistory, q.reg, q.sort]);
  const pager = useCursor(JSON.stringify(filters));
  const query: UserListQuery = { limit: pager.size, cursor: pager.cursor, search: filters.search || undefined, status: filters.status || undefined, verificationStatus: filters.verificationStatus || undefined, loginStatus: filters.loginStatus || undefined, loginHistory: filters.loginHistory || undefined, sort: filters.sort, ...presetRange(filters.reg) };
  const list = useAdminQuery(['users', query], (signal) => tr.users.list(query, { signal }), { placeholderData: (p) => p });
  const [sel, setSel] = useState<Set<string>>(() => new Set(basket));
  const acts = useUserActions(() => void qc.invalidateQueries({ queryKey: ['users'] }));
  const filtered = !!(filters.search || filters.status || filters.reg || filters.verificationStatus || filters.loginStatus || filters.loginHistory);
  return (
    <Frame onRefresh={() => void list.refetch()} refreshing={list.isFetching} updatedAt={list.dataUpdatedAt || undefined} actions={<GoBtn label="Bulk operations" href="/users/bulk" icon="list" size="md" />}>
      <PageState q={list}>
        {(d) => (
          <>
            <DTable
              rows={d.items}
              pager={pager}
              nextCursor={d.nextCursor}
              total={null}
              filtered={filtered}
              onClear={() => reset()}
              select={
                can(role, 'admin.users.bulk_manage')
                  ? {
                      selected: sel,
                      onChange: (s) => {
                        setSel(s);
                        basket.clear();
                        s.forEach((x) => basket.add(x));
                      },
                    }
                  : undefined
              }
              filters={[
                { t: 'search', k: 'search', ph: 'Name, email or user ID (exact)', help: 'Search matches safe identity fields only' },
                { k: 'status', l: 'Account status', o: STATUS_OPTS },
                { k: 'verificationStatus', l: 'Email verification', o: [['VERIFIED', 'Verified'], ['UNVERIFIED', 'Unverified']] },
                { k: 'loginStatus', l: 'Recorded successful sign-in', o: [['RECORDED_SUCCESS', 'Recorded successful sign-in'], ['NO_RECORDED_SUCCESS', 'No recorded successful sign-in']] },
                { k: 'loginHistory', l: 'Login history coverage', o: ['COMPLETE', 'PARTIAL', 'UNKNOWN'].map((v): [string, string] => [v, contractLabel(v, lang)]) },
                { t: 'date', k: 'reg', l: 'Registered' },
              ]}
              bulk={
                <>
                  <Button size="sm" variant="primary" icon="list" onClick={() => router.push('/users/bulk')}>
                    {t('Preview bulk action')}
                  </Button>
                  <span className="sub">{t('Max 100 users per batch')}</span>
                </>
              }
              sort={{ value: filters.sort, onSort: () => set({ sort: filters.sort === 'createdAt' ? 'createdAt_desc' : 'createdAt' }) }}
              cols={[
                { k: 'name', l: 'User', r: (u) => <UserCell u={u} /> },
                { k: 'id', l: 'User ID', r: (u) => <IdCopy id={u.id} /> },
                { k: 'status', l: 'Status', r: (u) => <St s={u.status} /> },
                { k: 'verified', l: 'Email', r: (u) => <VerifiedTag ok={u.emailVerified} /> },
                { k: 'sessions', l: 'Active sessions', num: true, r: (u) => <Ltr>{u.security.activeSessions}</Ltr> },
                { k: 'login', l: 'Recorded successful sign-in', r: (u) => <Tag raw label={contractLabel(u.registration.loginStatus, lang)} /> },
                { k: 'created', l: 'Created', sort: 'createdAt', r: (u) => <Time iso={u.createdAt} mode="d" /> },
              ]}
              actions={(u) => (
                <>
                  <GoBtn label="Open" href={`/users/${u.id}`} />
                  {u.status === 'SUSPENDED' ? (
                    <ActBtn label="Reactivate" perm="admin.users.reactivate" onClick={() => acts.reactivate(u)} />
                  ) : (
                    <ActBtn label="Suspend" variant="danger" perm="admin.users.suspend" onClick={() => acts.suspend(u)} />
                  )}
                </>
              )}
            />
            <div className="metaline">
              <Icon name="info" size="sm" />
              {t('Showing a page loaded')} <Rel iso={new Date(list.dataUpdatedAt).toISOString()} />. {t('If records change while you browse, rows are marked stale instead of silently reordering.')}
            </div>
          </>
        )}
      </PageState>
    </Frame>
  );
}

interface AuditItem {
  t: string;
  tone?: TimelineItem['tone'];
  actor: string;
  at: string;
  ref?: string;
  note?: string;
  int?: boolean;
}

export function UserDetailPage() {
  const { t, n } = useI18n();
  const { params } = usePage();
  const tr = useTransport();
  const qc = useQueryClient();
  const role = useRole();
  const id = params.userId;
  const q = useAdminQuery(['user', id], (signal) => tr.users.get(id, { signal }));
  const memberPager = useCursor(id);
  const mem = useAdminQuery(['user-memberships', id, memberPager.cursor, memberPager.size], (signal) => tr.users.memberships(id, { limit: memberPager.size, cursor: memberPager.cursor }, { signal }), { enabled: can(role, 'admin.memberships.read') });
  const audit = useProvisional<AuditItem[]>('users.audit', { id });
  const [tab, setTab] = useState('over');
  const [edit, setEdit] = useState(false);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['user', id] });
    void qc.invalidateQueries({ queryKey: ['users'] });
  };
  const acts = useUserActions(refresh);
  return (
    <Frame title={q.data?.name} status={q.data ? <St s={q.data.status} /> : null} onRefresh={() => void q.refetch()} refreshing={q.isFetching} updatedAt={q.dataUpdatedAt || undefined}>
      <PageState q={q}>
        {(u) => (
          <>
            <DetailHeader
              avatar={u.name}
              title={u.name}
              id={u.id}
              state={
                <>
                  <St s={u.status} />
                  <VerifiedTag ok={u.emailVerified} />
                </>
              }
              meta={<span dir="ltr">{u.email}</span>}
              actions={
                <>
                  {u.status === 'SUSPENDED' ? (
                    <ActBtn label="Reactivate" size="md" perm="admin.users.reactivate" onClick={() => acts.reactivate(u)} />
                  ) : (
                    <ActBtn label="Suspend" size="md" variant="danger" icon="lock" perm="admin.users.suspend" onClick={() => acts.suspend(u)} />
                  )}
                  <ActBtn label="Revoke sessions" size="md" perm="admin.users.sessions.revoke" onClick={() => acts.revoke(u)} />
                  <ActBtn label="Send recovery email" size="md" perm="admin.users.recovery_initiate" onClick={() => acts.recovery(u)} />
                  {!u.emailVerified ? <ActBtn label="Verify email (exceptional)" size="md" perm="admin.users.verify_email" onClick={() => acts.verify(u)} /> : null}
                  {!u.emailVerified ? <ActBtn label="Resend verification email" size="md" perm="admin.users.verification.resend" onClick={() => acts.resend(u)} /> : null}
                </>
              }
            />
            {u.status === 'SUSPENDED' && u.suspension ? (
              <Box tone="danger" action={<ActBtn label="Reactivate" perm="admin.users.reactivate" onClick={() => acts.reactivate(u)} />}>
                <b>
                  {t('Suspended until')} {u.suspension.expiresAt ? <Time iso={u.suspension.expiresAt} mode="d" /> : t('Indefinite')}
                </b>
                {u.suspension.publicReason ? (
                  <>
                    {' '}
                    · {t('Public reason')}: “<span dir="auto">{u.suspension.publicReason}</span>”
                  </>
                ) : null}{' '}
                · {t('Owned Workspaces stay active.')}
              </Box>
            ) : null}
            <Box tone="info" icon="lock">
              {t('Privacy boundary: passwords, MFA secrets, recovery links, private tasks, chats and files are never shown in the admin app.')}
            </Box>
            <LTabs
              value={tab}
              onValue={setTab}
              opts={[
                ['over', 'Overview'],
                ['mem', 'Workspaces & memberships'],
                ['audit', 'Activity & audit'],
              ]}
            />
            {tab === 'over' ? (
              <div className="grid g2">
                <PCard title="Identity" actions={<ActBtn label="Edit name" icon="edit" perm="admin.users.update" onClick={() => setEdit(true)} />}>
                  <Kv
                    pairs={[
                      ['Name', <span key="n" dir="auto">{u.name}</span>],
                      ['Email', <Ltr key="e">{u.email}</Ltr>],
                      ['Email verification', <VerifiedTag key="v" ok={u.emailVerified} dot />],
                      ['Registered', <Time key="r" iso={u.createdAt} />],
                      ['Account status', <St key="s" s={u.status} />],
                      ['Revision', <Ltr key="rv">{u.revision}</Ltr>],
                    ]}
                  />
                </PCard>
                <PCard title="Last known session" sub={t('Visible to roles with session metadata access')}>
                  <Kv
                    pairs={[
                      ['Active sessions', <Ltr key="a">{n(u.security.activeSessions)}</Ltr>],
                      ['MFA (user)', <span key="m" className="sub">{t('Unavailable')} · <span dir="auto">{u.security.mfa.reason}</span></span>],
                      ['Last sign-in', <span key="l" className="sub">{t('Unavailable')}</span>],
                    ]}
                  />
                </PCard>
                <PCard title="Aggregate usage" sub={t('Counts only. Tasks, chats and files are never opened.')}>
                  {u.usage.available ? null : (
                    <span className="sub">
                      {t('Unavailable')} · <span dir="auto">{u.usage.reason}</span>
                    </span>
                  )}
                </PCard>
                <PCard title="Registration and sign-in evidence">
                  <Box tone="info">{t('Missing historical evidence is UNKNOWN. No recorded sign-in does not mean the user has never signed in. Active sessions are independent of login history.')}</Box>
                  <ServerResult data={u.registration} />
                </PCard>
                <RelatedRecords id={u.id} />
              </div>
            ) : tab === 'mem' ? (
              <PageState q={mem}>
                {(m) => (
                  <DTable
                    title="Workspace memberships"
                    pager={memberPager}
                    nextCursor={m.nextCursor}
                    total={null}
                    rows={m.items}
                    cols={[
                      { k: 'ws', l: 'Workspace', r: (x) => <WsRef id={x.scopeId} /> },
                      { k: 'role', l: 'Role', r: (x) => <RoleTag role={x.role} /> },
                      { k: 'state', l: 'Membership', r: (x) => <St s={x.state} /> },
                      { k: 'joined', l: 'Joined', r: (x) => <Time iso={x.createdAt} mode="d" /> },
                    ]}
                    actions={(x) => <GoBtn label="Members" href={`/workspaces/${x.scopeId}/members`} variant="ghost" />}
                  />
                )}
              </PageState>
            ) : (
              <PCard title="Activity & audit" actions={<GoBtn label="Open in Audit" href={`/audit?targetId=${u.id}`} variant="ghost" />}>
                {tr.mode === 'live' ? <UserAudit id={id} /> : <ContractGate>
                  <PageState q={audit}>{(items) => <Timeline items={items.map((i) => ({ t: i.t, tone: i.tone, m: <>{i.actor} · <Time iso={i.at} />{i.ref ? <> · <Ltr>{i.ref}</Ltr></> : null}</>, note: i.note ? t(i.note) : undefined, int: i.int }))} />}</PageState>
                </ContractGate>}
              </PCard>
            )}
            <EditNameDrawer open={edit} onClose={() => setEdit(false)} u={u} onSaved={refresh} />
          </>
        )}
      </PageState>
    </Frame>
  );
}

function RelatedRecords({ id }: { id: string }) {
  const { t } = useI18n();
  const role = useRole();
  const live = useTransport().mode === 'live';
  const links: Array<[string, string, string, string, boolean?]> = [
    ['Owned Workspaces', `/memberships?user=${id}&role=OWNER&status=ACTIVE`, 'layers', 'admin.memberships.read', true],
    ['Support tickets', `/support?user=${id}`, 'chat', 'admin.support.read'],
    ['Moderation cases', `/moderation?target=${id}`, 'flag', 'admin.moderation.read'],
    ['Subscriptions (as recipient)', `/subscriptions?user=${id}`, 'card', 'admin.subscriptions.read'],
    ['Privacy requests', `/privacy/requests?subject=${id}`, 'lock', 'admin.privacy.retention.read'],
  ];
  return (
    <PCard title="Related records">
      {live ? <Box tone="info">{t('Some per-user relationship shortcuts are unavailable because these APIs do not accept a user filter. Open the owning module with an exact authorized record or customer ID.')}</Box> : null}
      <div className="col" style={{ gap: 8 }}>
        {links.map(([l, href, ic, perm, supported], i) => (
          <span key={l} style={{ display: 'contents' }}>
            {i ? <hr className="hr" /> : null}
            {can(role, perm) && (!live || supported) ? (
              <Link className="row" href={href} style={{ gap: 10, color: 'inherit' }}>
                <Icon name={ic} size="sm" className="mut" />
                <span className="f1">{t(l)}</span>
                <Icon name="right" size="sm" className="flip mut" />
              </Link>
            ) : (
              <span className="row sub" style={{ gap: 10 }}>
                <Icon name="lock" size="sm" />
                {t(l)} — {t(can(role, perm) && live ? 'Requires an exact record in its owning module' : 'not available for your role')}
              </span>
            )}
          </span>
        ))}
      </div>
    </PCard>
  );
}

function UserAudit({ id }: { id: string }) {
  const role = useRole();
  const { t } = useI18n();
  const category = can(role, 'admin.audit.category.control') ? 'CONTROL' as const : 'SECURITY' as const;
  const pager = useCursor(`${id}:${category}`);
  const query = useAdminQuery(['contract', 'user-audit', id, category, pager.cursor, pager.size], (signal) => requestJson('platformAdminP2_get_audit', { query: { targetId: id, category, limit: pager.size, cursor: pager.cursor } }, { signal }), { enabled: can(role, 'admin.audit.read'), retry: false });
  return can(role, 'admin.audit.read') ? <PageState q={query}>{(data) => <><ServerResult data={data.items} /><Pager shown={data.items.length} pager={pager} nextCursor={data.nextCursor} total={null} /></>}</PageState> : <Box tone="info">{t('Your operator role cannot perform this action (server returns 403).')}</Box>;
}

function EditNameDrawer({ open, onClose, u, onSaved }: { open: boolean; onClose: () => void; u: AdminUser; onSaved: () => void }) {
  const { t } = useI18n();
  const tr = useTransport();
  const toast = useToast();
  const [name, setName] = useState(u.name);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiFailure | null>(null);
  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      await tr.users.update(u.id, { name: name.trim(), reason: reason.trim(), revision: u.revision });
      toast(t('Server confirmed'));
      onSaved();
      onClose();
    } catch (e) {
      setErr(asFailure(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      busy={busy}
      title={t('Edit user profile')}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" loading={busy} disabled={!name.trim() || !reason.trim()} onClick={save}>
            {t('Save name')}
          </Button>
        </>
      }
    >
      <Fld label="Display name" req help="Only allowlisted fields are editable.">
        <Inp value={name} onValue={setName} maxLength={200} required />
      </Fld>
      <Fld label="Reason" req>
        <Ta value={reason} onValue={setReason} maxLength={500} ph="For example: user requested correction via ticket TCK-4812" required />
      </Fld>
      <Box tone="info">{t('Email changes are made by the user in the Planner app.')}</Box>
      {err?.kind === 'conflict' ? (
        <Box tone="warning" action={<Button size="sm" onClick={() => { onSaved(); onClose(); }}>{t('Refresh & reapply')}</Button>}>
          <b>{t('Someone else changed this record (409 revision conflict).')}</b> {t('Your changes were not saved. Compare the current server state, then reapply.')}
        </Box>
      ) : err ? (
        <Box tone="danger">{err.kind === 'forbidden' ? t('Either your role lacks the capability or your MFA verification is older than 5 minutes. Nothing changed.') : err.kind === 'validation' ? t('Validation failed (422).') : t('Nothing was changed. Request ID') + ' ' + (err.requestId ?? '—')}</Box>
      ) : null}
    </Dialog>
  );
}

/* ---------------- Bulk ---------------- */
export function UsersBulkPage() {
  const { t, tf, n } = useI18n();
  const tr = useTransport();
  const { prefs } = usePrefs();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [ids, setIds] = useState(() => [...basket].join('\n'));
  const [op, setOp] = useState<'suspend' | 'reactivate'>('suspend');
  const [sv, setSv] = useState<Record<string, string>>({ stype: 'temp' });
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [preview, setPreview] = useState<BulkPreview | null>(null);
  const [result, setResult] = useState<BulkExecute | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiFailure | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!preview) return;
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, [preview]);

  const parsed = ids.split(/[\s,]+/).map((x) => x.trim()).filter(Boolean);
  const unique = [...new Set(parsed)];
  const valid = unique.filter((x) => /^[0-9a-f-]{36}$/i.test(x));
  const expiry = suspensionExpiry(sv, prefs.tz);
  const left = preview ? Math.max(0, Math.round((new Date(preview.expiresAt).getTime() - now) / 1000)) : 0;
  const eligible = preview?.targets.filter((x) => x.eligible) ?? [];

  const doPreview = async (targetIds = valid) => {
    setBusy(true);
    setErr(null);
    try {
      const p = await tr.users.bulkPreview({ operation: op, userIds: targetIds.slice(0, 100), reason: reason.trim(), internalNote: note.trim() || undefined, expiresAt: op === 'suspend' ? expiry.expiresAt : undefined });
      setPreview(p);
      setNow(Date.now());
      setStep(2);
    } catch (e) {
      setErr(asFailure(e));
    } finally {
      setBusy(false);
    }
  };
  const execute = async () => {
    if (!preview) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await tr.users.bulkExecute({ previewId: preview.previewId, confirmation: eligible.map((x) => x.id) });
      setResult(r);
      setStep(4);
      void qc.invalidateQueries({ queryKey: ['users'] });
    } catch (e) {
      setErr(asFailure(e));
    } finally {
      setBusy(false);
    }
  };
  const failed = result?.outcomes.filter((o) => o.outcome === 'FAILED').map((o) => o.id) ?? [];
  const succeeded = result?.outcomes.filter((o) => o.outcome === 'SUCCEEDED').length ?? 0;

  return (
    <Frame noRefresh>
      <Steps list={['Targets', 'Action & reason', 'Preview', 'Confirm', 'Results']} cur={step} />
      {err ? (
        <Box tone={err.kind === 'conflict' ? 'warning' : 'danger'}>
          {err.kind === 'conflict' ? t('Executing applies only to the previewed targets. If the preview expired, you must preview again.') : err.kind === 'forbidden' ? t('Either your role lacks the capability or your MFA verification is older than 5 minutes. Nothing changed.') : err.kind === 'validation' ? t('Validation failed (422).') : tf('Server returned {status}. Nothing was changed.', { status: err.status ?? 500 })}
        </Box>
      ) : null}
      {step === 0 ? (
        <PCard title="Target basket" sub={t('Add users from the directory or paste user IDs (one per line).')}>
          <div className="grid g3">
            <Kpi label="In basket" value={n(valid.length)} />
            <Kpi label="Batch limit" value={n(100)} />
            <Kpi label="Duplicates removed" value={n(parsed.length - unique.length)} />
          </div>
          <Fld label="Paste user IDs" err={valid.length > 100 ? 'Max 100 users per batch' : unique.length !== valid.length ? 'Only user IDs are accepted' : null}>
            <Ta rows={5} ltr value={ids} onValue={setIds} />
          </Fld>
        </PCard>
      ) : null}
      {step === 1 ? (
        <PCard title="Action">
          <Fld label="Bulk action" group>
            <RadioCards
              name="bact"
              value={op}
              onValue={(v) => setOp(v as 'suspend' | 'reactivate')}
              opts={[
                ['suspend', 'Suspend', 'Signs users out; owned Workspaces stay active'],
                ['reactivate', 'Reactivate', 'Only suspended users are eligible'],
              ]}
            />
          </Fld>
          {op === 'suspend' ? <SuspensionFields v={sv} set={(k, v) => setSv((s) => ({ ...s, [k]: v }))} errors={expiry.error ? { expiresAt: 'x' } : {}} /> : null}
          <Fld label="Public reason" req>
            <Ta value={reason} onValue={setReason} ph="Shown to each affected user" maxLength={500} required />
          </Fld>
          <Fld label="Internal note" opt>
            <Ta rows={2} value={note} onValue={setNote} maxLength={2000} />
          </Fld>
        </PCard>
      ) : null}
      {step === 2 && preview ? (
        <>
          <DTable
            title="Server preview"
            sub={
              <>
                {t('Preview')} <code className="mono" dir="ltr">{preview.previewId.slice(0, 8)}</code> · {t('expires in')} <Ltr>{`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</Ltr> · {t('bound to exactly these targets')}
              </>
            }
            nopager
            rows={preview.targets}
            cols={[
              { k: 'u', l: 'User', r: (x) => <BulkUser id={x.id} /> },
              { k: 'rev', l: 'Revision', r: (x) => <Ltr>{x.revision}</Ltr> },
              { k: 'elig', l: 'Eligibility', r: (x) => <Tag label={x.eligible ? 'Eligible' : 'Denied'} tone={x.eligible ? 'ok' : 'dng'} dot /> },
            ]}
          />
          <Box tone="warning" action={<Button size="sm" onClick={() => void doPreview()} loading={busy}>{t('Refresh preview')}</Button>}>
            <Ltr>{n(eligible.length)}</Ltr> {t('eligible')} · <Ltr>{n(preview.targets.length - eligible.length)}</Ltr> {t('denied')}
            {left === 0 ? <> · {t('Preview expired')}</> : null}
          </Box>
        </>
      ) : null}
      {step === 3 && preview ? (
        <PCard title="Confirm">
          <Kv
            pairs={[
              ['Action', t(op === 'suspend' ? 'Suspend' : 'Reactivate')],
              ['Targets bound', <Ltr key="n">{n(eligible.length)}</Ltr>],
              ['Preview', <code key="p" className="mono" dir="ltr">{preview.previewId}</code>],
            ]}
          />
          <Box tone="warning">{t('Executing applies only to the previewed targets. If the preview expired, you must preview again.')}</Box>
          <ActBtn label="Execute" variant="danger" size="md" perm="admin.users.bulk_manage" disabled={busy || left === 0 || !eligible.length} onClick={execute} />
        </PCard>
      ) : null}
      {step === 4 && result ? (
        <>
          <DTable
            title="Results"
            sub={
              <>
                <Ltr>{n(succeeded)}</Ltr> {t('of')} <Ltr>{n(result.outcomes.length)}</Ltr> {t('succeeded')}
                {failed.length ? <> · {t('Partial')}</> : null}
              </>
            }
            nopager
            rows={result.outcomes}
            cols={[
              { k: 'u', l: 'User', r: (x) => <BulkUser id={x.id} /> },
              { k: 'out', l: 'Result', r: (x) => <St s={x.outcome} /> },
              { k: 'e', l: 'Error', r: (x) => (x.outcome === 'FAILED' ? t('Timeout — safe to retry') : x.outcome === 'DENIED' ? t('Not eligible') : '—') },
            ]}
          />
          <div className="row" style={{ gap: 8 }}>
            {failed.length ? (
              <Button variant="primary" icon="refresh" onClick={() => { setResult(null); setIds(failed.join('\n')); void doPreview(failed); }}>
                {tf('Retry {count} failed targets with a new preview', { count: n(failed.length) })}
              </Button>
            ) : null}
            <GoBtn label="Back to directory" href="/users" size="md" />
          </div>
          <Checklist items={[[true, 'Succeeded targets are never retried'], [true, 'Each target outcome is audited by the server']]} />
        </>
      ) : null}
      {step < 3 ? (
        <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
          {step ? <Button onClick={() => setStep(step - 1)}>{t('Back')}</Button> : null}
          {step === 0 ? (
            <Button variant="primary" disabled={!valid.length || valid.length > 100 || unique.length !== valid.length} onClick={() => setStep(1)}>
              {t('Continue')}
            </Button>
          ) : step === 1 ? (
            <ActBtn label="Request preview" variant="primary" size="md" perm="admin.users.bulk_manage" disabled={busy || !reason.trim() || (op === 'suspend' && !!expiry.error)} onClick={() => void doPreview()} />
          ) : (
            <Button variant="primary" disabled={!eligible.length || left === 0} onClick={() => setStep(3)}>
              {t('Continue')}
            </Button>
          )}
        </div>
      ) : null}
    </Frame>
  );
}

function BulkUser({ id }: { id: string }) {
  const tr = useTransport();
  const q = useAdminQuery(['user', id], (signal) => tr.users.get(id, { signal }), { staleTime: 60_000, retry: false });
  return q.data ? <UserCell u={q.data} /> : <IdCopy id={id} />;
}

export { Avatar };
