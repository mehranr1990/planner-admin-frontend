'use client';
/** 14 Support + 15 Moderation (P4) — no approved contract (G-13). Moderation is SUPER_ADMIN-only until a MODERATOR role exists (G-01). */
import Link from 'next/link';
import { useState } from 'react';
import { Avatar, Button, Icon } from '@/components/og';
import { HBars, LineChart } from '@/components/admin/charts';
import { ExportAction } from '@/components/admin/detail';
import { Fld, Inp, LTabs, RadioCards, Sel, Sw, Ta } from '@/components/admin/forms';
import { Dialog } from '@/components/admin/overlay';
import { GoBtn, useConnected, usePage } from '@/components/admin/page';
import { Bar, Box, Empty, IdCopy, Kpis, Kv, Ltr, PCard, Person, St, Tag, Time, Timeline } from '@/components/admin/primitives';
import { DTable, Table } from '@/components/admin/table';
import { useProvisional, useTransport } from '@/core/data';
import { useI18n } from '@/core/prefs';
import { formatDayLabel } from '@/lib/format';
import { PBtn, PolicyEditor, ProvPage, useFilteredRows, useProvAction, useProvFlow, type PolicyVersion } from './prov';

interface UserLite {
  id: string;
  name: string;
  email: string;
  status: string;
}
interface Ticket {
  id: string;
  subject: string;
  user: UserLite;
  ws: string | null;
  wsId: string | null;
  status: string;
  prio: string;
  cat: string;
  assignee: string | null;
  sla: number;
  created: string;
  thread?: Array<{ who: string; kind: 'customer' | 'public' | 'internal'; at: string; text: string; file?: string }>;
  timeline?: Array<{ t: string; tone?: string; at: string }>;
}

function SlaTag({ x }: { x: Ticket }) {
  const { t, n } = useI18n();
  if (x.status === 'Resolved' || x.status === 'Closed') return <Tag label="Met" tone="ok" />;
  if (x.sla < 0) return <Tag label={<>{t('Overdue')} <Ltr>{`${n(-x.sla)}m`}</Ltr></>} tone="dng" dot />;
  return <Tag label={<Ltr>{`${n(Math.floor(x.sla / 60))}h ${n(x.sla % 60)}m`}</Ltr>} tone={x.sla < 120 ? 'warn' : ''} dot />;
}

function AssignDrawer({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const { t } = useI18n();
  const act = useProvAction();
  const ops = useProvisional<string[]>('support.operators').data ?? [];
  const [assignee, setAssignee] = useState('');
  const [prio, setPrio] = useState('Normal');
  const [status, setStatus] = useState('Open');
  return (
    <Dialog
      open
      onClose={onClose}
      title={t('Assign ticket')}
      footer={
        <>
          <Button onClick={onClose}>{t('Cancel')}</Button>
          <PBtn
            label="Assign"
            variant="primary"
            size="md"
            disabled={!assignee}
            onClick={async () => {
              for (const id of ids) await act('support.assign', id, 'Server confirmed', { assignee, priority: prio, status });
              onClose();
            }}
          />
        </>
      }
    >
      <Fld label="Assignee">
        <Sel raw opts={[['', '—'] as [string, string], ...ops.slice(0, 3).map((o) => [o, o] as [string, string]), ['me', t('Me')]]} value={assignee} onValue={setAssignee} />
      </Fld>
      <Fld label="Priority">
        <Sel opts={['Urgent', 'High', 'Normal', 'Low']} value={prio} onValue={setPrio} />
      </Fld>
      <Fld label="Status">
        <Sel opts={['Open', 'Waiting for user', 'Waiting for support']} value={status} onValue={setStatus} />
      </Fld>
      <Fld label="Internal note" opt>
        <Ta rows={2} />
      </Fld>
      <span className="sub">{t('Assignment is manual. No automatic multi-operator routing.')}</span>
    </Dialog>
  );
}

export function SupportQueuePage() {
  const { t, n } = useI18n();
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [assign, setAssign] = useState<string[] | null>(null);
  return (
    <ProvPage<{ tickets: Ticket[]; kpi: { new: number; waiting: number; breached: number; resolved7d: number } }> fixture="support.queue">
      {(d) => (
        <>
          <Kpis
            items={[
              { icon: 'inbox', label: 'New', value: n(d.kpi.new) },
              { icon: 'clock', label: 'Waiting for support', value: n(d.kpi.waiting) },
              { icon: 'alert', label: 'SLA breached', value: n(d.kpi.breached), trend: 'down', delta: String(d.kpi.breached) },
              { icon: 'checkc', label: 'Resolved (7d)', value: n(d.kpi.resolved7d) },
            ]}
          />
          <TicketTable rows={d.tickets} sel={sel} setSel={setSel} onAssign={setAssign} t={t} />
          {assign ? <AssignDrawer ids={assign} onClose={() => setAssign(null)} /> : null}
        </>
      )}
    </ProvPage>
  );
}

function TicketTable({ rows, sel, setSel, onAssign, t }: { rows: Ticket[]; sel: Set<string>; setSel: (s: Set<string>) => void; onAssign: (ids: string[]) => void; t: (s: string) => string }) {
  const f = useFilteredRows(rows, ['status', 'cat', 'prio'], ['id', 'subject']);
  return (
    <DTable
      rows={f.rows}
      total={f.rows.length}
      filtered={f.filtered}
      onClear={f.reset}
      select={{ selected: sel, onChange: setSel }}
      bulk={<PBtn label="Assign selected" variant="primary" onClick={() => onAssign([...sel])} />}
      filters={[
        { t: 'search', k: 'search', ph: 'Ticket ID, subject or user email' },
        { k: 'status', l: 'State', o: ['New', 'Open', 'Waiting for user', 'Waiting for support', 'Resolved', 'Closed', 'Reopened'] },
        { k: 'cat', l: 'Category', o: ['Account', 'Billing', 'Workspaces', 'Notifications', 'Data & privacy', 'Bug'] },
        { k: 'prio', l: 'Priority', o: ['Urgent', 'High', 'Normal', 'Low'] },
      ]}
      cols={[
        { k: 'id', l: 'Ticket', r: (x) => (<><IdCopy id={x.id} href={`/support/${x.id}`} /><span className="sub">{t(x.subject)}</span></>) },
        { k: 'user', l: 'User', r: (x) => <Person name={x.user.name} sub={x.user.email} href={`/users/${x.user.id}`} /> },
        { k: 'ws', l: 'Workspace', r: (x) => x.ws ?? <span className="sub">{t('None')}</span> },
        { k: 'cat', l: 'Category', r: (x) => t(x.cat) },
        { k: 'prio', l: 'Priority', r: (x) => <Tag label={x.prio} tone={x.prio === 'Urgent' ? 'dng' : x.prio === 'High' ? 'warn' : ''} /> },
        { k: 'status', l: 'State', r: (x) => <St s={x.status} /> },
        { k: 'as', l: 'Assignee', r: (x) => x.assignee ?? <Tag label="Unassigned" tone="warn" /> },
        { k: 'sla', l: 'SLA', r: (x) => <SlaTag x={x} /> },
      ]}
      actions={(x) => (
        <>
          <GoBtn label="Open" href={`/support/${x.id}`} />
          <PBtn label="Assign" variant="ghost" onClick={() => onAssign([x.id])} />
        </>
      )}
    />
  );
}

export function TicketPage() {
  const { t } = useI18n();
  const { params } = usePage();
  const act = useProvAction();
  const [mode, setMode] = useState('public');
  const [text, setText] = useState('');
  const [assign, setAssign] = useState(false);
  return (
    <ProvPage<Ticket | null> fixture="support.ticket" params={{ id: params.ticketId }} title={<span dir="ltr">{params.ticketId}</span>}>
      {(x) =>
        !x ? (
          <Empty title="This admin page does not exist" />
        ) : (
          <div className="split">
            <div className="col" style={{ gap: 16 }}>
              <PCard title="Conversation">
                <div className="col" style={{ gap: 10 }}>
                  {x.thread?.map((m, i) => (
                    <div key={i} className={`msg ${m.kind === 'public' ? 'me' : m.kind === 'internal' ? 'int' : ''}`}>
                      <div className="mh">
                        {m.kind === 'internal' ? <Icon name="lock" size="sm" /> : <Avatar name={m.who} />}
                        <b>{m.who}</b>
                        <Tag label={m.kind === 'customer' ? 'Customer' : m.kind === 'public' ? 'Public reply' : 'Internal note'} tone={m.kind === 'public' ? 'info' : m.kind === 'internal' ? 'warn' : ''} />
                        <span className="f1" />
                        <Time iso={m.at} />
                      </div>
                      {t(m.text)}
                      {m.file ? (
                        <div className="row" style={{ gap: 8, marginTop: 8 }}>
                          <Icon name="image" size="sm" className="mut" />
                          <span dir="ltr" className="sub">
                            {m.file}
                          </span>
                          <PBtn label="Download (scanned)" variant="ghost" onClick={() => void act('support.attachment.download', x.id, 'Downloaded · audited')} />
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </PCard>
              <PCard>
                <LTabs value={mode} onValue={setMode} opts={[['public', 'Public reply'], ['internal', 'Internal note']]} />
                {mode === 'internal' ? (
                  <Box tone="warning" icon="lock">
                    {t('Internal notes are visible to operators only and are never included in customer emails or the Planner app.')}
                  </Box>
                ) : null}
                <Ta rows={4} value={text} onValue={setText} ph={mode === 'public' ? 'Write a reply the customer will see' : 'Write a note for operators'} />
                <div className="row wrap" style={{ gap: 8 }}>
                  <PBtn label="Attach evidence" icon="upload" onClick={() => void act('support.attachment.add', x.id, 'File checked and attached')} />
                  <Sw label="Also send by email" on={false} dis />
                  <span className="sub">{t('Email replies: integration not connected')}</span>
                  <span className="f1" />
                  {mode === 'public' ? (
                    <>
                      <PBtn label="Reply & set Waiting for user" disabled={!text.trim()} onClick={async () => { await act('support.status', x.id, 'Reply sent · status Waiting for user', { status: 'Waiting for user' }); setText(''); }} />
                      <PBtn label="Send reply" variant="primary" disabled={!text.trim()} onClick={async () => { await act('support.reply', x.id, 'Public reply sent'); setText(''); }} />
                    </>
                  ) : (
                    <PBtn label="Add internal note" variant="primary" disabled={!text.trim()} onClick={async () => { await act('support.note', x.id, 'Internal note added'); setText(''); }} />
                  )}
                </div>
              </PCard>
            </div>
            <div className="col" style={{ gap: 16 }}>
              <PCard title="SLA">
                <Kv pairs={[['First response', <Tag key="f" label="Met · 38 min" tone="ok" />], ['Resolution due', <SlaTag key="r" x={x} />], ['Queue', t(x.cat)]]} />
                <Bar v={x.sla < 0 ? 100 : 62} tone={x.sla < 0 ? 'dng' : x.sla < 120 ? 'warn' : undefined} />
              </PCard>
              <PCard title="Ticket">
                <Kv pairs={[['State', <St key="s" s={x.status} />], ['Priority', <Tag key="p" label={x.prio} />], ['Assignee', x.assignee ?? <Tag key="a" label="Unassigned" tone="warn" />], ['Category', t(x.cat)]]} />
                <div className="row wrap" style={{ gap: 6 }}>
                  <PBtn label="Reassign" onClick={() => setAssign(true)} />
                  <PBtn label="Resolve" variant="primary" onClick={() => void act('support.status', x.id, 'Resolved · customer notified', { status: 'Resolved' })} />
                  <PBtn label="Close" onClick={() => void act('support.status', x.id, 'Closed', { status: 'Closed' })} />
                  <PBtn label="Reopen" onClick={() => void act('support.status', x.id, 'Reopened', { status: 'Reopened' })} />
                </div>
              </PCard>
              <PCard title="Account (safe metadata)">
                <Kv pairs={[['User', <Person key="u" name={x.user.name} sub={x.user.email} href={`/users/${x.user.id}`} />], ['Status', <St key="s" s={x.user.status} />], ['Workspace', x.wsId ? <Link key="w" href={`/workspaces/${x.wsId}`}>{x.ws}</Link> : t('Not specified')]]} />
                <span className="sub">{t('Support cannot open tasks, chats or files.')}</span>
              </PCard>
              <PCard title="Timeline">
                <Timeline items={(x.timeline ?? []).map((e) => ({ t: e.t, tone: e.tone as 'warn' | 'info' | undefined, m: <Time iso={e.at} /> }))} />
              </PCard>
              {assign ? <AssignDrawer ids={[x.id]} onClose={() => setAssign(false)} /> : null}
            </div>
          </div>
        )
      }
    </ProvPage>
  );
}

export function SupportQueuesPage() {
  const { t, date } = useI18n();
  const [simmed, setSimmed] = useState(false);
  return (
    <ProvPage<{ versions: PolicyVersion[]; sim: { first: string; resolution: string }; rows: Array<{ id: string; q: string; a: string; p: string; f: string; rs: string; e: string }> }> fixture="support.queues">
      {(d) => (
        <PolicyEditor
          name="Support queues"
          op="support.queues"
          base="v5"
          versions={d.versions}
          body={
            <>
              <PCard title="Queues (draft v6)" flush>
                <Table
                  rows={d.rows}
                  cols={[
                    { k: 'q', l: 'Queue', r: (x) => <b>{t(x.q)}</b> },
                    { k: 'a', l: 'Default assignee', r: (x) => t(x.a) },
                    { k: 'p', l: 'Default priority', r: (x) => t(x.p) },
                    { k: 'f', l: 'First response', r: (x) => <input className="in" style={{ maxWidth: 90 }} defaultValue={x.f} dir="ltr" aria-label={t('First response')} /> },
                    { k: 'rs', l: 'Resolution', r: (x) => t(x.rs) },
                    { k: 'e', l: 'Escalation warning', r: (x) => t(x.e) },
                  ]}
                />
              </PCard>
              <PCard title="Simulate deadlines">
                <div className="row wrap" style={{ gap: 10, alignItems: 'flex-end' }}>
                  <Fld label="Queue">
                    <Sel opts={['Billing', 'Account']} />
                  </Fld>
                  <Fld label="Ticket created at">
                    <Inp type="datetime-local" ltr />
                  </Fld>
                  <PBtn label="Simulate" onClick={() => setSimmed(true)} />
                </div>
                {simmed ? (
                  <Kv
                    pairs={[
                      ['First response due', <>{date(d.sim.first)} <span className="sub">{t('weekend skipped (Fri)')}</span></>],
                      ['Resolution due', date(d.sim.resolution)],
                    ]}
                  />
                ) : null}
              </PCard>
            </>
          }
        />
      )}
    </ProvPage>
  );
}

export function SupportReportsPage() {
  const { t, n, pct, fmt } = useI18n();
  const connected = useConnected();
  const tr = useTransport();
  return (
    <ProvPage<{ created: number; median: string; overdue: number; csat: number; byCat: Array<[string, number]>; byState: Array<[string, number]>; labels: string[]; series: number[]; ops: Array<{ id: string; o: string; a: number; r: number; f: number }> }>
      fixture="support.reports"
      actions={<ExportAction name="Support aggregates" perm="admin.support.read" connected={connected} cols="date, category, created, resolved, median_first_response_min (no ticket text)" run={async () => ({ queued: (await tr.provisional.mutate('support.export', 'aggregates')).reference })} />}
    >
      {(d) => (
        <>
          <Kpis
            items={[
              { label: 'Tickets created (30d)', value: n(d.created) },
              { label: 'Median first response', value: <Ltr>{d.median}</Ltr> },
              { label: 'Overdue now', value: n(d.overdue), href: '/support?sla=breach' },
              { label: 'Satisfaction (recorded)', value: <Ltr>{pct(d.csat)}</Ltr>, def: 'Recorded for 38% of resolved tickets' },
            ]}
          />
          <div className="grid g2">
            <PCard title="By category">
              <HBars rows={d.byCat} />
            </PCard>
            <PCard title="By state">
              <HBars rows={d.byState.map(([l, v]) => [l, v, undefined, l === 'Resolved' ? 'ok' : undefined])} />
            </PCard>
          </div>
          <PCard title="First response time" sub={t('Median minutes per day')}>
            <LineChart labels={d.labels.map((x) => formatDayLabel(fmt, new Date(`${x}T12:00:00Z`)))} series={[{ name: 'Median first response', data: d.series }]} label="First response" />
          </PCard>
          <DTable
            title="Assignments"
            nopager
            rows={d.ops}
            cols={[
              { k: 'o', l: 'Operator', r: (x) => <Person name={x.o} /> },
              { k: 'a', l: 'Open assigned', num: true, r: (x) => <Ltr>{n(x.a)}</Ltr> },
              { k: 'r', l: 'Resolved (30d)', num: true, r: (x) => <Ltr>{n(x.r)}</Ltr> },
              { k: 'f', l: 'Median first response', num: true, r: (x) => <Ltr>{`${n(x.f)} min`}</Ltr> },
            ]}
            actions={(x) => <GoBtn label="Tickets" href={`/support?as=${encodeURIComponent(x.o)}`} variant="ghost" />}
          />
        </>
      )}
    </ProvPage>
  );
}

/* ======================= 15 Moderation ======================= */
interface ModCase {
  id: string;
  st: string;
  prio: string;
  type: string;
  rep: UserLite;
  tgt: UserLite;
  at: string;
  rv: string | null;
  detail?: {
    description: string;
    itemRef: string;
    itemScope: string;
    item: { title: string; before: string; url: string; after: string; viewRef: string };
    evidence: string;
    history: Array<{ t: string; tone?: string; actor?: string; ref?: string; note?: string; int?: boolean; at: string }>;
    related: string[];
  };
}

export function ModerationQueuePage() {
  const { t } = useI18n();
  const act = useProvAction();
  return (
    <ProvPage<ModCase[]> fixture="moderation.queue">
      {(rows) => (
        <Filt rows={rows}>
          {(f) => (
            <DTable
              rows={f.rows}
              total={f.rows.length}
              filtered={f.filtered}
              onClear={f.reset}
              filters={[
                { k: 'st', l: 'Status', o: ['New', 'Triaged', 'Investigating', 'Action taken', 'Dismissed', 'Appealed', 'Closed'] },
                { k: 'prio', l: 'Priority', o: [['high', 'High'], ['medium', 'Medium'], ['low', 'Low']] },
                { k: 'type', l: 'Report type', o: [...new Set(rows.map((m) => m.type))] },
              ]}
              cols={[
                { k: 'id', l: 'Case', r: (m) => (<><IdCopy id={m.id} href={`/moderation/${m.id}`} /><span className="sub">{t(m.type)}</span></>) },
                { k: 'st', l: 'Status', r: (m) => <St s={m.st} /> },
                { k: 'prio', l: 'Priority', r: (m) => <St s={m.prio} /> },
                { k: 'rep', l: 'Reporter', r: (m) => m.rep.name },
                { k: 'tgt', l: 'Reported user', r: (m) => <Person name={m.tgt.name} sub={m.tgt.email} href={`/users/${m.tgt.id}`} /> },
                { k: 'at', l: 'Reported', r: (m) => <Time iso={m.at} /> },
                { k: 'rv', l: 'Reviewer', r: (m) => m.rv ?? <Tag label="Unassigned" tone="warn" /> },
              ]}
              actions={(m) => (
                <>
                  {!m.rv ? <PBtn label="Claim" variant="primary" onClick={() => void act('moderation.claim', m.id, 'Case claimed')} /> : null}
                  <GoBtn label="Open" href={`/moderation/${m.id}`} variant="ghost" />
                </>
              )}
            />
          )}
        </Filt>
      )}
    </ProvPage>
  );
}

function Filt({ rows, children }: { rows: ModCase[]; children: (f: { rows: ModCase[]; filtered: boolean; reset: () => void }) => React.ReactNode }) {
  return <>{children(useFilteredRows(rows, ['st', 'prio', 'type']))}</>;
}

/** Case-bound viewer: only the reported item, opened explicitly, each view audited. */
export function ModerationCasePage() {
  const { t } = useI18n();
  const { params } = usePage();
  const act = useProvAction();
  const pflow = useProvFlow();
  const [shown, setShown] = useState(false);
  const [action, setAction] = useState('restrict');
  const [expl, setExpl] = useState('');
  return (
    <ProvPage<ModCase | null>
      fixture="moderation.case"
      params={{ id: params.caseId }}
      title={
        <>
          {t('Case')} <span dir="ltr">{params.caseId}</span>
        </>
      }
    >
      {(m) =>
        !m ? (
          <Empty title="This admin page does not exist" />
        ) : (
          <div className="split">
            <div className="col" style={{ gap: 16 }}>
              <PCard title="Report">
                <Kv
                  pairs={[
                    ['Category', t(m.type)],
                    ['Reporter', <Person key="r" name={m.rep.name} sub={m.rep.email} href={`/users/${m.rep.id}`} />],
                    ['Reported user', <Person key="t" name={m.tgt.name} sub={m.tgt.email} href={`/users/${m.tgt.id}`} />],
                    ['Description', <span key="d" dir="auto">{m.detail ? t(m.detail.description) : '—'}</span>],
                    ['Reported item', m.detail ? <><code className="mono" dir="ltr">{m.detail.itemRef}</code> · {t('in')} <span dir="auto">{m.detail.itemScope}</span></> : '—'],
                  ]}
                />
              </PCard>
              <PCard title="Reported item viewer" sub={t('Exact item only · separate case permission · each view audited')}>
                {shown && m.detail ? (
                  <>
                    <div className="preview" style={{ borderColor: 'var(--warn)' }}>
                      <div className="row" style={{ gap: 8, marginBottom: 8 }}>
                        <Tag label={<>{t('Audited view')} <Ltr>{m.detail.item.viewRef}</Ltr></>} tone="warn" />
                        <Tag label="Read-only" />
                      </div>
                      <b dir="auto">{m.detail.item.title}</b>
                      <p className="t2" style={{ fontSize: 13, margin: '6px 0' }} dir="auto">
                        {m.detail.item.before} <span dir="ltr" className="mono">{m.detail.item.url}</span> {m.detail.item.after}
                      </p>
                      <span className="sub">{t('Links are disabled in the viewer.')}</span>
                    </div>
                    <span className="sub">{t('Other tasks, chats and files of this user are not accessible from this case.')}</span>
                  </>
                ) : (
                  <div className="lockbox" style={{ padding: 24 }}>
                    <Icon name="eye" size="lg" className="mut" />
                    <span className="sub">{t('Opening the item creates an audit event linked to this case.')}</span>
                    <PBtn
                      label="View reported item (audited)"
                      variant="primary"
                      icon="eye"
                      size="md"
                      onClick={async () => {
                        await act('moderation.item.view', m.id, 'Server confirmed');
                        setShown(true);
                      }}
                    />
                  </div>
                )}
              </PCard>
              <PCard title="Reporter evidence">
                <div className="row" style={{ gap: 8 }}>
                  <Icon name="image" size="sm" className="mut" />
                  <span dir="ltr" className="f1" style={{ textAlign: 'start' }}>
                    {m.detail?.evidence ?? '—'}
                  </span>
                  <PBtn label="Download (audited)" variant="ghost" onClick={() => void act('moderation.evidence.download', m.id, 'Evidence download audited')} />
                </div>
                <span className="sub">{t('Evidence is never rendered inline.')}</span>
              </PCard>
              <PCard title="Decision">
                <Fld label="Action" group>
                  <RadioCards
                    name="mact"
                    value={action}
                    onValue={setAction}
                    opts={[
                      ['dismiss', 'Dismiss', 'No violation found'],
                      ['warn', 'Warn user', 'Sends a public explanation'],
                      ['restrict', 'Restrict item', 'Hide the reported task'],
                      ['suspend', 'Suspend account', 'Uses the Users suspension grant (P1)'],
                    ]}
                  />
                </Fld>
                <Fld label="Public explanation (sent to reported user and reporter)" req>
                  <Ta value={expl} onValue={setExpl} />
                </Fld>
                <Fld label="Internal note" opt>
                  <Ta rows={2} />
                </Fld>
                <PBtn
                  label="Record decision"
                  variant="primary"
                  size="md"
                  disabled={!expl.trim()}
                  onClick={() => pflow({ title: 'Record moderation decision', op: 'moderation.decide', targetId: m.id, target: m.id, impact: ['Reported task is hidden for everyone except its owner', 'Reporter and reported user receive the public explanation', 'Reported user can appeal within 14 days'], confirm: 'Record decision', noReason: true, internal: false, input: { action, explanation: expl } })}
                />
              </PCard>
            </div>
            <div className="col" style={{ gap: 16 }}>
              <PCard title="Case">
                <Kv pairs={[['Status', <St key="s" s={m.st} />], ['Priority', <St key="p" s={m.prio} />], ['Reviewer', m.rv ?? <Tag key="r" label="Unassigned" tone="warn" />], ['Reported', <Time key="t" iso={m.at} />], ['Appeal deadline', t('14 days after decision')]]} />
              </PCard>
              <PCard title="History">
                <Timeline items={[{ t: 'Reported', m: <Time iso={m.at} /> }, ...(m.detail?.history ?? []).map((h) => ({ t: h.t, tone: h.tone as 'warn' | 'info' | undefined, int: h.int, note: h.note ? t(h.note) : undefined, m: <>{h.actor ? `${h.actor} · ` : ''}<Time iso={h.at} />{h.ref ? <> · <Ltr>{h.ref}</Ltr></> : null}</> }))]} />
              </PCard>
              <PCard title="Related">
                <div className="col" style={{ gap: 6 }}>
                  <Link href={`/users/${m.tgt.id}`}>{t('Reported user profile (metadata)')}</Link>
                  {(m.detail?.related ?? []).map((id) => (
                    <Link key={id} href={`/moderation/${id}`}>
                      <Ltr>{id}</Ltr>
                    </Link>
                  ))}
                </div>
                <span className="sub">{t('Support operators do not inherit case access.')}</span>
              </PCard>
            </div>
          </div>
        )
      }
    </ProvPage>
  );
}

interface Appeal extends ModCase {
  orig: string;
  dl: string;
  sec: string | null;
  ex: string;
}

export function AppealsPage() {
  const { t } = useI18n();
  const pflow = useProvFlow();
  const act = useProvAction();
  const [assign, setAssign] = useState<Appeal | null>(null);
  const [rev, setRev] = useState('');
  const ALL = useProvisional<string[]>('support.operators').data ?? [];
  return (
    <ProvPage<Appeal[]> fixture="moderation.appeals">
      {(rows) => (
        <>
          <DTable
            nopager
            rows={rows}
            cols={[
              { k: 'id', l: 'Case', r: (m) => <IdCopy id={m.id} href={`/moderation/${m.id}`} /> },
              { k: 'orig', l: 'Original reviewer', r: (m) => m.orig },
              { k: 'dl', l: 'Appeal deadline', r: (m) => <Time iso={m.dl} mode="d" /> },
              { k: 'sec', l: 'Appeal reviewer', r: (m) => m.sec ?? <Tag label="Unassigned" tone="warn" /> },
              { k: 'ex', l: 'User explanation', r: (m) => <span className="sub" dir="auto">{t(m.ex)}</span> },
            ]}
            actions={(m) => (
              <>
                <PBtn label="Assign reviewer" onClick={() => { setAssign(m); setRev(''); }} />
                <PBtn label="Uphold" disabled={!m.sec} onClick={() => pflow({ title: 'Uphold decision', op: 'moderation.appeal.uphold', targetId: m.id, target: m.id, impact: ['Original action stays in place', 'User sees the decision and explanation'], confirm: 'Uphold' })} />
                <PBtn label="Overturn" variant="primary" disabled={!m.sec} onClick={() => pflow({ title: 'Overturn decision', op: 'moderation.appeal.overturn', targetId: m.id, target: m.id, impact: ['Original action is reversed (item restored, restriction lifted)', 'User sees the decision and explanation'], confirm: 'Overturn' })} />
              </>
            )}
          />
          <Dialog
            open={!!assign}
            onClose={() => setAssign(null)}
            title={t('Assign appeal reviewer')}
            footer={
              <>
                <Button onClick={() => setAssign(null)}>{t('Cancel')}</Button>
                <PBtn label="Assign" variant="primary" size="md" disabled={!rev || rev === assign?.orig} onClick={async () => { if (assign) await act('moderation.appeal.assign', assign.id, 'Server confirmed', { reviewer: rev }); setAssign(null); }} />
              </>
            }
          >
            <Fld label="Reviewer">
              <Sel raw opts={[['', '—'] as [string, string], ...ALL.map((o) => [o, o === assign?.orig ? `${o} — ${t('not eligible (original reviewer)')}` : o] as [string, string])]} value={rev} onValue={setRev} />
            </Fld>
            <Box tone="info">{t('The original decision-maker cannot review the appeal.')}</Box>
          </Dialog>
        </>
      )}
    </ProvPage>
  );
}

export function ModerationPoliciesPage() {
  const { t, n } = useI18n();
  return (
    <ProvPage<{ versions: PolicyVersion[]; rows: Array<{ id: string; c: string; a: string; d: string; r: string }> }> fixture="moderation.policies">
      {(d) => (
        <PolicyEditor
          name="Moderation policy"
          op="moderation.policies"
          base="v2"
          versions={d.versions}
          body={
            <>
              <PCard title="Categories & actions (draft v3)" flush>
                <Table
                  rows={d.rows}
                  cols={[
                    { k: 'c', l: 'Category', r: (x) => <b>{t(x.c)}</b> },
                    { k: 'a', l: 'Allowed actions', r: (x) => t(x.a) },
                    { k: 'd', l: 'Appeal deadline', r: (x) => t(x.d) },
                    { k: 'r', l: 'Case retention', r: (x) => t(x.r) },
                  ]}
                />
              </PCard>
              <PCard title="Anti-abuse limits">
                <Kv pairs={[['Reports per user per day', <input key="r" className="in" style={{ maxWidth: 90 }} defaultValue="20" dir="ltr" aria-label={t('Reports per user per day')} />], ['Duplicate report window', t('24 hours')]]} />
                <Box tone="info">{t('Reaching a report threshold only raises priority. It never punishes a user automatically.')}</Box>
              </PCard>
            </>
          }
          impact={<Kv pairs={[['Open cases with changed deadlines', <Ltr key="o">{n(4)}</Ltr>]]} />}
        />
      )}
    </ProvPage>
  );
}

