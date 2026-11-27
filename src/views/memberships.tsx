'use client';
/**
 * 05 Memberships (P1). The approved contract has no cross-Workspace list
 * endpoints (gap G-18); the directory is scoped by a selected user
 * (GET /users/{id}/memberships) or Workspace (GET /workspaces/{id}/memberships,
 * /invitations). Totals come from GET /dashboard.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/og';
import { Fld, Inp, Seg } from '@/components/admin/forms';
import { Frame, GoBtn, PageState } from '@/components/admin/page';
import { Box, Kpis, PCard, St, Time } from '@/components/admin/primitives';
import { DTable, useCursor } from '@/components/admin/table';
import type { AdminInvitation, AdminUser, MemberRole } from '@/api/types';
import { useRole } from '@/core/auth';
import { useAdminQuery, useTransport, useUrlQuery } from '@/core/data';
import { useI18n } from '@/core/prefs';
import { can } from '@/lib/permissions';
import { MEMBER_ROLES } from '@/api/types';
import { roleLabel, RoleTag, UserCell, UserRef, WsRef } from './identity-shared';
import { INVITE_STATUS, invitationColumns, useInvitationActions } from './workspaces';

function useTotals() {
  const tr = useTransport();
  const role = useRole();
  return useAdminQuery(['dashboard', { range: '30d' }], (signal) => tr.dashboard.get({ range: '30d' }, { signal }), { enabled: can(role, 'admin.dashboard.read') });
}

function ScopePicker({ mode, allowUser = true }: { mode: 'user' | 'ws'; allowUser?: boolean }) {
  const { t } = useI18n();
  const tr = useTransport();
  const { q, set } = useUrlQuery();
  const [kind, setKind] = useState<'user' | 'ws'>(allowUser ? mode : 'ws');
  const [s, setS] = useState('');
  const users = useAdminQuery(['scope-user-search', s], (signal) => tr.users.list({ search: s, limit: 5 }, { signal }), { enabled: kind === 'user' && s.trim().length >= 2 });
  return (
    <PCard title="Scope" sub={t('The API lists memberships per user or per Workspace. Choose one to load results.')}>
      {allowUser ? (
        <Seg
          label="Scope"
          value={kind}
          onValue={(v) => setKind(v as 'user' | 'ws')}
          opts={[
            ['user', 'User'],
            ['ws', 'Workspace'],
          ]}
        />
      ) : null}
      {kind === 'user' ? (
        <>
          <Fld label="Find user">
            <Inp ph="User email or ID" ltr value={s} onValue={setS} />
          </Fld>
          <div className="col" style={{ gap: 6 }}>
            {(users.data?.items ?? []).map((u: AdminUser) => (
              <button key={u.id} type="button" className="chip" aria-pressed={q.user === u.id} onClick={() => set({ user: u.id, ws: null, cursor: null })} style={{ justifyContent: 'flex-start', borderRadius: 12, padding: '8px 10px' }}>
                <UserCell u={u} />
              </button>
            ))}
          </div>
        </>
      ) : (
        <form
          className="row wrap"
          style={{ gap: 8, alignItems: 'flex-end' }}
          onSubmit={(e) => {
            e.preventDefault();
            if (/^[0-9a-f-]{36}$/i.test(s.trim())) set({ ws: s.trim(), user: null, cursor: null });
          }}
        >
          <Fld label="Workspace reference">
            <Inp mono value={s} onValue={setS} ph="00000000-0000-0000-0000-000000000000" />
          </Fld>
          <Button type="submit" variant="primary" size="sm" disabled={!/^[0-9a-f-]{36}$/i.test(s.trim())}>
            {t('Apply')}
          </Button>
          <GoBtn label="Find in Workspace directory" href="/workspaces" variant="ghost" />
        </form>
      )}
    </PCard>
  );
}

export function MembershipsPage() {
  const { t, n } = useI18n();
  const tr = useTransport();
  const { q } = useUrlQuery();
  const totals = useTotals();
  const pager = useCursor(`${q.user}|${q.ws}|${q.role}|${q.status}`);
  const mq = { limit: pager.size, cursor: pager.cursor, role: (q.role || undefined) as MemberRole | 'OWNER' | undefined, status: (q.status || undefined) as 'ACTIVE' | 'SUSPENDED' | undefined };
  const scoped = q.user || q.ws;
  const list = useAdminQuery(
    ['memberships', q.user, q.ws, mq],
    (signal) => (q.user ? tr.users.memberships(q.user, mq, { signal }) : tr.workspaces.memberships(q.ws!, mq, { signal })),
    { enabled: !!scoped, placeholderData: (p) => p },
  );
  const inv = totals.data?.workspaces?.invitations?.find((x) => x.state === 'PENDING')?._count;
  return (
    <Frame onRefresh={() => void list.refetch()} refreshing={list.isFetching} updatedAt={list.dataUpdatedAt || totals.dataUpdatedAt || undefined}>
      <Kpis
        items={[
          { icon: 'branch', label: 'Active memberships', value: totals.data?.workspaces?.activeMemberships != null ? n(totals.data.workspaces.activeMemberships) : null },
          { icon: 'key', label: 'Owners', na: 'Source not connected', def: 'Exactly one per Workspace' },
          { icon: 'mail', label: 'Pending invitations', value: inv != null ? n(inv) : null, href: '/memberships/invitations' },
          { icon: 'lock', label: 'Suspended memberships', na: 'Source not connected' },
        ]}
      />
      <ScopePicker mode="user" />
      {q.user ? (
        <Box tone="info">
          {t('User')}: <UserRef id={q.user} />
        </Box>
      ) : q.ws ? (
        <Box tone="info">
          {t('Workspace')}: <WsRef id={q.ws} />
        </Box>
      ) : null}
      {scoped ? (
        <PageState q={list}>
          {(d) => (
            <DTable
              rows={d.items}
              pager={pager}
              nextCursor={d.nextCursor}
              total={null}
              filters={[
                { k: 'role', l: 'Role', o: [['OWNER', 'Owner'], ...MEMBER_ROLES.map((r) => [r, roleLabel(r)] as [string, string])] },
                { k: 'status', l: 'Status', o: [['ACTIVE', 'Active'], ['SUSPENDED', 'Suspended']] },
              ]}
              cols={[
                { k: 'u', l: 'User', r: (m) => <UserRef id={m.userId} /> },
                { k: 'ws', l: 'Workspace', r: (m) => <WsRef id={m.scopeId} /> },
                { k: 'scope', l: 'Scope binding', r: (m) => (m.spaceId !== m.scopeId ? <span className="tag ai">{t('Child of Company root')}</span> : <span className="tag">{t('Workspace')}</span>) },
                { k: 'role', l: 'Role', r: (m) => <RoleTag role={m.role} /> },
                { k: 'state', l: 'Status', r: (m) => <St s={m.state} /> },
                { k: 'joined', l: 'Joined', r: (m) => <Time iso={m.createdAt} mode="d" /> },
              ]}
              actions={(m) => <GoBtn label="Workspace" href={`/workspaces/${m.scopeId}/members`} variant="ghost" />}
            />
          )}
        </PageState>
      ) : null}
    </Frame>
  );
}

export function MembershipInvitationsPage() {
  const { t, n } = useI18n();
  const tr = useTransport();
  const qc = useQueryClient();
  const { q } = useUrlQuery();
  const totals = useTotals();
  const pager = useCursor(`${q.ws}|${q.status}`);
  const iq = { limit: pager.size, cursor: pager.cursor, status: (q.status || undefined) as AdminInvitation['state'] | undefined };
  const list = useAdminQuery(['ws-invitations', q.ws, iq], (signal) => tr.workspaces.invitations(q.ws!, iq, { signal }), { enabled: !!q.ws, placeholderData: (p) => p });
  const actions = useInvitationActions(q.ws ?? '', () => void qc.invalidateQueries({ queryKey: ['ws-invitations', q.ws] }));
  const count = (s: string) => totals.data?.workspaces?.invitations?.find((x) => x.state === s)?._count;
  return (
    <Frame onRefresh={() => void list.refetch()} refreshing={list.isFetching} updatedAt={list.dataUpdatedAt || totals.dataUpdatedAt || undefined}>
      <Kpis
        items={[
          { icon: 'mail', label: 'Pending invitations', value: count('PENDING') != null ? n(count('PENDING')) : null },
          { icon: 'clock', label: 'Expired invitations', value: count('EXPIRED') != null ? n(count('EXPIRED')) : null },
          { icon: 'checkc', label: 'Accepted', value: count('ACCEPTED') != null ? n(count('ACCEPTED')) : null },
          { icon: 'send', label: 'Invitation delivery rate', na: true, def: 'Delivery provider metrics not connected' },
        ]}
      />
      <ScopePicker mode="ws" allowUser={false} />
      {q.ws ? (
        <>
          <Box tone="info">
            {t('Workspace')}: <WsRef id={q.ws} />
          </Box>
          <PageState q={list}>
            {(d) => <DTable rows={d.items} pager={pager} nextCursor={d.nextCursor} total={null} filters={[{ k: 'status', l: 'Status', o: INVITE_STATUS }]} cols={invitationColumns(true)} actions={actions} />}
          </PageState>
        </>
      ) : null}
      <span className="sub">{t('Cross-Workspace invitation search is not in the approved contract.')}</span>
    </Frame>
  );
}
