'use client';
/** 04 Workspaces (P1) — directory, create, detail, ownership handover, members, invitations. */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, type ReactNode } from 'react';
import { Button } from '@/components/og';
import { DetailHeader, SuspensionFields, suspensionExpiry } from '@/components/admin/detail';
import { useFlow } from '@/components/admin/flow';
import { Fld, Inp, LTabs, RadioCards, Sel, Ta } from '@/components/admin/forms';
import { Dialog, useToast } from '@/components/admin/overlay';
import { ActBtn, Frame, GoBtn, PageState, usePage } from '@/components/admin/page';
import { Box, Checklist, IdCopy, Kpi, Kv, Ltr, PCard, St, Steps, Tag, Time } from '@/components/admin/primitives';
import { DTable, presetRange, useCursor } from '@/components/admin/table';
import { asFailure, type ApiFailure } from '@/api/errors';
import { requestJson } from '@/api/request';
import { ServerResult } from '@/components/admin/contract-result';
import { useRole } from '@/core/auth';
import { can } from '@/lib/permissions';
import { MEMBER_ROLES, type AdminInvitation, type AdminMembership, type AdminUser, type AdminWorkspace, type MemberRole, type ScopeMutationResult, type WorkspaceListQuery } from '@/api/types';
import { useAdminQuery, useTransport, useUrlQuery } from '@/core/data';
import { useI18n, usePrefs } from '@/core/prefs';
import { isCompanyOwnedTeam, roleLabel, RoleTag, UserCell, UserRef, WsCell, wsTitle, WsTypeTag } from './identity-shared';

const newUuid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : '00000000-0000-4000-8000-' + Date.now().toString(16).padStart(12, '0').slice(-12));

/* ---------------- Directory ---------------- */
export function WorkspacesPage() {
  const tr = useTransport();
  const { q, reset, set } = useUrlQuery();
  const filters = useMemo(() => ({ search: q.search, type: q.type as WorkspaceListQuery['type'], status: q.status as WorkspaceListQuery['status'], created: q.created, sort: (q.sort as WorkspaceListQuery['sort']) ?? 'createdAt_desc' }), [q.search, q.type, q.status, q.created, q.sort]);
  const pager = useCursor(JSON.stringify(filters));
  const query: WorkspaceListQuery = { limit: pager.size, cursor: pager.cursor, search: filters.search || undefined, type: filters.type || undefined, status: filters.status || undefined, sort: filters.sort, ...presetRange(filters.created) };
  const list = useAdminQuery(['workspaces', query], (signal) => tr.workspaces.list(query, { signal }), { placeholderData: (p) => p });
  return (
    <Frame onRefresh={() => void list.refetch()} refreshing={list.isFetching} updatedAt={list.dataUpdatedAt || undefined} actions={<GoBtn label="Create Team or Company" href="/workspaces/new" variant="primary" icon="plus" size="md" />}>
      <PageState q={list}>
        {(d) => (
          <DTable
            rows={d.items}
            pager={pager}
            nextCursor={d.nextCursor}
            total={null}
            filtered={!!(filters.search || filters.type || filters.status || filters.created)}
            onClear={() => reset()}
            filters={[
              { t: 'search', k: 'search', ph: 'Name or Workspace reference' },
              { k: 'type', l: 'Type', o: [['PERSONAL', 'Personal'], ['TEAM', 'Team'], ['COMPANY', 'Company']] },
              { k: 'status', l: 'Status', o: [['ACTIVE', 'Active'], ['SUSPENDED', 'Suspended']] },
              { t: 'date', k: 'created', l: 'Created' },
            ]}
            sort={{ value: filters.sort, onSort: () => set({ sort: filters.sort === 'createdAt' ? 'createdAt_desc' : 'createdAt' }) }}
            cols={[
              { k: 'name', l: 'Workspace', r: (w) => <WsCell w={w} /> },
              { k: 'type', l: 'Type', r: (w) => <WsTypeTag w={w} /> },
              { k: 'ref', l: 'Reference', r: (w) => <IdCopy id={w.id} /> },
              { k: 'owner', l: 'Owner', r: (w) => <UserRef id={w.ownerUserId} /> },
              { k: 'members', l: 'Members', num: true, r: (w) => <Ltr>{w.activeMembers}</Ltr> },
              { k: 'invites', l: 'Invitations', num: true, r: (w) => <Ltr>{w.pendingInvitations}</Ltr> },
              { k: 'status', l: 'Status', r: (w) => <St s={w.status} /> },
              { k: 'created', l: 'Created', sort: 'createdAt', r: (w) => <Time iso={w.createdAt} mode="d" /> },
            ]}
            actions={(w) => <GoBtn label="Open" href={`/workspaces/${w.id}`} />}
          />
        )}
      </PageState>
    </Frame>
  );
}

/* ---------------- Create ---------------- */
function OwnerPicker({ value, onPick }: { value: AdminUser | null; onPick: (u: AdminUser) => void }) {
  const { t } = useI18n();
  const tr = useTransport();
  const [s, setS] = useState('');
  const res = useAdminQuery(['owner-search', s], (signal) => tr.users.list({ search: s, limit: 6 }, { signal }), { enabled: s.trim().length >= 2 });
  return (
    <>
      <Fld label="Find owner">
        <Inp ph="Email or user ID" ltr value={s} onValue={setS} />
      </Fld>
      <div className="col" style={{ gap: 6 }}>
        {(res.data?.items ?? []).map((u) => {
          const why = u.status !== 'ACTIVE' ? `Not eligible: ${u.status.toLowerCase()}` : !u.emailVerified ? 'Not eligible: unverified' : '';
          return (
            <button key={u.id} type="button" className="chip" aria-pressed={value?.id === u.id} disabled={!!why} onClick={() => onPick(u)} style={{ justifyContent: 'flex-start', borderRadius: 12, padding: '8px 10px' }}>
              <UserCell u={u} />
              <span className="f1" />
              {why ? <Tag label={why} tone={u.status !== 'ACTIVE' ? 'dng' : 'warn'} /> : <Tag label="Eligible" tone="ok" />}
            </button>
          );
        })}
        {res.data && !res.data.items.length ? <span className="sub">{t('No matching entities')}</span> : null}
      </div>
    </>
  );
}

export function WorkspaceNewPage() {
  const { t } = useI18n();
  const tr = useTransport();
  const flow = useFlow();
  const router = useRouter();
  const [type, setType] = useState<'TEAM' | 'COMPANY'>('TEAM');
  const [owner, setOwner] = useState<AdminUser | null>(null);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [rpv, setRpv] = useState('');
  const policies = useAdminQuery(['retention-catalog', type], (signal) => tr.workspaces.retentionPolicies(type, { signal }), { enabled: tr.mode === 'live' });
  // The catalog also carries the owner-approved Personal policy; only policies applicable to this Workspace type can be chosen.
  const applicable = (policies.data?.items ?? []).filter((p) => (p.applicableContexts as string[]).includes(type));
  // Stable client ID → creation is idempotent across retries of the same intent.
  const [id] = useState(newUuid);
  const ready = !!owner && title.trim().length >= 2 && /^[A-Za-z0-9._-]{1,80}$/.test(rpv) && (tr.mode === 'mock' || applicable.some((p) => p.version === rpv));
  const create = () =>
    flow({
      title: 'Create Workspace',
      action: 'workspaces.create',
      targetId: id,
      target: (
        <>
          {t(type === 'COMPANY' ? 'Company' : 'Team')} · <span dir="auto">{title}</span>
        </>
      ),
      current: [['Owner', owner ? <UserCell u={owner} /> : '—']],
      impact: ['A new Workspace is created with the selected owner', 'An audit event and owner notification are sent'],
      publicReason: false,
      mfa: true,
      confirm: 'Create',
      run: async (v) => {
        const w = await tr.workspaces.create(
          { id, type, ownerUserId: owner!.id, title: title.trim(), description: desc.trim() || undefined, retentionPolicyVersion: rpv, reason: v.reason, internalNote: v.note || undefined },
          { idempotencyKey: v.idempotencyKey },
        );
        router.push(`/workspaces/${w.id}`);
      },
    });
  return (
    <Frame noRefresh>
      <div className="split">
        <div className="col" style={{ gap: 16 }}>
          <PCard title="1 · Type">
            <RadioCards
              name="wtype"
              value={type}
              onValue={(v) => { setType(v as 'TEAM' | 'COMPANY'); setRpv(''); }}
              opts={[
                ['TEAM', 'Team', 'Independent Team Space with its own members'],
                ['COMPANY', 'Company', 'Company root; child Teams are created inside it by the Company'],
              ]}
            />
          </PCard>
          <PCard title="2 · Owner" sub={t('Must be an existing, active, verified user')}>
            <OwnerPicker value={owner} onPick={setOwner} />
          </PCard>
          <PCard title="3 · Details">
            <Fld label="Name" req help="2–80 characters">
              <Inp value={title} onValue={setTitle} maxLength={300} required />
            </Fld>
            <Fld label="Short description" opt>
              <Ta rows={2} value={desc} onValue={setDesc} maxLength={10000} />
            </Fld>
            <Fld label="Retention policy version" req help="Select an applicable provisioned retention policy. Policies are immutable and supplied by the server.">
              {tr.mode === 'live' ? <Sel value={rpv} onValue={setRpv} opts={[[ '', 'Choose a value' ], ...applicable.map((p): [string, string] => [p.version, p.version])]} /> : <Inp mono value={rpv} onValue={setRpv} maxLength={80} required />}
            </Fld>
            {tr.mode === 'live' ? <PageState q={policies}>{() => applicable.length ? null : <Box tone="warning">{t('No applicable retention policy is provisioned. Workspace creation requires operator provisioning.')}</Box>}</PageState> : null}
            <Fld label="Visibility" help="Only allowlisted options are offered.">
              <Sel opts={[['private', 'Private (invite only)']]} value="private" disabled />
            </Fld>
          </PCard>
        </div>
        <div className="col" style={{ gap: 16 }}>
          <PCard title="Review">
            <Kv
              pairs={[
                ['Type', <Tag key="t" label={type === 'COMPANY' ? 'Company' : 'Team'} tone={type === 'COMPANY' ? 'info' : ''} />],
                ['Owner', owner ? <UserCell key="o" u={owner} /> : <span key="o" className="sub">{t('Not selected')}</span>],
                ['Visibility', t('Private (invite only)')],
                ['Reference', <IdCopy key="i" id={id} />],
              ]}
            />
            <Checklist
              items={[
                [true, 'Owner becomes the single Owner immediately'],
                [true, 'No Personal Workspace is created'],
                [true, 'No session is created for the owner'],
                ['w', 'Create is idempotent; repeating the request will not create duplicates'],
              ]}
            />
            <ActBtn label={type === 'COMPANY' ? 'Create Company' : 'Create Team'} variant="primary" size="md" perm="admin.workspaces.create" disabled={!ready} onClick={create} />
            {!owner ? <span className="help">{t('Select an eligible owner first.')}</span> : null}
          </PCard>
        </div>
      </div>
    </Frame>
  );
}

/* ---------------- Detail shell ---------------- */
function useWs() {
  const { params } = usePage();
  const tr = useTransport();
  const id = params.workspaceRef;
  return { id, q: useAdminQuery(['workspace', id], (signal) => tr.workspaces.get(id, { signal })) };
}

function WsTabs({ id, cur }: { id: string; cur: string }) {
  const { t } = useI18n();
  return (
    <nav className="tabs" aria-label={t('Workspace sections')}>
      {(
        [
          ['', 'Overview'],
          ['/members', 'Members'],
          ['/invitations', 'Invitations'],
          ['/transfer', 'Ownership handover'],
        ] as const
      ).map(([s, l]) => (
        <Link key={s} href={`/workspaces/${id}${s}`} aria-selected={cur === s} role="tab">
          {t(l)}
        </Link>
      ))}
    </nav>
  );
}

function WsFrame({ sub, actions, children }: { sub?: string; actions?: (w: AdminWorkspace) => ReactNode; children: (w: AdminWorkspace) => ReactNode }) {
  const { t } = useI18n();
  const { id, q } = useWs();
  const w = q.data;
  const crumbs: Array<[ReactNode, string?]> = [];
  if (w && isCompanyOwnedTeam(w) && w.parentScopeId) crumbs.push([t('Company'), `/workspaces/${w.parentScopeId}`]);
  if (sub && w) crumbs.push([wsTitle(w), `/workspaces/${w.id}`]);
  return (
    <Frame
      title={sub ? undefined : w ? wsTitle(w) : undefined}
      crumbs={crumbs}
      status={
        !sub && w ? (
          <>
            <St s={w.status} />
            <WsTypeTag w={w} />
          </>
        ) : null
      }
      onRefresh={() => void q.refetch()}
      refreshing={q.isFetching}
      updatedAt={q.dataUpdatedAt || undefined}
      actions={w && actions ? actions(w) : undefined}
    >
      <PageState q={q}>
        {(ws) => (
          <>
            <WsTabs id={id} cur={sub ?? ''} />
            {children(ws)}
          </>
        )}
      </PageState>
    </Frame>
  );
}

export function WorkspaceDetailPage() {
  const { t, n } = useI18n();
  const tr = useTransport();
  const flow = useFlow();
  const qc = useQueryClient();
  const { prefs } = usePrefs();
  const [tab, setTab] = useState('admin');
  const [edit, setEdit] = useState(false);
  const refresh = (id: string) => {
    void qc.invalidateQueries({ queryKey: ['workspace', id] });
    void qc.invalidateQueries({ queryKey: ['workspaces'] });
  };
  return (
    <WsFrame>
      {(w) => (
        <>
          <DetailHeader
            title={<span dir="auto">{wsTitle(w)}</span>}
            id={w.id}
            state={
              <>
                <WsTypeTag w={w} />
                <St s={w.status} />
              </>
            }
            meta={isCompanyOwnedTeam(w) ? <span>{t('Logical Team of a Company')} · {t('typed scope reference, not a physical Space')}</span> : undefined}
            actions={
              <>
                <ActBtn label="Edit metadata" icon="edit" size="md" perm="admin.workspaces.update" onClick={() => setEdit(true)} />
                {w.status === 'SUSPENDED' ? (
                  <ActBtn
                    label="Reactivate"
                    size="md"
                    perm="admin.workspaces.reactivate"
                    onClick={() =>
                      flow({
                        title: 'Reactivate Workspace',
                        action: 'workspaces.reactivate',
                        targetId: w.id,
                        target: <WsCell w={w} />,
                        revision: w.revision,
                        impact: ['Members can edit again'],
                        confirm: 'Reactivate',
                        mfa: true,
                        run: async (v) => {
                          await tr.workspaces.reactivate(w.id, { reason: v.reason, internalNote: v.note || undefined, revision: w.revision }, { idempotencyKey: v.idempotencyKey });
                        },
                        onDone: () => refresh(w.id),
                        onConflict: () => refresh(w.id),
                      })
                    }
                  />
                ) : (
                  <ActBtn
                    label="Suspend"
                    variant="danger"
                    size="md"
                    perm="admin.workspaces.suspend"
                    onClick={() =>
                      flow({
                        title: 'Suspend Workspace',
                        action: 'workspaces.suspend',
                        targetId: w.id,
                        target: <WsCell w={w} />,
                        revision: w.revision,
                        impact: ['Members can view but not change content (read-only)', 'Nothing is deleted; invitations are paused', 'Owner and admins are notified with the public reason'],
                        fields: (v, set, errors) => <SuspensionFields v={v} set={set} errors={errors} />,
                        initial: { stype: 'temp' },
                        validate: (v) => (suspensionExpiry(v.values, prefs.tz).error ? { expiresAt: 'invalid' } : null),
                        confirm: 'Suspend Workspace',
                        danger: true,
                        mfa: true,
                        run: async (v) => {
                          await tr.workspaces.suspend(w.id, { reason: v.reason, internalNote: v.note || undefined, revision: w.revision, expiresAt: suspensionExpiry(v.values, prefs.tz).expiresAt }, { idempotencyKey: v.idempotencyKey });
                        },
                        onDone: () => refresh(w.id),
                        onConflict: () => refresh(w.id),
                      })
                    }
                  />
                )}
                {w.type !== 'PERSONAL' ? <GoBtn label="Initiate ownership transfer" href={`/workspaces/${w.id}/transfer`} icon="share" size="md" /> : null}
              </>
            }
          />
          {w.status === 'SUSPENDED' ? (
            <Box tone="warning">
              <b>{t('Suspended — read-only for members.')}</b> {t('Content is preserved and nothing is deleted. Expires')} {w.suspension?.expiresAt ? <Time iso={w.suspension.expiresAt} mode="d" /> : t('Indefinite')}
              {w.suspension?.publicReason ? (
                <>
                  . {t('Reason')}: “<span dir="auto">{w.suspension.publicReason}</span>”
                </>
              ) : null}
            </Box>
          ) : null}
          <div className="grid g4">
            <Kpi icon="users" label="Members" value={n(w.activeMembers)} href={`/workspaces/${w.id}/members`} />
            <Kpi icon="mail" label="Pending invitations" value={n(w.pendingInvitations)} href={`/workspaces/${w.id}/invitations`} />
            <Kpi icon="grid" label="Storage used" na={w.usage.available ? undefined : 'Source not connected'} />
            <Kpi icon="card" label="Subscription" na="Source not connected" />
          </div>
          <div className="grid g2">
            <PCard title="Details">
              <Kv
                pairs={[
                  ['Type', <WsTypeTag key="t" w={w} />],
                  ['Owner', <UserRef key="o" id={w.ownerUserId} />],
                  ['Created', <Time key="c" iso={w.createdAt} />],
                  ['Public name', <span key="n" dir="auto">{wsTitle(w)}</span>],
                  ['Parent scope', w.parentScopeId ? <Link key="p" href={`/workspaces/${w.parentScopeId}`}>{t('Company root')}</Link> : '—'],
                  ['Lifecycle', <Ltr key="l">{w.lifecycleState}</Ltr>],
                  ['Revision', <Ltr key="r">{`${w.revision} · custody ${w.custodyRevision}`}</Ltr>],
                ]}
              />
            </PCard>
            <PCard title="Administration & history">
              <LTabs
                value={tab}
                onValue={setTab}
                opts={[
                  ['admin', 'Administration'],
                  ['hist', 'History'],
                ]}
              />
              {tab === 'admin' ? (
                <Checklist
                  items={[
                    [true, 'Ownership changes only through successor acceptance (ADR 0029)'],
                    [true, 'Suspension makes the Workspace read-only; nothing is deleted'],
                    ['x', 'Private content (tasks, chats, files) is not viewable here'],
                    [isCompanyOwnedTeam(w) ? 'w' : true, isCompanyOwnedTeam(w) ? 'Company-owned Team cannot be converted to an independent Space' : 'Deletion is handled in Privacy › Deletions after handover'],
                  ]}
                />
              ) : (
                <GoBtn label="Open in Audit" href={`/audit?targetId=${w.id}`} variant="ghost" />
              )}
            </PCard>
          </div>
          {tr.mode === 'live' ? <WorkspaceOperationalRecords workspace={w} /> : null}
          <EditWsDrawer open={edit} onClose={() => setEdit(false)} w={w} onSaved={() => refresh(w.id)} />
        </>
      )}
    </WsFrame>
  );
}

function EditWsDrawer({ open, onClose, w, onSaved }: { open: boolean; onClose: () => void; w: AdminWorkspace; onSaved: () => void }) {
  const { t, tf } = useI18n();
  const tr = useTransport();
  const toast = useToast();
  const [title, setTitle] = useState(w.profile?.title ?? '');
  const [desc, setDesc] = useState(w.profile?.description ?? '');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiFailure | null>(null);
  const [key] = useState(newUuid);
  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await tr.workspaces.update(w.id, { title: title.trim(), description: desc.trim() || undefined, reason: reason.trim(), revision: w.revision }, { idempotencyKey: key });
      toast(
        <>
          {t('Server confirmed')} · <Ltr>{`r${r.revision}`}</Ltr>
        </>,
      );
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
      title={t('Edit Workspace metadata')}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" loading={busy} disabled={!title.trim() || !reason.trim()} onClick={save}>
            {t('Save changes')}
          </Button>
        </>
      }
    >
      <Fld label="Public name" req>
        <Inp value={title} onValue={setTitle} maxLength={300} required />
      </Fld>
      <Fld label="Description" opt>
        <Ta rows={2} value={desc} onValue={setDesc} maxLength={10000} />
      </Fld>
      <Fld label="Reason" req>
        <Ta value={reason} onValue={setReason} maxLength={500} required />
      </Fld>
      <Box tone="info">{t('Saved with revision check. If someone else edits first, you will see a compare view.')}</Box>
      {err?.kind === 'conflict' ? (
        <Box tone="warning" action={<Button size="sm" onClick={() => { onSaved(); onClose(); }}>{t('Refresh & reapply')}</Button>}>
          <b>{t('Someone else changed this record (409 revision conflict).')}</b> {t('Your changes were not saved. Compare the current server state, then reapply.')}
        </Box>
      ) : err ? (
        <Box tone="danger">{err.kind === 'forbidden' ? t('Either your role lacks the capability or your MFA verification is older than 5 minutes. Nothing changed.') : tf('Server returned {status}. Nothing was changed.', { status: err.status ?? 500 })}</Box>
      ) : null}
    </Dialog>
  );
}

/* ---------------- Ownership handover ---------------- */
function SuccessorPicker({ workspace, onSelect }: { workspace: AdminWorkspace; onSelect: (id: string) => void }) {
  const tr = useTransport();
  const pager = useCursor(workspace.id);
  const members = useAdminQuery(['handover-members', workspace.id, pager.cursor, pager.size], (signal) => tr.workspaces.memberships(workspace.id, { limit: pager.size, cursor: pager.cursor, status: 'ACTIVE' }, { signal }));
  return <PageState q={members}>{(data) => <DTable title="Eligible successor memberships" rows={data.items.filter((row) => row.role !== 'OWNER')} pager={pager} nextCursor={data.nextCursor} total={null} cols={[
    { k: 'user', l: 'User', r: (row) => <UserRef id={row.userId} /> },
    { k: 'access', l: 'Successor access ID', r: (row) => <IdCopy id={row.id} /> },
    { k: 'role', l: 'Role', r: (row) => <RoleTag role={row.role} /> },
  ]} actions={(row) => <ActBtn label="Select" onClick={() => onSelect(row.id)} />} />}</PageState>;
}

function WorkspaceOperationalRecords({ workspace }: { workspace: AdminWorkspace }) {
  const role = useRole();
  const { t } = useI18n();
  const usage = useAdminQuery(['contract', 'workspace-storage', workspace.spaceId], (signal) => requestJson('platformAdminP3_get_operations_storage_usage', { query: { groupBy: 'SPACE', spaceId: workspace.spaceId, limit: 25 } }, { signal }), { enabled: can(role, 'admin.storage.read'), retry: false });
  return <div className="grid g2">
    {can(role, 'admin.storage.read') ? <PCard title="Storage used"><PageState q={usage}>{(data) => <ServerResult data={data} />}</PageState></PCard> : null}
    {can(role, 'admin.subscriptions.read') ? <PCard title="Subscription"><Box tone="info">{t('Choose the exact commercial customer before loading subscriptions or financial records. Logical Team scopes remain separate from Company storage scopes.')}</Box><GoBtn label="Subscriptions" href="/subscriptions" /><IdCopy id={workspace.id} /></PCard> : null}
  </div>;
}

export function WorkspaceTransferPage() {
  const { t } = useI18n();
  const tr = useTransport();
  const flow = useFlow();
  const [successor, setSuccessor] = useState('');
  const [result, setResult] = useState<ScopeMutationResult | null>(null);
  return (
    <WsFrame sub="/transfer">
      {(w) => (
        <>
          <Steps list={['Initiated by admin', 'Waiting for successor', 'Successor re-authenticated', 'Completed atomically']} cur={result ? 1 : 0} />
          <div className="split">
            <div className="col" style={{ gap: 16 }}>
              {!result ? (
                <PCard title="Start handover">
                  <Kv pairs={[['Current owner', <UserRef key="o" id={w.ownerUserId} />]]} />
                  <SuccessorPicker workspace={w} onSelect={setSuccessor} />
                  <Fld label="Successor access ID" req help="Use the active membership ID as the successor access ID. The successor must accept and reauthenticate in the Planner app.">
                    <Inp mono value={successor} onValue={setSuccessor} ph="00000000-0000-0000-0000-000000000000" />
                  </Fld>
                  <Box tone="warning">{t('The successor must accept in the Planner app and sign in again. Admins cannot complete the transfer for them.')}</Box>
                  <ActBtn
                    label="Send handover request"
                    variant="primary"
                    size="md"
                    perm="admin.workspaces.transfer_owner"
                    disabled={!/^[0-9a-f-]{36}$/i.test(successor) || w.type === 'PERSONAL'}
                    onClick={() =>
                      flow({
                        title: 'Send handover request',
                        action: 'workspaces.ownerTransfer',
                        targetId: w.id,
                        target: t('Ownership of this Workspace'),
                        revision: w.custodyRevision,
                        impact: ['Successor receives a request in the Planner app', 'Current owner stays owner until the successor accepts and re-authenticates'],
                        publicReason: false,
                        mfa: true,
                        confirm: 'Send request',
                        run: async (v) => {
                          const r = await tr.workspaces.ownerTransfer(w.id, { reason: v.reason, internalNote: v.note || undefined, revision: w.custodyRevision, successorAccessId: successor }, { idempotencyKey: v.idempotencyKey });
                          setResult(r);
                          return { kind: 'pending_approval', reference: r.id, message: t('Waiting for successor') };
                        },
                      })
                    }
                  />
                </PCard>
              ) : (
                <PCard title="Handover status" actions={<Tag label="Waiting for successor" tone="warn" dot />}>
                  <Kv
                    pairs={[
                      ['Request', <IdCopy key="r" id={result.id} />],
                      ['State', <St key="s" s={result.state} />],
                      ['Current owner', <span key="o" className="row wrap" style={{ gap: 6 }}><UserRef id={w.ownerUserId} /><Tag label="Remains owner until completion" /></span>],
                      ['Expires', <Time key="e" iso={result.expiresAt} />],
                    ]}
                  />
                  <Box tone="info">{t('In the Planner app — not from this admin page')}</Box>
                  <ActBtn label="Cancel request" variant="danger" connected={false} />
                </PCard>
              )}
            </div>
            <div className="col" style={{ gap: 16 }}>
              <PCard title="Risks & validation">
                <Checklist
                  items={[
                    [true, 'Successor is an active member'],
                    [true, 'Successor email is verified'],
                    [true, 'No pending deletion on this Workspace'],
                    ['w', 'If another handover starts, this one is canceled (conflict)'],
                  ]}
                />
                <span className="sub">{t('Checked by the server when the request is sent.')}</span>
              </PCard>
            </div>
          </div>
        </>
      )}
    </WsFrame>
  );
}

/* ---------------- Members ---------------- */
function useMemberActions(ws: AdminWorkspace, onChanged: () => void) {
  const flow = useFlow();
  const tr = useTransport();
  const { t } = useI18n();
  return {
    remove: (m: AdminMembership) =>
      flow({
        title: 'Remove member',
        action: 'workspaces.removeMembership',
        targetId: m.id,
        target: <UserRef id={m.userId} />,
        revision: m.revision,
        current: [['Role', <RoleTag key="r" role={m.role} />]],
        impact: ['Member loses access to this Workspace immediately', 'Shared items they created stay in the Workspace'],
        confirm: 'Remove member',
        danger: true,
        mfa: true,
        run: async (v) => {
          await tr.workspaces.removeMembership(ws.id, { reason: v.reason, internalNote: v.note || undefined, revision: m.revision, membershipId: m.id }, { idempotencyKey: v.idempotencyKey });
        },
        onDone: onChanged,
        onConflict: onChanged,
      }),
    role: (m: AdminMembership) =>
      flow({
        title: 'Change member role',
        action: 'workspaces.changeRole',
        targetId: m.id,
        target: <UserRef id={m.userId} />,
        revision: m.revision,
        current: [
          ['Workspace', <WsCell key="w" w={ws} />],
          ['Current role', <RoleTag key="r" role={m.role} />],
          ['Resulting scope', ws.type === 'COMPANY' ? t('Company root and all child Teams') : isCompanyOwnedTeam(ws) ? t('This Company-owned Team only') : t('This Workspace')],
          ['Effective', t('Immediately (no scheduling in this contract)')],
        ],
        initial: { role: m.role === 'ADMIN' ? 'MEMBER' : 'ADMIN' },
        fields: (v, set) => (
          <Fld label="New role" help="Owner is changed only through ownership handover.">
            <Sel raw opts={MEMBER_ROLES.map((r) => [r, roleLabel(r)] as [string, string])} value={v.role} onValue={(x) => set('role', x)} />
          </Fld>
        ),
        validate: (v) => (v.values.role === m.role ? { role: 'unchanged' } : null),
        confirm: 'Change role',
        mfa: true,
        run: async (v) => {
          await tr.workspaces.changeRole(ws.id, { reason: v.reason, internalNote: v.note || undefined, revision: m.revision, membershipId: m.id, role: v.values.role as MemberRole }, { idempotencyKey: v.idempotencyKey });
        },
        onDone: onChanged,
        onConflict: onChanged,
      }),
  };
}

export function InviteDrawer({ ws, open, onClose, onDone }: { ws: AdminWorkspace; open: boolean; onClose: () => void; onDone: () => void }) {
  const { t, tf } = useI18n();
  const tr = useTransport();
  const toast = useToast();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [role, setRole] = useState<MemberRole>('MEMBER');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiFailure | null>(null);
  const [key, setKey] = useState(newUuid);
  const send = async () => {
    if (!user) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await tr.workspaces.addMembership(ws.id, { userId: user.id, role, reason: reason.trim() }, { idempotencyKey: key });
      toast(
        <>
          {t('Invitation sent')} · <St s={r.state} />
        </>,
        'info',
      );
      setKey(newUuid());
      onDone();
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
      title={t('Invite member')}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" loading={busy} disabled={!user || !reason.trim()} onClick={send}>
            {t('Send invitation')}
          </Button>
        </>
      }
    >
      <OwnerPicker value={user} onPick={setUser} />
      <Fld label="Role">
        <Sel raw opts={MEMBER_ROLES.map((r) => [r, roleLabel(r)] as [string, string])} value={role} onValue={(v) => setRole(v as MemberRole)} />
      </Fld>
      <Fld label="Reason" req>
        <Ta value={reason} onValue={setReason} maxLength={500} required />
      </Fld>
      <Box tone="info">{t('The person must accept the invitation in the Planner app. Admins cannot add members directly. No invitation code is shown here.')}</Box>
      {err ? <Box tone="danger">{err.kind === 'conflict' ? t('Already a member or invited') : err.kind === 'forbidden' ? t('Either your role lacks the capability or your MFA verification is older than 5 minutes. Nothing changed.') : tf('Server returned {status}. Nothing was changed.', { status: err.status ?? 500 })}</Box> : null}
    </Dialog>
  );
}

export function WorkspaceMembersPage() {
  const [invite, setInvite] = useState(false);
  return (
    <WsFrame sub="/members" actions={() => <ActBtn label="Invite member" variant="primary" icon="plus" size="md" perm="admin.memberships.add" onClick={() => setInvite(true)} />}>
      {(w) => <MembersBody w={w} invite={invite} setInvite={setInvite} />}
    </WsFrame>
  );
}

function MembersBody({ w, invite, setInvite }: { w: AdminWorkspace; invite: boolean; setInvite: (v: boolean) => void }) {
  const { t, n } = useI18n();
  const tr = useTransport();
  const qc = useQueryClient();
  const id = w.id;
  const { q } = useUrlQuery();
  const pager = useCursor(`${q.role}|${q.state}`);
  const mq = { limit: pager.size, cursor: pager.cursor, role: (q.role || undefined) as MemberRole | 'OWNER' | undefined, status: (q.state || undefined) as AdminMembership['state'] | undefined };
  const list = useAdminQuery(['ws-members', id, mq], (signal) => tr.workspaces.memberships(id, mq, { signal }), { placeholderData: (p) => p });
  const changed = () => {
    void qc.invalidateQueries({ queryKey: ['ws-members', id] });
    void qc.invalidateQueries({ queryKey: ['workspace', id] });
  };
  const acts = useMemberActions(w, changed);
  return (
    <>
      <div className="grid g4">
        <Kpi label="Active members" value={n(w.activeMembers)} />
        <Kpi label="Seat capacity (domain)" na={w.capacity.available ? undefined : 'Source not connected'} def="Enforced by the Workspace domain" />
        <Kpi label="Pending invitations" value={n(w.pendingInvitations)} href={`/workspaces/${w.id}/invitations`} />
        <Kpi label="Suspended memberships" value={list.data ? n(list.data.items.filter((m) => m.state === 'SUSPENDED').length) : null} def="On this page" />
      </div>
      {w.type === 'COMPANY' ? <Box tone="info">{t('Company root membership grants access to child Teams according to Company rules. Child Team memberships are bound to the root.')}</Box> : null}
      <PageState q={list}>
        {(d) => (
          <DTable
            rows={d.items}
            pager={pager}
            nextCursor={d.nextCursor}
            total={null}
            filters={[
              { k: 'role', l: 'Role', o: [['OWNER', 'Owner'], ...MEMBER_ROLES.map((r) => [r, roleLabel(r)] as [string, string])] },
              { k: 'state', l: 'State', o: [['ACTIVE', 'Active'], ['SUSPENDED', 'Suspended'], ['LEFT', 'Left'], ['REVOKED', 'Revoked']] },
            ]}
            cols={[
              { k: 'u', l: 'Member', r: (m) => <UserRef id={m.userId} /> },
              { k: 'role', l: 'Role', r: (m) => (<span className="row wrap" style={{ gap: 6 }}><RoleTag role={m.role} />{m.role === 'OWNER' ? <Tag label="Single owner" /> : null}</span>) },
              { k: 'state', l: 'Membership', r: (m) => <St s={m.state} /> },
              { k: 'joined', l: 'Joined', r: (m) => <Time iso={m.createdAt} mode="d" /> },
              { k: 'ref', l: 'Membership ref', r: (m) => <IdCopy id={m.id} /> },
            ]}
            actions={(m) =>
              m.role === 'OWNER' ? (
                <GoBtn label="Transfer ownership" href={`/workspaces/${w.id}/transfer`} />
              ) : m.state === 'ACTIVE' ? (
                <>
                  <ActBtn label="Change role" perm="admin.memberships.update_role" onClick={() => acts.role(m)} />
                  <ActBtn label="Remove" variant="danger" perm="admin.memberships.remove" onClick={() => acts.remove(m)} />
                </>
              ) : null
            }
          />
        )}
      </PageState>
      <InviteDrawer ws={w} open={invite} onClose={() => setInvite(false)} onDone={changed} />
    </>
  );
}

/* ---------------- Invitations ---------------- */
export function invitationColumns(withWs: boolean) {
  return [
    { k: 'who', l: 'Invitee' as const, r: (i: AdminInvitation) => (i.recipientUserId ? <UserRef id={i.recipientUserId} /> : <span className="sub">—</span>) },
    ...(withWs ? [{ k: 'ws', l: 'Workspace' as const, r: (i: AdminInvitation) => <Link href={`/workspaces/${i.scopeId}/invitations`} className="idc">{i.scopeId.slice(0, 8)}…</Link> }] : []),
    { k: 'role', l: 'Role' as const, r: (i: AdminInvitation) => <RoleTag role={i.memberRole} /> },
    { k: 'gen', l: 'Generation' as const, num: true, r: (i: AdminInvitation) => <Ltr>{`#${i.revision}`}</Ltr> },
    { k: 'status', l: 'Status' as const, r: (i: AdminInvitation) => <St s={i.state} /> },
    { k: 'sent', l: 'Sent' as const, r: (i: AdminInvitation) => <Time iso={i.createdAt} mode="d" /> },
    { k: 'expires', l: 'Expires' as const, r: (i: AdminInvitation) => (i.state === 'PENDING' ? <Time iso={i.expiresAt} mode="d" /> : '—') },
    { k: 'delivery', l: 'Delivery' as const, r: () => <Tag label="Not reported" /> },
  ];
}

export function useInvitationActions(wsId: string, onChanged: () => void) {
  const flow = useFlow();
  const tr = useTransport();
  const { t } = useI18n();
  return function invitationActions(i: AdminInvitation) {
    return (
    <>
      {i.state === 'PENDING' || i.state === 'EXPIRED' ? (
        <ActBtn
          label="Resend"
          perm="admin.memberships.invitations.manage"
          onClick={() =>
            flow({
              title: 'Resend invitation',
              action: 'workspaces.resendInvitation',
              targetId: i.id,
              target: t('Invitation'),
              revision: i.revision,
              impact: ['A new generation is issued; the previous link stops working', 'Expiry restarts from now (7 days)'],
              publicReason: false,
              confirm: 'Resend',
              mfa: true,
              run: async (v) => {
                await tr.workspaces.resendInvitation(wsId, { reason: v.reason, internalNote: v.note || undefined, revision: i.revision, invitationId: i.id }, { idempotencyKey: v.idempotencyKey });
              },
              onDone: onChanged,
              onConflict: onChanged,
            })
          }
        />
      ) : null}
      {i.state === 'PENDING' ? (
        <ActBtn
          label="Cancel"
          variant="danger"
          perm="admin.memberships.invitations.manage"
          onClick={() =>
            flow({
              title: 'Cancel invitation',
              action: 'workspaces.cancelInvitation',
              targetId: i.id,
              target: t('Pending invitation'),
              revision: i.revision,
              impact: ['The invitation link stops working immediately'],
              publicReason: false,
              confirm: 'Cancel invitation',
              danger: true,
              mfa: true,
              run: async (v) => {
                await tr.workspaces.cancelInvitation(wsId, { reason: v.reason, internalNote: v.note || undefined, revision: i.revision, invitationId: i.id }, { idempotencyKey: v.idempotencyKey });
              },
              onDone: onChanged,
              onConflict: onChanged,
            })
          }
        />
      ) : null}
    </>
    );
  };
}

export const INVITE_STATUS: Array<[string, string]> = [
  ['PENDING', 'Pending'],
  ['ACCEPTED', 'Accepted'],
  ['DECLINED', 'Declined'],
  ['REVOKED', 'Canceled'],
  ['EXPIRED', 'Expired'],
];

export function WorkspaceInvitationsPage() {
  const { params } = usePage();
  return <InvitationsBody id={params.workspaceRef} />;
}

function InvitationsBody({ id }: { id: string }) {
  const tr = useTransport();
  const qc = useQueryClient();
  const { q } = useUrlQuery();
  const pager = useCursor(`${q.status}|${q.sent}`);
  const [invite, setInvite] = useState(false);
  const iq = { limit: pager.size, cursor: pager.cursor, status: (q.status || undefined) as AdminInvitation['state'] | undefined, ...presetRange(q.sent) };
  const list = useAdminQuery(['ws-invitations', id, iq], (signal) => tr.workspaces.invitations(id, iq, { signal }), { placeholderData: (p) => p });
  const changed = () => {
    void qc.invalidateQueries({ queryKey: ['ws-invitations', id] });
    void qc.invalidateQueries({ queryKey: ['workspace', id] });
  };
  const actions = useInvitationActions(id, changed);
  return (
    <WsFrame sub="/invitations" actions={() => <ActBtn label="Issue invitation" variant="primary" icon="plus" size="md" perm="admin.memberships.add" onClick={() => setInvite(true)} />}>
      {(w) => (
        <>
          <PageState q={list}>
            {(d) => (
              <DTable
                rows={d.items}
                pager={pager}
                nextCursor={d.nextCursor}
                total={null}
                filters={[
                  { k: 'status', l: 'Status', o: INVITE_STATUS },
                  { t: 'date', k: 'sent', l: 'Sent' },
                ]}
                cols={invitationColumns(false)}
                actions={actions}
              />
            )}
          </PageState>
          <InviteDrawer ws={w} open={invite} onClose={() => setInvite(false)} onDone={changed} />
        </>
      )}
    </WsFrame>
  );
}
