'use client';
/** 09–12 Operations (P3): System Health, Jobs, Storage, Backup & Restore — no approved contract (G-13). */
import Link from 'next/link';
import { useState } from 'react';
import { Button, Icon } from '@/components/og';
import { BarChart, HBars, LineChart } from '@/components/admin/charts';
import { DetailHeader } from '@/components/admin/detail';
import { Chips, Fld, Inp, RadioCards, Sel, Sw, Ta } from '@/components/admin/forms';
import { Dialog } from '@/components/admin/overlay';
import { GoBtn, usePage } from '@/components/admin/page';
import { Bar, Box, Checklist, Code, Empty, IdCopy, Kpis, Kv, Ltr, PCard, Rel, St, Steps, Tag, Time, Timeline, type TagTone, TONE } from '@/components/admin/primitives';
import { DTable, Table } from '@/components/admin/table';
import type { AdminWorkspace } from '@/api/types';
import { useI18n } from '@/core/prefs';
import { formatMonthLabel } from '@/lib/format';
import { WsCell, WsTypeTag } from './identity-shared';
import { PBtn, PolicyEditor, ProvPage, useFilteredRows, useProvAction, useProvFlow, type PolicyVersion } from './prov';

/* ======================= 09 System Health ======================= */
interface Service {
  id: string;
  name: string;
  st: string;
  lat: string;
  av: string;
  checked: string;
}
interface Incident {
  id: string;
  sev: string;
  st: string;
  t: string;
  comp: string[];
  own: string;
  s: string;
  e: string | null;
  vis: boolean;
  campaign?: string;
}

export function HealthPage() {
  const { t, n } = useI18n();
  const act = useProvAction();
  const pflow = useProvFlow();
  return (
    <ProvPage<{ incident: Incident | null; services: Service[]; hours: string[]; error: Array<number | null>; apiP95: number[]; emailP95: number[]; throughput: number[] }>
      fixture="health.overview"
      actions={<PBtn label="Run health check" variant="primary" icon="play" size="md" onClick={() => void act('health.check', 'all', 'Health check started · results in about 20 seconds')} />}
    >
      {(d) => (
        <>
          {d.incident ? (
            <Box tone="warning" action={<GoBtn label="Open incident" href={`/operations/health/incidents/${d.incident.id}`} />}>
              <b>
                {t('Active incident')} <Ltr>{d.incident.id}</Ltr>
              </b>{' '}
              · {t(d.incident.t)}
            </Box>
          ) : null}
          <div className="grid g4">
            {d.services.map((s) => (
              <div key={s.id} className="card col" style={{ padding: 16, gap: 8 }}>
                <div className="row" style={{ gap: 8 }}>
                  <b className="f1">{t(s.name)}</b>
                  {s.st === 'not configured' ? <Tag label="Not configured" /> : <St s={s.st} />}
                </div>
                <div className="row sb">
                  <span className="sub">{t('Latency')}</span>
                  <span className="num">
                    <Ltr>{s.lat}</Ltr>
                  </span>
                </div>
                <div className="row sb">
                  <span className="sub">{t('Availability (30d)')}</span>
                  <span className="num">
                    <Ltr>{s.av}</Ltr>
                  </span>
                </div>
                {s.st === 'not configured' ? (
                  <span className="sub">{t('No provider connected. Push is not reported as ready.')}</span>
                ) : (
                  <span className="sub">
                    {t('Checked')} <Rel iso={s.checked} />
                  </span>
                )}
                {s.name === 'Job queue' ? (
                  <PBtn label="Restart stalled workers (allowlisted)" onClick={() => pflow({ title: 'Run allowlisted repair', op: 'health.repair', target: 'job-queue · restart stalled workers', impact: ['Workers with no heartbeat for 5 minutes are restarted', 'Running jobs are not killed'], publicReason: false, confirm: 'Run repair' })} />
                ) : null}
              </div>
            ))}
          </div>
          <div className="grid g3">
            <PCard title="Error rate" sub={t('5xx % per hour · 48h')}>
              <LineChart labels={d.hours} series={[{ name: 'Error rate', data: d.error }]} fmt={(v) => `${n(v, 1)}%`} label="Error rate" />
            </PCard>
            <PCard title="Latency p95" sub={t('ms · 48h')}>
              <LineChart labels={d.hours} series={[{ name: 'API p95', data: d.apiP95 }, { name: 'Email p95', data: d.emailP95, c: 'c2' }]} label="Latency" />
            </PCard>
            <PCard title="Throughput" sub={t('requests / min · 48h')}>
              <BarChart labels={d.hours} series={[{ name: 'Requests', data: d.throughput }]} label="Throughput" />
            </PCard>
          </div>
        </>
      )}
    </ProvPage>
  );
}

const minutes = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000);

export function IncidentsPage() {
  const { t, n } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <ProvPage<Incident[]> fixture="health.incidents" actions={<PBtn label="Declare incident" variant="primary" icon="plus" size="md" onClick={() => setOpen(true)} />}>
      {(rows) => (
        <>
          <Filtered rows={rows} keys={['sev', 'st']}>
            {(f) => (
              <DTable
                nopager
                rows={f.rows}
                filtered={f.filtered}
                onClear={f.reset}
                filters={[
                  { k: 'sev', l: 'Severity', o: [['critical', 'Critical'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']] },
                  { k: 'st', l: 'Status', o: [['investigating', 'Investigating'], ['monitoring', 'Monitoring'], ['resolved', 'Resolved']] },
                ]}
                cols={[
                  { k: 'id', l: 'Incident', r: (x) => (<><IdCopy id={x.id} href={`/operations/health/incidents/${x.id}`} /><span className="sub">{t(x.t)}</span></>) },
                  { k: 'sev', l: 'Severity', r: (x) => <St s={x.sev} /> },
                  { k: 'st', l: 'Status', r: (x) => <St s={x.st} /> },
                  { k: 'comp', l: 'Components', r: (x) => (<span className="row wrap" style={{ gap: 4 }}>{x.comp.map((c) => <Tag key={c} label={c} />)}</span>) },
                  { k: 'own', l: 'Owner', r: (x) => x.own },
                  { k: 's', l: 'Started', r: (x) => <Time iso={x.s} /> },
                  { k: 'rt', l: 'Recovery time', r: (x) => (x.e ? <Ltr>{`${n(minutes(x.s, x.e))} min`}</Ltr> : <Tag label="Ongoing" tone="warn" />) },
                  { k: 'vis', l: 'User-visible', r: (x) => (x.vis ? <Tag label="Yes" tone="info" /> : <Tag label="No" />) },
                ]}
                actions={(x) => <GoBtn label="Open" href={`/operations/health/incidents/${x.id}`} />}
              />
            )}
          </Filtered>
          {open ? <DeclareIncident onClose={() => setOpen(false)} /> : null}
        </>
      )}
    </ProvPage>
  );
}

function Filtered<R extends object>({ rows, keys, search, children }: { rows: R[]; keys: string[]; search?: string[]; children: (f: { rows: R[]; filtered: boolean; reset: () => void }) => React.ReactNode }) {
  const f = useFilteredRows(rows, keys, search);
  return <>{children(f)}</>;
}

const SVC = ['API', 'Database (primary)', 'Job queue', 'Object storage', 'Email provider', 'Push provider', 'Cache', 'Backup target'];
function DeclareIncident({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const act = useProvAction();
  const [title, setTitle] = useState('');
  const [sev, setSev] = useState('high');
  const [comp, setComp] = useState<string[]>(['Email provider']);
  const [vis, setVis] = useState(true);
  const [upd, setUpd] = useState('');
  return (
    <Dialog
      open
      onClose={onClose}
      title={t('Declare incident')}
      footer={
        <>
          <Button onClick={onClose}>{t('Cancel')}</Button>
          <PBtn
            label="Declare incident"
            variant="primary"
            size="md"
            disabled={!title.trim() || !upd.trim()}
            onClick={async () => {
              await act('health.incident.declare', title, 'Server confirmed', { title, severity: sev, components: comp, visible: vis, update: upd });
              onClose();
            }}
          />
        </>
      }
    >
      <Fld label="Title" req>
        <Inp ph="Short description users will understand" value={title} onValue={setTitle} />
      </Fld>
      <Fld label="Severity">
        <Sel opts={[['critical', 'Critical'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']]} value={sev} onValue={setSev} />
      </Fld>
      <Fld label="Affected components" group>
        <Chips opts={SVC} values={comp} onToggle={(v) => setComp((c) => (c.includes(v) ? c.filter((x) => x !== v) : [...c, v]))} />
      </Fld>
      <Sw label="Visible to users on the status banner" on={vis} onToggle={setVis} />
      <Fld label="First update" req>
        <Ta value={upd} onValue={setUpd} />
      </Fld>
    </Dialog>
  );
}

export function IncidentPage() {
  const { t, n } = useI18n();
  const { params } = usePage();
  const act = useProvAction();
  const [upd, setUpd] = useState(false);
  const [resolve, setResolve] = useState(false);
  return (
    <ProvPage<Incident | null> fixture="health.incident" params={{ id: params.id }} title={<span dir="ltr">{params.id}</span>}>
      {(x) =>
        !x ? (
          <Empty title="This admin page does not exist" />
        ) : (
          <>
            <DetailHeader
              title={t(x.t)}
              id={x.id}
              state={
                <>
                  <St s={x.sev} />
                  <St s={x.st} />
                </>
              }
              actions={
                <>
                  <PBtn label="Acknowledge" size="md" onClick={() => void act('health.incident.ack', x.id, 'Acknowledged')} />
                  <PBtn label="Add update" icon="plus" size="md" onClick={() => setUpd(true)} />
                  <PBtn label="Resolve" variant="primary" size="md" onClick={() => setResolve(true)} />
                </>
              }
            />
            <div className="split">
              <div className="col" style={{ gap: 16 }}>
                <PCard title="Timeline">
                  <Timeline
                    items={[
                      { t: 'Detected by alert “Email p95 > 2 s”', tone: 'dng', m: <Time iso={x.s} /> },
                      { t: 'Acknowledged', m: x.own },
                      { t: 'Update (public)', tone: 'info', note: t('Some emails are delayed by up to 20 minutes. No emails are lost.') },
                      { t: 'Action: switched to secondary SMTP pool', tone: 'p' },
                      { t: 'Monitoring', tone: 'warn', note: t('Queue backlog dropping: 18k → 2k.'), int: true },
                    ]}
                  />
                </PCard>
                <PCard title="Health evidence">
                  <Kv
                    pairs={[
                      ['Email p95 (last 15 min)', <><Ltr>1.1 s</Ltr> <Tag label="Within threshold" tone="ok" /></>],
                      ['Queue backlog', <><Ltr>{n(2140)}</Ltr> <Tag label="Above threshold" tone="warn" /></>],
                    ]}
                  />
                  <Box tone="info">{t('Resolve is enabled only when all linked health checks pass. Recovery is never claimed without evidence.')}</Box>
                </PCard>
              </div>
              <div className="col" style={{ gap: 16 }}>
                <PCard title="Impact & cause">
                  <Kv
                    pairs={[
                      ['Affected components', <span key="c" className="row wrap" style={{ gap: 4 }}>{x.comp.map((c) => <Tag key={c} label={c} />)}</span>],
                      ['User impact', t('Delayed reminders and invitation emails')],
                      ['Cause (preliminary)', t('Provider throttling after volume spike')],
                      ['User-visible', x.vis ? <Tag key="v" label="Yes · status banner" tone="info" /> : '—'],
                    ]}
                  />
                </PCard>
                <PCard title="Communications & links">
                  <div className="col" style={{ gap: 8 }}>
                    {x.campaign ? (
                      <Link href={`/communications/campaigns/${x.campaign}`}>
                        {t('Status notice campaign')} <Ltr>{x.campaign}</Ltr>
                      </Link>
                    ) : null}
                    <Link href="/settings/maintenance">{t('Maintenance control center')}</Link>
                    <Link href={`/audit?targetId=${x.id}`}>{t('Audit events')}</Link>
                  </div>
                </PCard>
              </div>
            </div>
            {upd ? <IncidentUpdate id={x.id} onClose={() => setUpd(false)} /> : null}
            <Dialog open={resolve} kind="modal" title={t('Resolve incident')} onClose={() => setResolve(false)} footer={<><Button onClick={() => setResolve(false)}>{t('Close')}</Button><Button variant="primary" disabled>{t('Resolve')}</Button></>}>
              <Box tone="warning">{t('1 of 2 health checks is still failing (queue backlog). Resolve stays disabled until all checks pass.')}</Box>
            </Dialog>
          </>
        )
      }
    </ProvPage>
  );
}

function IncidentUpdate({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useI18n();
  const act = useProvAction();
  const [vis, setVis] = useState('public');
  const [txt, setTxt] = useState('');
  return (
    <Dialog
      open
      onClose={onClose}
      title={t('Add incident update')}
      footer={
        <>
          <Button onClick={onClose}>{t('Cancel')}</Button>
          <PBtn label="Post update" variant="primary" size="md" disabled={!txt.trim()} onClick={async () => { await act('health.incident.update', id, 'Server confirmed', { visibility: vis }); onClose(); }} />
        </>
      }
    >
      <Fld label="Visibility" group>
        <RadioCards name="iv" value={vis} onValue={setVis} opts={[['public', 'Public update', 'Shown on the user status banner'], ['internal', 'Internal note', 'Operators only']]} />
      </Fld>
      <Fld label="Update" req>
        <Ta value={txt} onValue={setTxt} />
      </Fld>
      <Fld label="Status">
        <Sel opts={[['investigating', 'Investigating'], ['monitoring', 'Monitoring'], ['resolved', 'Resolved']]} defaultValue="monitoring" />
      </Fld>
    </Dialog>
  );
}

interface OpPolicy {
  id: string;
  n: string;
  th: string;
  sev: string;
  rep: string;
  ch: string;
  sil: string | null;
  st: string;
}

export function HealthAlertsPage() {
  const { t, n } = useI18n();
  const act = useProvAction();
  const [silence, setSilence] = useState<OpPolicy | null>(null);
  return (
    <ProvPage<{ policies: OpPolicy[]; fired: number; deduped: number; silenced: number }> fixture="health.alerts" actions={<PBtn label="New policy" variant="primary" icon="plus" size="md" onClick={() => void act('health.alerts.create', 'new', 'Saved as draft')} />}>
      {(d) => (
        <>
          <DTable
            nopager
            rows={d.policies}
            cols={[
              { k: 'n', l: 'Policy', r: (x) => <b>{t(x.n)}</b> },
              { k: 'th', l: 'Threshold', r: (x) => <Ltr>{x.th}</Ltr> },
              { k: 'sev', l: 'Severity', r: (x) => <St s={x.sev} /> },
              { k: 'rep', l: 'Repeat', r: (x) => t(x.rep) },
              { k: 'ch', l: 'Channel', r: (x) => t(x.ch) },
              { k: 'st', l: 'Status', r: (x) => (<><St s={x.st} />{x.sil ? <span className="sub">{t('until')} <Time iso={x.sil} mode="t" /></span> : null}</>) },
            ]}
            actions={(x) => (
              <>
                <PBtn label="Test" onClick={() => void act('health.alerts.test', x.id, 'Test alert sent to your in-app inbox')} />
                {x.st === 'draft' ? (
                  <PBtn label="Activate" variant="primary" onClick={() => void act('health.alerts.activate', x.id, 'Activated')} />
                ) : (
                  <PBtn label="Silence" disabled={x.sev === 'critical'} title={x.sev === 'critical' ? t('Critical alerts cannot be silenced') : undefined} onClick={() => setSilence(x)} />
                )}
              </>
            )}
          />
          <PCard title="Alert history (24h)">
            <Kv
              pairs={[
                ['Fired', <Ltr key="f">{n(d.fired)}</Ltr>],
                ['Deduplicated', <><Ltr>{n(d.deduped)}</Ltr> <span className="sub">{t('storm protection groups repeats within 10 minutes')}</span></>],
                ['Silenced (recorded)', <Ltr key="s">{n(d.silenced)}</Ltr>],
              ]}
            />
          </PCard>
          <Dialog
            open={!!silence}
            onClose={() => setSilence(null)}
            title={t('Silence alert policy')}
            footer={
              <>
                <Button onClick={() => setSilence(null)}>{t('Cancel')}</Button>
                <PBtn label="Silence" variant="primary" size="md" onClick={async () => { if (silence) await act('health.alerts.silence', silence.id, 'Server confirmed'); setSilence(null); }} />
              </>
            }
          >
            <Fld label="Duration">
              <Sel opts={['30 minutes', '1 hour', '4 hours']} />
            </Fld>
            <Fld label="Reason" req>
              <Ta />
            </Fld>
            <Box tone="info">{t('Silenced alerts are still recorded. Security-critical warnings are never silenced.')}</Box>
          </Dialog>
        </>
      )}
    </ProvPage>
  );
}

/* ======================= 10 Jobs ======================= */
interface Job {
  id: string;
  type: string;
  q: string;
  st: string;
  att: number;
  next: string | null;
  age: number;
  created: string;
  err: string | null;
  allow: boolean;
  risk: string;
  req: string;
  durations: number[];
}
const RISK_LABEL: Record<string, [string, TagTone]> = { money: ['Money-changing', 'dng'], deletion: ['Deletion', 'dng'], privacy: ['Privacy', 'warn'], low: ['Low risk', ''], ops: ['Low risk', ''] };

function useJobActions() {
  const pflow = useProvFlow();
  const { t } = useI18n();
  return {
    retry: (j: Job) =>
      pflow({
        title: 'Retry job',
        op: 'jobs.retry',
        targetId: j.id,
        target: <code className="mono" dir="ltr">{`${j.id} · ${j.type}`}</code>,
        current: [
          ['Risk class', <Tag key="r" label={RISK_LABEL[j.risk][0]} tone={RISK_LABEL[j.risk][1]} />],
          ['Idempotency', <Tag key="i" label="Guaranteed by job key" tone="ok" />],
        ],
        impact: [j.risk === 'money' ? 'Sends at most one reminder per invoice — the job key prevents a duplicate' : 'Runs the same step again with the same inputs', 'Arguments cannot be changed'],
        publicReason: false,
        confirm: 'Retry once',
      }),
    cancel: (j: Job) => pflow({ title: 'Cancel job', op: 'jobs.cancel', targetId: j.id, target: <code className="mono" dir="ltr">{j.id}</code>, impact: ['Queued jobs are removed from the queue', 'Running jobs: cancel is best-effort; completed steps are not undone'], publicReason: false, confirm: 'Request cancel', danger: true }),
    t,
  };
}

export function JobsPage() {
  const { n } = useI18n();
  const acts = useJobActions();
  return (
    <ProvPage<{ jobs: Job[]; running: number; queued: number; failed24h: number; oldest: string }> fixture="jobs.list">
      {(d) => (
        <>
          <Kpis
            items={[
              { label: 'Running', value: n(d.running), icon: 'play' },
              { label: 'Queued', value: n(d.queued), icon: 'clock' },
              { label: 'Failed (24h)', value: n(d.failed24h), icon: 'alert', trend: 'down', delta: '+4' },
              { label: 'Oldest queued', value: <Ltr>{d.oldest}</Ltr>, icon: 'pause', trend: 'warn', delta: 'mail' },
            ]}
          />
          <Filtered rows={d.jobs} keys={['st', 'type', 'q']}>
            {(f) => (
              <DTable
                rows={f.rows}
                total={f.rows.length}
                filtered={f.filtered}
                onClear={f.reset}
                filters={[
                  { k: 'st', l: 'State', o: ['queued', 'running', 'retrying', 'failed', 'succeeded', 'scheduled', 'canceled'].map((x) => [x, x.charAt(0).toUpperCase() + x.slice(1)] as [string, string]) },
                  { k: 'type', l: 'Type', o: [...new Set(d.jobs.map((j) => j.type))] },
                  { k: 'q', l: 'Queue', o: ['billing', 'privacy', 'mail', 'storage', 'ops', 'analytics'] },
                ]}
                cols={[
                  { k: 'id', l: 'Job', r: (j) => (<><IdCopy id={j.id} href={`/operations/jobs/${j.id}`} /><span className="sub" dir="ltr" style={{ textAlign: 'start' }}>{j.type}</span></>) },
                  { k: 'q', l: 'Queue', r: (j) => <code className="mono" dir="ltr">{j.q}</code> },
                  { k: 'st', l: 'State', r: (j) => <St s={j.st} /> },
                  { k: 'att', l: 'Attempts', num: true, r: (j) => <Ltr>{`${n(j.att)}/${n(3)}`}</Ltr> },
                  { k: 'next', l: 'Next run', r: (j) => (j.next ? <Time iso={j.next} mode="t" /> : '—') },
                  { k: 'age', l: 'Age', num: true, r: (j) => <Ltr>{`${n(j.age)} min`}</Ltr> },
                  { k: 'err', l: 'Last error (sanitized)', r: (j) => (j.err ? <span className="sub dng-c" dir="ltr" style={{ textAlign: 'start' }}>{j.err}</span> : '—') },
                ]}
                actions={(j) => (
                  <>
                    {j.allow ? (
                      <>
                        {j.st === 'failed' ? <PBtn label="Retry" onClick={() => acts.retry(j)} /> : null}
                        {['queued', 'scheduled', 'retrying', 'running'].includes(j.st) ? <PBtn label="Cancel" variant="danger" onClick={() => acts.cancel(j)} /> : null}
                      </>
                    ) : (
                      <Tag label="Not allowlisted" />
                    )}
                    <GoBtn label="Open" href={`/operations/jobs/${j.id}`} variant="ghost" />
                  </>
                )}
              />
            )}
          </Filtered>
        </>
      )}
    </ProvPage>
  );
}

export function JobPage() {
  const { t, n } = useI18n();
  const { params } = usePage();
  const acts = useJobActions();
  return (
    <ProvPage<Job | null> fixture="jobs.job" params={{ id: params.jobId }} title={<span dir="ltr">{params.jobId}</span>}>
      {(j) =>
        !j ? (
          <Empty title="This admin page does not exist" />
        ) : (
          <>
            <DetailHeader
              title={<code className="mono" dir="ltr" style={{ fontSize: 16 }}>{j.type}</code>}
              id={j.id}
              state={
                <>
                  <St s={j.st} />
                  <Tag label={j.allow ? 'Allowlisted' : 'Not allowlisted'} tone={j.allow ? 'ok' : ''} />
                </>
              }
              actions={
                j.allow ? (
                  <>
                    <PBtn label="Retry" size="md" disabled={j.st !== 'failed'} onClick={() => acts.retry(j)} />
                    <PBtn label="Cancel" variant="danger" size="md" disabled={['succeeded', 'failed', 'canceled'].includes(j.st)} onClick={() => acts.cancel(j)} />
                  </>
                ) : null
              }
            />
            <div className="split">
              <div className="col" style={{ gap: 16 }}>
                <PCard title="Attempts" flush>
                  <Table
                    rows={Array.from({ length: j.att }, (_, k) => ({ id: String(k), n: k + 1, d: j.durations[k] ?? 0, o: k < j.att - 1 ? 'failed' : j.st }))}
                    cols={[
                      { k: 'n', l: 'Attempt', r: (a) => <Ltr>{`#${n(a.n)}`}</Ltr> },
                      { k: 'd', l: 'Duration', num: true, r: (a) => <Ltr>{`${n(a.d)} ms`}</Ltr> },
                      { k: 'o', l: 'Outcome', r: (a) => <St s={a.o} /> },
                    ]}
                  />
                </PCard>
                {j.err ? (
                  <PCard title="Last failure (sanitized)">
                    <Code>{`${j.err}\nat step: send_batch (3 of 4)\nrequest: ${j.req}`}</Code>
                    <span className="sub">{t('Stack traces, credentials and payload values are removed by the server.')}</span>
                  </PCard>
                ) : null}
                <PCard title="State timeline">
                  <Timeline
                    items={[
                      { t: 'Queued', m: <Time iso={j.created} /> },
                      { t: 'Started', tone: 'info' },
                      ...(j.att > 1 ? [{ t: 'Retry scheduled (backoff 2 min)', tone: 'warn' as const }] : []),
                      { t: j.st.charAt(0).toUpperCase() + j.st.slice(1), tone: TONE[j.st] ?? '' },
                    ]}
                  />
                </PCard>
              </div>
              <div className="col" style={{ gap: 16 }}>
                <PCard title="Retry policy">
                  <Kv pairs={[['Max attempts', <Ltr key="m">{n(3)}</Ltr>], ['Backoff', t('Exponential, 2 min → 8 min')], ['Timeout', <Ltr key="t">30 s</Ltr>], ['Idempotency', t('Job key per target; safe to retry')]]} />
                </PCard>
                <PCard title="Risk classification">
                  <Tag label={RISK_LABEL[j.risk][0]} tone={RISK_LABEL[j.risk][1]} />
                  <Checklist items={[[true, 'Allowed: retry failed, cancel queued'], ['x', 'Not allowed: edit arguments, run arbitrary code'], ['w', 'Never retried automatically after manual cancel']]} />
                </PCard>
              </div>
            </div>
          </>
        )
      }
    </ProvPage>
  );
}

interface Schedule {
  id: string;
  k: string;
  c: string;
  tz: string;
  nx: string;
  on: boolean;
  con: string;
  v: string;
  al: boolean;
  next5: string[];
}

export function JobSchedulesPage() {
  const { t } = useI18n();
  const [edit, setEdit] = useState<Schedule | null>(null);
  return (
    <ProvPage<Schedule[]> fixture="jobs.schedules">
      {(rows) => (
        <>
          <DTable
            nopager
            rows={rows}
            cols={[
              { k: 'k', l: 'Job kind', r: (x) => <code className="mono" dir="ltr">{x.k}</code> },
              { k: 'c', l: 'Schedule', r: (x) => t(x.c) },
              { k: 'tz', l: 'Timezone', r: (x) => <Ltr>{x.tz}</Ltr> },
              { k: 'nx', l: 'Next run', r: (x) => <Time iso={x.nx} /> },
              { k: 'on', l: 'Enabled', r: (x) => (x.on ? <Tag label="Enabled" tone="ok" dot /> : <Tag label="Disabled" dot />) },
              { k: 'con', l: 'Constraints', r: (x) => t(x.con) },
              { k: 'v', l: 'Version', r: (x) => <Ltr>{x.v}</Ltr> },
            ]}
            actions={(x) => (x.al ? <PBtn label="Edit" onClick={() => setEdit(x)} /> : <Tag label="Locked · not allowlisted" />)}
          />
          {edit ? <ScheduleDrawer s={edit} onClose={() => setEdit(null)} /> : null}
        </>
      )}
    </ProvPage>
  );
}

function ScheduleDrawer({ s, onClose }: { s: Schedule; onClose: () => void }) {
  const { t } = useI18n();
  const act = useProvAction();
  const [daysOn, setDays] = useState(['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su']);
  const next = `v${Number(s.v.replace(/\D/g, '')) + 1}`;
  return (
    <Dialog
      open
      onClose={onClose}
      title={t('Edit schedule')}
      footer={
        <>
          <Button onClick={onClose}>{t('Cancel')}</Button>
          <PBtn label={`${t('Publish')} ${next}`} variant="primary" size="md" onClick={async () => { await act('jobs.schedules.publish', s.k, 'Server confirmed'); onClose(); }} />
        </>
      }
    >
      <Kv pairs={[['Job kind', <code key="k" className="mono" dir="ltr">{s.k}</code>]]} />
      <Fld label="Time of day">
        <Inp type="time" defaultValue="02:30" ltr />
      </Fld>
      <Fld label="Days" group>
        <Chips opts={[['mo', 'Mon'], ['tu', 'Tue'], ['we', 'Wed'], ['th', 'Thu'], ['fr', 'Fri'], ['sa', 'Sat'], ['su', 'Sun']]} values={daysOn} onToggle={(v) => setDays((d) => (d.includes(v) ? d.filter((x) => x !== v) : [...d, v]))} />
      </Fld>
      <Fld label="Timezone">
        <Sel raw opts={['Asia/Tehran', 'UTC']} defaultValue={s.tz} />
      </Fld>
      <Sw label="Enabled" on={s.on} />
      <PCard title="Next 5 executions">
        <ul className="chkl">
          {s.next5.map((x) => (
            <li key={x}>
              <Icon name="clock" size="sm" className="mut" />
              <Time iso={x} />
            </li>
          ))}
        </ul>
      </PCard>
      <Box tone="info">{t('Command, arguments and queue are not editable.')}</Box>
    </Dialog>
  );
}

export function JobRetentionPage() {
  const { t, n } = useI18n();
  return (
    <ProvPage<{ versions: PolicyVersion[]; rows: Array<{ id: string; ty: string; rs: string; se: string; k: string; c: number; v: string }> }> fixture="jobs.retention">
      {(d) => (
        <PolicyEditor
          name="Job history retention"
          op="jobs.retention"
          base="v2"
          versions={d.versions}
          body={
            <>
              <PCard title="Retention rules (draft v3)" flush>
                <Table
                  rows={d.rows}
                  cols={[
                    { k: 'ty', l: 'Type', r: (x) => <code className="mono" dir="ltr">{x.ty}</code> },
                    { k: 'rs', l: 'Result', r: (x) => t(x.rs) },
                    { k: 'se', l: 'Sensitivity', r: (x) => t(x.se) },
                    { k: 'k', l: 'Keep for', r: (x) => <input className="in" style={{ maxWidth: 130 }} defaultValue={t(x.k)} aria-label={t('Keep for')} /> },
                    { k: 'c', l: 'Records', num: true, r: (x) => <Ltr>{n(x.c)}</Ltr> },
                    { k: 'v', l: 'Volume', num: true, r: (x) => <Ltr>{x.v}</Ltr> },
                  ]}
                />
              </PCard>
              <Box tone="info">{t('Queued, running and retrying jobs are excluded from retention regardless of age.')}</Box>
            </>
          }
          impact={<Kv pairs={[['Records removed on effective date', <Ltr key="r">{n(310220)}</Ltr>], ['Volume freed', <Ltr key="v">0.8 GB</Ltr>]]} />}
        />
      )}
    </ProvPage>
  );
}

/* ======================= 11 Storage ======================= */
interface StorageOverview {
  totalTb: number;
  capacityPct: number;
  orphans: number;
  temps: number;
  months: string[];
  trend: number[];
  byType: Array<[string, number, string]>;
  top: Array<{ id: string; title: string; type: AdminWorkspace['type']; parentScopeId: string | null; used: number }>;
}

export function StoragePage() {
  const { t, n, pct, bytes, fmt } = useI18n();
  return (
    <ProvPage<StorageOverview> fixture="storage.overview">
      {(d) => (
        <>
          <Kpis
            items={[
              { icon: 'grid', label: 'Total used', value: <Ltr>{`${n(d.totalTb, 2)} TB`}</Ltr>, def: 'Of 8 TB infrastructure capacity' },
              { icon: 'alert', label: 'Capacity used', value: <Ltr>{pct(d.capacityPct)}</Ltr>, trend: 'warn', delta: 'warn at 75%' },
              { icon: 'trash', label: 'Orphan files', value: n(d.orphans), href: '/operations/storage/cleanup', def: '412 GB · no live reference' },
              { icon: 'clock', label: 'Temp uploads > 24h', value: n(d.temps) },
            ]}
          />
          <div className="grid g2">
            <PCard title="Usage trend" sub={t('TB · 12 months')}>
              <LineChart labels={d.months.map((m) => formatMonthLabel(fmt, new Date(m)))} series={[{ name: 'Used', data: d.trend }, { name: 'Warning threshold', data: d.trend.map(() => 6), c: 'warn', dash: true }]} fmt={(v) => n(v, 1)} label="Storage usage" />
            </PCard>
            <PCard title="By file type">
              <HBars rows={d.byType.map(([l, v, s]) => [l, v, <Ltr key={l}>{s}</Ltr>])} />
            </PCard>
          </div>
          <DTable
            title="Top Workspaces by usage"
            nopager
            rows={d.top}
            cols={[
              { k: 'name', l: 'Workspace', r: (w) => <Link href={`/workspaces/${w.id}`}><b dir="auto">{w.title}</b></Link> },
              { k: 'type', l: 'Type', r: (w) => <WsTypeTag w={w} /> },
              { k: 'used', l: 'Used', num: true, r: (w) => <Ltr>{bytes(w.used)}</Ltr> },
              { k: 'q', l: 'Technical quota', r: (w) => <div style={{ minWidth: 140 }}><Bar v={Math.round((w.used / (50 * 1073741824)) * 100)} tone={w.used > 30 * 1073741824 ? 'warn' : undefined} /></div> },
            ]}
            actions={(w) => <GoBtn label="Quota" href={`/operations/storage/quotas?ws=${w.id}`} variant="ghost" />}
          />
          <Box tone="info">{t('Technical safety caps protect the infrastructure. Commercial quotas come from plans (P5). Exceeding a quota never deletes user files automatically.')}</Box>
        </>
      )}
    </ProvPage>
  );
}

export function StorageQuotasPage() {
  const { t, n } = useI18n();
  return (
    <ProvPage<{ versions: PolicyVersion[]; rows: Array<{ id: string; s: string; q: string; w: string; g: string; b: string }> }> fixture="storage.quotas">
      {(d) => (
        <PolicyEditor
          name="Storage rules"
          op="storage.quotas"
          base="v6"
          versions={d.versions}
          body={
            <PCard title="Technical quotas (draft v7)">
              <Table
                rows={d.rows}
                cols={[
                  { k: 's', l: 'Scope', r: (x) => t(x.s) },
                  { k: 'q', l: 'Quota', r: (x) => <input className="in" style={{ maxWidth: 110 }} dir="ltr" defaultValue={x.q} aria-label={t('Quota')} /> },
                  { k: 'w', l: 'Warn at', r: (x) => <Ltr>{x.w}</Ltr> },
                  { k: 'g', l: 'Grace', r: (x) => t(x.g) },
                  { k: 'b', l: 'Then', r: (x) => t(x.b) },
                ]}
              />
              <PCard title="Precedence">
                <Checklist items={[[true, '1. Infrastructure hard safety limit (cannot be overruled)'], [true, '2. Admin technical override for a Workspace'], [true, '3. Plan entitlement / add-on capacity (P5)'], [true, '4. Global technical default']]} />
              </PCard>
            </PCard>
          }
          impact={
            <Kv
              pairs={[
                ['Workspaces entering warning', <Ltr key="w">{n(214)}</Ltr>],
                ['Workspaces entering grace', <Ltr key="g">{n(12)}</Ltr>],
                ['Blocked uploads', <Ltr key="b">{n(0)}</Ltr>],
                ['Files deleted', <><Ltr>{n(0)}</Ltr> <Tag label="never automatic" /></>],
              ]}
            />
          }
        />
      )}
    </ProvPage>
  );
}

export function StorageCleanupPage() {
  const { t, n } = useI18n();
  const act = useProvAction();
  const pflow = useProvFlow();
  return (
    <ProvPage<{ scan: string; finished: string; rows: Array<{ id: string; ty: string; c: number; s: string; p: string }>; history: Array<{ t: string; tone: TagTone; at: string }> }>
      fixture="storage.cleanup"
      actions={<PBtn label="Run new scan" icon="search" size="md" onClick={() => void act('storage.cleanup.scan', 'scan', 'Scan queued · read-only')} />}
    >
      {(d) => {
        const total = d.rows.filter((x) => x.p !== 'prot').reduce((a, x) => a + x.c, 0);
        return (
          <>
            <Steps list={['Scan', 'Review candidates', 'Approval', 'Cleanup job', 'Report']} cur={1} />
            <div className="grid g2">
              <PCard title={`${t('Scan')} ${d.scan}`} sub={<>{t('Finished')} <Time iso={d.finished} /></>}>
                <Table
                  rows={d.rows}
                  cols={[
                    { k: 'ty', l: 'Candidate type', r: (x) => t(x.ty) },
                    { k: 'c', l: 'Files', num: true, r: (x) => <Ltr>{n(x.c)}</Ltr> },
                    { k: 's', l: 'Size', num: true, r: (x) => <Ltr>{x.s}</Ltr> },
                    { k: 'p', l: 'Decision', r: (x) => (x.p === 'prot' ? <Tag label="Protected — kept" tone="info" /> : <Tag label="Eligible" tone="ok" />) },
                  ]}
                />
              </PCard>
              <PCard title="Safety checks">
                <Checklist items={[[true, 'Reference check against live records (2 passes)'], [true, 'Retention cutoff: older than 30 days'], [true, 'Files referenced by backups/restore points are protected'], [true, 'Quota exceed never triggers deletion'], ['w', 'Cleanup requires second approval']]} />
                <PBtn
                  label={`${t('Launch cleanup')} (${n(total)})`}
                  variant="danger"
                  size="md"
                  onClick={() => pflow({ title: 'Launch cleanup', op: 'storage.cleanup.launch', target: `${d.scan} · ${n(total)}`, impact: ['Only files from this scan that still have no reference at run time are removed', 'Runs as a background job in batches; partial results are reported'], approval: true, mfa: true, publicReason: false, confirm: 'Submit for approval', danger: true })}
                />
              </PCard>
            </div>
            <PCard title="Previous cleanup jobs">
              <Timeline items={d.history.map((h) => ({ t: h.t, tone: h.tone, m: <Time iso={h.at} /> }))} />
            </PCard>
          </>
        );
      }}
    </ProvPage>
  );
}

interface PrivateFile {
  id: string;
  owner: AdminWorkspace;
  type: string;
  size: number;
  uploaded: string;
  log: Array<{ t: string; actor: string; at: string; ref: string }>;
}

/** SUPER_ADMIN-only, target-specific; every view and download is a separate audited request. */
export function PrivateFilesPage() {
  const { t, bytes } = useI18n();
  const act = useProvAction();
  const [scope, setScope] = useState('w');
  const [owner, setOwner] = useState('');
  const [file, setFile] = useState('');
  const [reason, setReason] = useState('');
  const [lookup, setLookup] = useState<{ file: string; reason: string } | null>(null);
  const exact = /^[A-Za-z0-9_-]{6,}$/.test(file) && !/[*?%]/.test(file) && reason.trim().length > 2;
  return (
    <ProvPage<PrivateFile | null> fixture="storage.file" params={lookup ?? {}}>
      {(f) => (
        <>
          <Box tone="warning" icon="lock">
            <b>{t('Exceptional access.')}</b> {t('This is not a file explorer or content search. You must name one target. Tasks and chats are never accessible. Each view and download creates its own audit event.')}
          </Box>
          <PCard title="Target lookup">
            <form
              className="row wrap"
              style={{ gap: 10, alignItems: 'flex-end' }}
              onSubmit={(e) => {
                e.preventDefault();
                if (exact) setLookup({ file, reason });
              }}
            >
              <Fld label="Owner" style={{ maxWidth: 160 }}>
                <Sel opts={[['u', 'User'], ['w', 'Workspace']]} value={scope} onValue={setScope} />
              </Fld>
              <Fld label="Owner ID" style={{ flex: 1 }}>
                <Inp mono value={owner} onValue={setOwner} />
              </Fld>
              <Fld label="File ID" req style={{ flex: 1 }}>
                <Inp mono required value={file} onValue={setFile} />
              </Fld>
              <Fld label="Access reason" req style={{ flex: 1 }}>
                <Inp ph="Ticket or case reference" required value={reason} onValue={setReason} />
              </Fld>
              <PBtn label="Check authorization" variant="primary" icon="shield" size="md" perm="admin.storage.private_files.read" disabled={!exact} onClick={() => exact && setLookup({ file, reason })} />
            </form>
            <span className="sub">{t('Wildcards and partial IDs are rejected.')}</span>
          </PCard>
          {f ? (
            <div className="split">
              <PCard title="File metadata (minimal)">
                <Kv
                  pairs={[
                    ['File ID', <IdCopy key="i" id={f.id} />],
                    ['Owner scope', <WsCell key="o" w={f.owner} />],
                    ['Type', <Ltr key="t">{f.type}</Ltr>],
                    ['Size', <Ltr key="s">{bytes(f.size)}</Ltr>],
                    ['Uploaded', <Time key="u" iso={f.uploaded} />],
                    ['Authorization', <Tag key="a" label="Granted · private-file permission" tone="ok" dot />],
                  ]}
                />
                <div className="row" style={{ gap: 8 }}>
                  <PBtn label="View (audited)" icon="eye" size="md" onClick={() => void act('storage.file.view', f.id, 'Streaming securely · view audited')} />
                  <PBtn label="Download (audited)" icon="download" size="md" onClick={() => void act('storage.file.download', f.id, 'Download started · audited')} />
                </div>
              </PCard>
              <PCard title="Access log for this file">
                <Timeline items={f.log.map((l) => ({ t: l.t, m: <>{l.actor} · <Time iso={l.at} /> · <Ltr>{l.ref}</Ltr></> }))} />
              </PCard>
            </div>
          ) : (
            <PCard>
              <Empty icon="lock" title="Enter one exact target" desc="Metadata appears only after the server confirms your private-file permission for this specific file." />
            </PCard>
          )}
        </>
      )}
    </ProvPage>
  );
}

/* ======================= 12 Backup & Restore ======================= */
interface Backup {
  id: string;
  kind: string;
  kindKey: string;
  st: string;
  at: string;
  size: number;
  loc: string;
  enc: string;
  ck: string;
  ret: string;
  drill: string;
  expires: string;
  checksum?: string;
}

export function BackupsPage() {
  const { t, n, bytes } = useI18n();
  const pflow = useProvFlow();
  return (
    <ProvPage<{ backups: Backup[]; lastOk: string; drill: string; drillAt: string; offhost: number; failures30d: number }>
      fixture="backups.list"
      actions={<PBtn label="Request manual backup" variant="primary" icon="plus" size="md" onClick={() => pflow({ title: 'Request manual backup', op: 'backups.manual', target: t('Full DB + files + critical config'), impact: ['Runs as a background job; may take ~40 minutes', 'No downtime; I/O load increases during the run'], publicReason: false, confirm: 'Request backup' })} />}
    >
      {(d) => {
        const failed = d.backups.find((b) => b.st === 'failed');
        return (
          <>
            <Kpis
              items={[
                { icon: 'clock', label: 'Last successful backup', value: <Rel iso={d.lastOk} />, def: 'Target: every 24 h' },
                { icon: 'checkc', label: 'Last restore drill', value: <Tag label="Passed" tone="ok" />, def: '12 days ago · staging' },
                { icon: 'globe', label: 'Off-host copies', value: n(d.offhost), def: 'Weekly + monthly to secondary DC' },
                { icon: 'alert', label: 'Failures (30d)', value: n(d.failures30d), trend: 'down', delta: String(d.failures30d) },
              ]}
            />
            {failed ? (
              <Box tone="warning" action={<GoBtn label="Open" href={`/operations/backups/${failed.id}`} />}>
                {t('Backup')} <code className="mono" dir="ltr">{failed.id}</code> {t('failed: disk quota on backup volume. The next nightly run will retry.')}
              </Box>
            ) : null}
            <Filtered rows={d.backups} keys={['kindKey', 'st']}>
              {(f) => (
                <DTable
                  rows={f.rows}
                  total={f.rows.length}
                  filtered={f.filtered}
                  onClear={f.reset}
                  filters={[
                    { k: 'kindKey', l: 'Kind', o: [['db', 'Full DB'], ['files', 'DB + files']] },
                    { k: 'st', l: 'Status', o: [['completed', 'Completed'], ['failed', 'Failed']] },
                  ]}
                  cols={[
                    { k: 'id', l: 'Backup', r: (b) => (<><IdCopy id={b.id} href={`/operations/backups/${b.id}`} /><span className="sub">{t(b.kind)}</span></>) },
                    { k: 'st', l: 'Status', r: (b) => <St s={b.st} /> },
                    { k: 'at', l: 'Taken', r: (b) => <Time iso={b.at} /> },
                    { k: 'size', l: 'Size', num: true, r: (b) => (b.st === 'failed' ? '—' : <Ltr>{bytes(b.size)}</Ltr>) },
                    { k: 'loc', l: 'Location class', r: (b) => t(b.loc) },
                    { k: 'enc', l: 'Encryption', r: (b) => <Tag label={b.enc} tone="ok" raw /> },
                    { k: 'ck', l: 'Checksum', r: (b) => <St s={b.ck} /> },
                    { k: 'ret', l: 'Retention', r: (b) => t(b.ret) },
                    { k: 'drill', l: 'Restore test', r: (b) => <St s={b.drill} /> },
                  ]}
                  actions={(b) => <GoBtn label="Open" href={`/operations/backups/${b.id}`} />}
                />
              )}
            </Filtered>
          </>
        );
      }}
    </ProvPage>
  );
}

export function BackupPage() {
  const { t } = useI18n();
  const { params } = usePage();
  const act = useProvAction();
  const pflow = useProvFlow();
  return (
    <ProvPage<Backup | null> fixture="backups.backup" params={{ id: params.backupId }} title={<span dir="ltr">{params.backupId}</span>}>
      {(b) =>
        !b ? (
          <Empty title="This admin page does not exist" />
        ) : (
          <>
            <DetailHeader
              title={t(b.kind)}
              id={b.id}
              state={
                <>
                  <St s={b.st} />
                  <St s={b.ck} />
                </>
              }
              actions={
                <>
                  <PBtn label="Validate checksum" size="md" disabled={b.st === 'failed'} onClick={() => void act('backups.validate', b.id, 'Checksum validation queued')} />
                  <PBtn
                    label="Schedule test restore"
                    size="md"
                    disabled={b.st === 'failed'}
                    onClick={() =>
                      pflow({
                        title: 'Schedule test restore',
                        op: 'backups.testRestore',
                        targetId: b.id,
                        target: t('Isolated staging environment'),
                        impact: ['Restores into an isolated environment only — production is not touched', 'Result is recorded in the drill history'],
                        fields: (v, set) => (
                          <Fld label="When">
                            <Inp type="datetime-local" ltr value={v.when ?? ''} onValue={(x) => set('when', x)} />
                          </Fld>
                        ),
                        publicReason: false,
                        confirm: 'Schedule test restore',
                      })
                    }
                  />
                  <PBtn label="Download manifest" icon="download" size="md" onClick={() => void act('backups.manifest', b.id, 'Manifest downloaded · audited')} />
                </>
              }
            />
            {b.st === 'failed' ? <Box tone="danger">{t('Failed at 72%: backup volume quota exceeded. No partial backup is kept. The schedule retries tonight.')}</Box> : null}
            <div className="grid g2">
              <PCard title="Components">
                <Table
                  rows={[
                    ['PostgreSQL (all schemas)', true, '41.2 GB'],
                    ['Object storage (files)', b.kind.includes('files'), '—'],
                    ['Critical config (non-secret)', b.kind.includes('config'), '12 KB'],
                    ['Deletion tombstones', true, '38 MB'],
                  ].map((x, i) => ({ id: String(i), c: x[0] as string, inc: x[1] as boolean, s: x[2] as string }))}
                  cols={[
                    { k: 'c', l: 'Component', r: (x) => t(x.c) },
                    { k: 'inc', l: 'Included', r: (x) => (x.inc ? <Tag label="Included" tone="ok" /> : <Tag label="Not included" />) },
                    { k: 's', l: 'Size', num: true, r: (x) => (x.inc ? <Ltr>{x.s}</Ltr> : '—') },
                  ]}
                />
              </PCard>
              <PCard title="Integrity & location">
                <Kv
                  pairs={[
                    ['Checksum', <><St s={b.ck} /> <code className="mono" dir="ltr" style={{ fontSize: 11 }}>{b.checksum ?? '—'}</code></>],
                    ['Encryption', `AES-256 · ${t('key managed outside the app')}`],
                    ['Location class', t(b.loc)],
                    ['Off-host replication', b.loc.startsWith('Off') ? <Tag key="r" label="Replicated" tone="ok" dot /> : <Tag key="r" label="Not replicated (nightly tier)" />],
                    ['Retention', <>{t(b.ret)} · {t('expires')} <Time iso={b.expires} mode="d" /></>],
                  ]}
                />
              </PCard>
            </div>
            <PCard title="Restore drill history">
              <Timeline items={[{ t: 'Test restore to isolated staging — passed', tone: 'ok', m: t('43 min · 0 tombstone resurrections') }, { t: 'Test restore — failed (schema migration mismatch)', tone: 'dng', note: t('Fixed by migration 2026_10_02. Re-tested OK.') }]} />
            </PCard>
          </>
        )
      }
    </ProvPage>
  );
}

export function BackupSchedulesPage() {
  const { t, date } = useI18n();
  return (
    <ProvPage<{ versions: PolicyVersion[]; rows: Array<{ id: string; tier: string; sc: string; cov: string; ret: string; off: string }>; oldest: string }> fixture="backups.schedules">
      {(d) => (
        <PolicyEditor
          name="Backup policy"
          op="backups.policy"
          base="v3"
          approval
          versions={d.versions}
          body={
            <PCard title="Schedules & tiers (draft v4)" flush>
              <Table
                rows={d.rows}
                cols={[
                  { k: 'tier', l: 'Tier', r: (x) => <b>{t(x.tier)}</b> },
                  { k: 'sc', l: 'Schedule', r: (x) => t(x.sc) },
                  { k: 'cov', l: 'Coverage', r: (x) => t(x.cov) },
                  { k: 'ret', l: 'Retention', r: (x) => t(x.ret) },
                  { k: 'off', l: 'Off-host copy', r: (x) => (x.off === 'Not configured' ? <Tag label="Not configured" /> : <Tag label={x.off} tone={x.off.startsWith('On') ? 'warn' : 'ok'} />) },
                ]}
              />
            </PCard>
          }
          impact={<Kv pairs={[['Additional storage per month', <Ltr key="a">+620 GB</Ltr>], ['Oldest restorable point', date(d.oldest, 'd')]]} />}
        />
      )}
    </ProvPage>
  );
}

/** Restore is request/approval only — there is no browser button that restores the live database. */
export function RestorePage() {
  const { t } = useI18n();
  const pflow = useProvFlow();
  return (
    <ProvPage<{ id: string; backup: string; by: string; at: string; approval: string; backups: string[]; maintenance: string }> fixture="backups.restore">
      {(d) => (
        <>
          <Steps list={['Intent', 'Preconditions', 'Second approval', 'Maintenance', 'Operator execution', 'Health gate', 'Reopen']} cur={2} />
          <div className="split">
            <div className="col" style={{ gap: 16 }}>
              <PCard title={`${t('Restore request')} ${d.id}`} actions={<St s="pending approval" />}>
                <Kv
                  pairs={[
                    ['Intent', t('Recover from data corruption in billing schema')],
                    ['Backup', <IdCopy key="b" id={d.backup} href={`/operations/backups/${d.backup}`} />],
                    ['Target environment', <Tag key="t" label="Production" tone="dng" />],
                    ['Requested by', <>{d.by} · <Time iso={d.at} /></>],
                    ['Approval', <><Ltr>{d.approval}</Ltr> · {t('waiting for a second Super Admin')}</>],
                    ['Maintenance link', <Link key="m" href="/settings/maintenance">{d.maintenance}</Link>],
                  ]}
                />
                <Box tone="danger">{t('Restoring replays deletion tombstones so deleted user data is not resurrected. Data created after the backup point is lost unless exported first.')}</Box>
              </PCard>
              <PCard title="Preconditions">
                <Checklist items={[[true, 'Backup checksum valid'], [true, 'Test restore of this backup passed (12 days ago)'], ['w', 'Full maintenance scheduled but not active'], [true, 'Export of post-backup billing changes completed'], ['pending', 'Health gate defined: DB integrity + API smoke checks']]} />
              </PCard>
            </div>
            <div className="col" style={{ gap: 16 }}>
              <PCard title="Runbook">
                <ol style={{ margin: 0, paddingInlineStart: 18, fontSize: 13, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {['Activate Full maintenance (static fallback page stays up)', 'Operator runs the environment-specific restore procedure', 'Replay deletion tombstones', 'Run health gate', 'Request reopen — never automatic at ETA'].map((x) => (
                    <li key={x}>{t(x)}</li>
                  ))}
                </ol>
              </PCard>
              <PCard title="Actions">
                <PBtn
                  label="New restore request"
                  size="md"
                  onClick={() =>
                    pflow({
                      title: 'Request controlled restore',
                      op: 'backups.restore.request',
                      target: t('Backup'),
                      initial: { backup: d.backups[0], env: 'staging' },
                      fields: (v, set) => (
                        <>
                          <Fld label="Backup">
                            <Sel raw opts={d.backups} value={v.backup} onValue={(x) => set('backup', x)} />
                          </Fld>
                          <Fld label="Target environment">
                            <Sel opts={[['staging', 'Isolated staging'], ['prod', 'Production (requires maintenance)']]} value={v.env} onValue={(x) => set('env', x)} />
                          </Fld>
                        </>
                      ),
                      impact: ['Creates a request that needs second approval', 'Nothing is restored until an operator executes the runbook'],
                      approval: true,
                      mfa: true,
                      publicReason: false,
                      confirm: 'Submit restore request',
                    })
                  }
                />
                <GoBtn label={`${t('Approve')} ${d.id}`} href="/security/approvals" variant="primary" size="md" />
                <span className="sub">{t('There is no button that restores the live database from the browser.')}</span>
              </PCard>
            </div>
          </div>
        </>
      )}
    </ProvPage>
  );
}
