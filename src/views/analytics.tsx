'use client';
/** 22 Product Analytics (P7) — no approved contract (G-13). Aggregates only; cohorts < 20 redacted; per-currency revenue. */
import Link from 'next/link';
import { useState } from 'react';
import { Button, Icon } from '@/components/og';
import { BarChart, HBars, LineChart } from '@/components/admin/charts';
import { ExportAction } from '@/components/admin/detail';
import { Fld, Inp, Sel, Seg, Sw } from '@/components/admin/forms';
import { Dialog } from '@/components/admin/overlay';
import { useConnected } from '@/components/admin/page';
import { Box, Checklist, Kpis, Kv, Ltr, PCard, St, Tag, Time } from '@/components/admin/primitives';
import { DTable, FilterBar, Table } from '@/components/admin/table';
import { useTransport } from '@/core/data';
import { useI18n } from '@/core/prefs';
import { formatDayLabel, formatMonthLabel } from '@/lib/format';
import { PBtn, ProvPage, useProvAction, useProvFlow } from './prov';

function Freshness({ at }: { at: string }) {
  const { t } = useI18n();
  return (
    <div className="metaline">
      <Icon name="refresh" size="sm" />
      <span>
        {t('Data freshness')}: {t('refreshed hourly')} · {t('last run')} <Time iso={at} mode="t" />
      </span>
      <Tag label="Cohorts under 20 users are redacted" tone="info" />
    </div>
  );
}

function AnalyticsFilters() {
  return (
    <section className="card col" style={{ padding: 0, gap: 0 }}>
      <FilterBar
        fields={[
          { t: 'date', k: 'range', l: 'Date range' },
          { k: 'wt', l: 'Workspace type', o: [['Personal', 'Personal'], ['Team', 'Team'], ['Company', 'Company']] },
          { k: 'coh', l: 'Cohort', o: [['new', 'Signed up this month'], ['paid', 'Paid Workspaces']] },
        ]}
      />
    </section>
  );
}

function useAnalyticsExport() {
  const connected = useConnected();
  const tr = useTransport();
  return <ExportAction name="Analytics aggregates" perm="admin.analytics.export" connected={connected} cols="date, dau, wau, mau (aggregates only; cohorts < 20 redacted)" run={async () => ({ queued: (await tr.provisional.mutate('analytics.export', 'aggregates')).reference })} />;
}

const dayLabels = (fmt: Parameters<typeof formatDayLabel>[0], days: string[]) => days.map((x) => formatDayLabel(fmt, new Date(`${x}T12:00:00Z`)));

export function AnalyticsPage() {
  const { t, n, pct, fmt } = useI18n();
  const exp = useAnalyticsExport();
  return (
    <ProvPage<{ lastRun: string; dau: number; wau: number; mau: number; dauMau: number; w4: number; conv: number; adoption: number; days: string[]; dauSeries: number[]; wauSeries: number[]; weeks: string[]; personal: number[]; team: number[]; company: number[] }> fixture="analytics.overview" actions={exp}>
      {(d) => (
        <>
          <AnalyticsFilters />
          <Freshness at={d.lastRun} />
          <Kpis
            items={[
              { label: 'DAU', value: n(d.dau), delta: '+3.1%', def: 'Users with ≥1 meaningful action today' },
              { label: 'WAU', value: n(d.wau), delta: '+1.2%' },
              { label: 'MAU', value: n(d.mau), delta: '+4.0%' },
              { label: 'DAU / MAU', value: <Ltr>{pct(d.dauMau)}</Ltr> },
              { label: 'Week-4 retention', value: <Ltr>{pct(d.w4)}</Ltr>, href: '/analytics/retention' },
              { label: 'Free → paid (30d)', value: <Ltr>{pct(d.conv)}</Ltr>, href: '/analytics/revenue' },
              { label: 'Feature adoption: Calendar sync', value: <Ltr>{pct(d.adoption)}</Ltr>, href: '/analytics/features' },
              { label: 'Session length', na: 'Not collected (no session replay)' },
            ]}
          />
          <div className="grid g2">
            <PCard title="Active users" sub={t('Daily · 90 days')}>
              <LineChart labels={dayLabels(fmt, d.days)} series={[{ name: 'DAU', data: d.dauSeries }, { name: 'WAU (7-day)', data: d.wauSeries, c: 'c2' }]} label="Active users" />
            </PCard>
            <PCard title="New Workspaces by type" sub={t('Weekly · 12 weeks')}>
              <BarChart labels={dayLabels(fmt, d.weeks)} stack series={[{ name: 'Personal', data: d.personal }, { name: 'Team', data: d.team }, { name: 'Company', data: d.company, c: 'c4' }]} label="New Workspaces" />
            </PCard>
          </div>
        </>
      )}
    </ProvPage>
  );
}

export function ActivityPage() {
  const { t, pct, fmt } = useI18n();
  const [compare, setCompare] = useState(true);
  return (
    <ProvPage<{ lastRun: string; days: string[]; cur: number[]; prev: number[]; actions: Array<[string, number]>; recurrence: Array<[string, number]>; screens: Array<[string, number]> }> fixture="analytics.activity">
      {(d) => (
        <>
          <AnalyticsFilters />
          <Freshness at={d.lastRun} />
          <div className="row wrap" style={{ gap: 8 }}>
            <Sw label="Compare with previous period" on={compare} onToggle={setCompare} />
          </div>
          <div className="grid g2">
            <PCard title="Active Workspaces" sub={t('Daily · this period vs previous')}>
              <LineChart labels={dayLabels(fmt, d.days)} series={[{ name: 'This period', data: d.cur }, ...(compare ? [{ name: 'Previous period' as const, data: d.prev, c: 'c4', dash: true }] : [])]} label="Active Workspaces" />
            </PCard>
            <PCard title="Meaningful actions" sub={t('Per day, by type')}>
              <HBars rows={d.actions} />
            </PCard>
          </div>
          <div className="grid g2">
            <PCard title="Recurrence">
              <HBars rows={d.recurrence.map(([l, v]) => [l, v, <Ltr key={l}>{pct(v, 0)}</Ltr>])} />
            </PCard>
            <PCard title="Top screens (aggregate views)">
              <HBars rows={d.screens} />
            </PCard>
          </div>
          <PCard title="Meaningful action definitions">
            <details className="def">
              <summary>{t('Show definitions')}</summary>
              <Kv pairs={[['Meaningful action', t('Create, complete, comment, schedule or attach. Opening the app alone does not count.')], ['Active Workspace', t('≥ 1 meaningful action by any member that day')]]} />
            </details>
          </PCard>
        </>
      )}
    </ProvPage>
  );
}

export const PRIVACY_THRESHOLD = 20;

export function RetentionPage() {
  const { t, n, fmt } = useI18n();
  const exp = useAnalyticsExport();
  return (
    <ProvPage<{ lastRun: string; cohorts: Array<{ m: string; size: number; v: number[] }> }> fixture="analytics.retention" actions={exp}>
      {(d) => (
        <>
          <PCard>
            <div className="row wrap" style={{ gap: 10, alignItems: 'flex-end' }}>
              <Fld label="Cohort definition">
                <Sel opts={[['signup', 'Signup month (approved)'], ['first', 'First meaningful action (approved)'], ['ws', 'Workspace creation (approved)']]} />
              </Fld>
              <Fld label="Workspace type">
                <Sel opts={[['all', 'All'], ['Team', 'Team'], ['Company', 'Company']]} />
              </Fld>
              <Fld label="Return window">
                <Sel opts={[['m', 'Monthly'], ['w', 'Weekly']]} />
              </Fld>
            </div>
          </PCard>
          <Freshness at={d.lastRun} />
          <PCard title="Monthly retention by signup cohort" sub={t('% of cohort with a meaningful action in month N')}>
            <div className="tw">
              <table className="heat">
                <thead>
                  <tr>
                    <th>{t('Cohort')}</th>
                    <th>{t('Users')}</th>
                    {Array.from({ length: 8 }, (_, k) => (
                      <th key={k}>
                        {t('M')}
                        <Ltr>{n(k)}</Ltr>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {d.cohorts.map((c) => {
                    const redacted = c.size < PRIVACY_THRESHOLD;
                    return (
                      <tr key={c.m}>
                        <th style={{ textAlign: 'start' }}>{formatMonthLabel(fmt, new Date(c.m))}</th>
                        <td className="num">{redacted ? <Tag label="Redacted" tone="info" /> : <Ltr>{n(c.size)}</Ltr>}</td>
                        {Array.from({ length: 8 }, (_, k) =>
                          k < c.v.length ? (
                            redacted ? (
                              <td key={k} className="c" style={{ background: 'var(--surface2)' }}>
                                —
                              </td>
                            ) : (
                              <td key={k} className="c num" style={{ background: `color-mix(in srgb,var(--c1) ${c.v[k] * 0.7}%,transparent)` }}>
                                <Ltr>{n(c.v[k])}</Ltr>
                              </td>
                            )
                          ) : (
                            <td key={k} />
                          ),
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <span className="sub">{t('Cohorts with fewer than 20 users are redacted to prevent identification.')}</span>
          </PCard>
        </>
      )}
    </ProvPage>
  );
}

const APPROVED_EVENTS = ['account.signed_up', 'workspace.created', 'member.invited', 'invitation.accepted', 'task.completed', 'subscription.started'];

export function FunnelsPage() {
  const { t, n, pct } = useI18n();
  const act = useProvAction();
  return (
    <ProvPage<{ steps: Array<[string, number]>; segments: Array<[string, number, number]>; cur: number; prev: number }> fixture="analytics.funnels" actions={<PBtn label="Save funnel" variant="primary" size="md" onClick={() => void act('analytics.funnel.save', 'team-activation', 'Funnel saved')} />}>
      {(d) => <FunnelBody d={d} t={t} n={n} pct={pct} />}
    </ProvPage>
  );
}

function FunnelBody({ d, t, n, pct }: { d: { steps: Array<[string, number]>; segments: Array<[string, number, number]>; cur: number; prev: number }; t: (s: string) => string; n: (v: number) => string; pct: (v: number, d?: number) => string }) {
  const [steps, setSteps] = useState(d.steps.map((s) => s[0]));
  const base = d.steps[0][1];
  return (
    <div className="split">
      <div className="col" style={{ gap: 16 }}>
        <PCard title="Team activation funnel" sub={t('Denominator: users who signed up in the period · conversion window 14 days')}>
          <div className="col" style={{ gap: 12 }}>
            {d.steps.map((s, i) => (
              <div key={s[0]} className="col" style={{ gap: 4 }}>
                <div className="row sb">
                  <span>
                    <b>
                      <Ltr>{n(i + 1)}</Ltr>.
                    </b>{' '}
                    <code className="mono" dir="ltr">
                      {steps[i] ?? s[0]}
                    </code>
                  </span>
                  <span className="num">
                    <Ltr>{n(s[1])}</Ltr> · <Ltr>{pct((s[1] / base) * 100, 1)}</Ltr>
                  </span>
                </div>
                <span className="bar" style={{ display: 'block', height: 14 }}>
                  <i style={{ width: `${(s[1] / base) * 100}%` }} />
                </span>
                {i ? (
                  <span className="sub dng-c">
                    {t('Drop-off')} <Ltr>{pct((1 - s[1] / d.steps[i - 1][1]) * 100, 1)}</Ltr>
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        </PCard>
        <PCard title="Segmented result" flush>
          <Table rows={d.segments.map((x, i) => ({ id: String(i), s: x[0], c: x[1], d: x[2] }))} cols={[{ k: 's', l: 'Segment', r: (x) => t(x.s) }, { k: 'd', l: 'Denominator', num: true, r: (x) => <Ltr>{n(x.d)}</Ltr> }, { k: 'c', l: 'End-to-end conversion', num: true, r: (x) => <Ltr>{pct(x.c)}</Ltr> }]} />
        </PCard>
      </div>
      <div className="col" style={{ gap: 16 }}>
        <PCard title="Steps">
          {steps.map((s, i) => (
            <div key={i} className="row" style={{ gap: 8 }}>
              <Icon name="drag" size="sm" className="mut" />
              <Sel raw opts={APPROVED_EVENTS} value={s} aria-label={`${t('Step')} ${i + 1}`} onValue={(v) => setSteps((c) => c.map((x, j) => (j === i ? v : x)))} />
            </div>
          ))}
          <Button size="sm" icon="plus" disabled={steps.length >= 8} onClick={() => setSteps((c) => [...c, APPROVED_EVENTS[0]])}>
            {t('Add step')}
          </Button>
          <span className="sub">{t('Only approved event types are available.')}</span>
        </PCard>
        <PCard title="Compare periods">
          <Fld label="Compare with">
            <Sel opts={['Previous period', 'Same period last year']} />
          </Fld>
          <Kv pairs={[['This period', <Ltr key="t">{pct(d.cur)}</Ltr>], ['Previous', <Ltr key="p">{pct(d.prev)}</Ltr>]]} />
        </PCard>
        <PCard title="Saved funnels">
          <div className="col" style={{ gap: 6 }}>
            {['Team activation', 'Invite acceptance', 'Upgrade intent'].map((x) => (
              <span key={x}>{t(x)}</span>
            ))}
          </div>
        </PCard>
      </div>
    </div>
  );
}

export function FeatureAdoptionPage() {
  const { t, n, pct, fmt } = useI18n();
  return (
    <ProvPage<{ lastRun: string; adoption: number; repeat: number; exposed: number; days: string[]; trend: number[]; cohorts: Array<[string, number, string, string]>; modules: Array<[string, number]> }> fixture="analytics.features">
      {(d) => (
        <>
          <section className="card col" style={{ padding: 0, gap: 0 }}>
            <FilterBar
              fields={[
                { k: 'f', l: 'Feature', o: [['gantt', 'Gantt view'], ['sync', 'Calendar sync'], ['editor', 'New editor']] },
                { k: 'ver', l: 'Flag version', o: ['v6', 'v5'] },
              ]}
            />
          </section>
          <Freshness at={d.lastRun} />
          <Kpis
            items={[
              { label: 'Adoption (exposed Workspaces)', value: <Ltr>{pct(d.adoption)}</Ltr> },
              { label: 'Repeat use (≥3 days / week)', value: <Ltr>{pct(d.repeat)}</Ltr> },
              { label: 'Exposed Workspaces', value: n(d.exposed) },
              { label: 'Error rate', na: 'No error metric source' },
            ]}
          />
          <div className="grid g2">
            <PCard title="Adoption trend">
              <LineChart labels={dayLabels(fmt, d.days)} series={[{ name: 'Adoption %', data: d.trend }]} fmt={(v) => `${n(v)}%`} label="Adoption trend" />
            </PCard>
            <PCard title="Rollout cohort comparison" sub={t('Stable rollout groups, not experiments')}>
              <Table
                rows={d.cohorts.map((x, i) => ({ id: String(i), g: x[0], nn: x[1], a: x[2], df: x[3] }))}
                cols={[
                  { k: 'g', l: 'Group', r: (x) => t(x.g) },
                  { k: 'nn', l: 'Workspaces', num: true, r: (x) => <Ltr>{n(x.nn)}</Ltr> },
                  { k: 'a', l: 'Actions / active day', num: true, r: (x) => <Ltr>{x.a}</Ltr> },
                  { k: 'df', l: 'Difference', r: (x) => <Ltr>{x.df}</Ltr> },
                ]}
              />
              <span className="sub">{t('Observational comparison. Groups come from deterministic flag buckets.')}</span>
            </PCard>
          </div>
          <PCard title="Module usage">
            <HBars rows={d.modules.map(([l, v]) => [l, v, <Ltr key={l}>{pct(v, 0)}</Ltr>])} />
          </PCard>
        </>
      )}
    </ProvPage>
  );
}

export function EventsPage() {
  const { t, pct, n } = useI18n();
  const act = useProvAction();
  const [kpi, setKpi] = useState(false);
  const [cats, setCats] = useState<Record<string, boolean>>({ Tasks: true, Workspaces: true, Commerce: true, Search: false });
  const pflow = useProvFlow();
  return (
    <ProvPage<{ events: Array<{ id: string; e: string; v: string; c: string; d: string; s: string }>; kpis: Array<{ id: string; k: string; f: string }> }> fixture="analytics.events" actions={<PBtn label="New KPI" variant="primary" icon="plus" size="md" onClick={() => setKpi(true)} />}>
      {(d) => (
        <>
          <DTable
            title="Events"
            nopager
            rows={d.events}
            cols={[
              { k: 'e', l: 'Event', r: (x) => <code className="mono" dir="ltr">{x.e}</code> },
              { k: 'v', l: 'Version', r: (x) => <Ltr>{x.v}</Ltr> },
              { k: 'c', l: 'Category', r: (x) => t(x.c) },
              { k: 'd', l: 'Allowed dimensions', r: (x) => <span className="sub" dir="ltr" style={{ textAlign: 'start' }}>{x.d}</span> },
              { k: 's', l: 'Collection', r: (x) => <St s={x.s} /> },
            ]}
          />
          <div className="grid g2">
            <PCard title="Category collection policy">
              {Object.entries(cats).map(([c, on]) => (
                <div key={c} className="row" style={{ gap: 10 }}>
                  <span className="f1">{t(c)}</span>
                  <Sw label={on ? 'Enabled' : 'Disabled'} on={on} onToggle={(v) => setCats((x) => ({ ...x, [c]: v }))} />
                </div>
              ))}
              <Box tone="info">{t('Toggling a category is a controlled policy change with approval. Event properties never contain PII or typed text.')}</Box>
              <PBtn label="Submit policy change" size="md" onClick={() => pflow({ title: 'Publish new version', op: 'analytics.policy.publish', target: t('Event policy'), impact: ['Change applies only from the effective date; it is never backdated'], approval: true, publicReason: false, confirm: 'Submit for approval' })} />
            </PCard>
            <PCard title="KPIs">
              <Table rows={d.kpis} cols={[{ k: 'k', l: 'KPI', r: (x) => t(x.k) }, { k: 'f', l: 'Formula', r: (x) => <code className="mono" dir="ltr" style={{ fontSize: 11 }}>{x.f}</code> }]} />
            </PCard>
          </div>
          <Dialog
            open={kpi}
            onClose={() => setKpi(false)}
            title={t('New KPI')}
            footer={
              <>
                <Button onClick={() => setKpi(false)}>{t('Cancel')}</Button>
                <PBtn label="Create KPI" variant="primary" size="md" onClick={async () => { await act('analytics.kpi.create', 'kpi', 'Server confirmed'); setKpi(false); }} />
              </>
            }
          >
            <Fld label="Name">
              <Inp ph="For example: Invite acceptance rate" />
            </Fld>
            <Fld label="Numerator">
              <Sel raw opts={['count(invitation.accepted)', 'count(task.completed)']} />
            </Fld>
            <Fld label="Denominator">
              <Sel raw opts={['count(member.invited)', 'WAU']} />
            </Fld>
            <Fld label="Dimension">
              <Sel raw opts={['workspace_type', 'platform']} />
            </Fld>
            <PCard title="Preview (last 30 days)">
              <Kv pairs={[['Value', <Ltr key="v">{pct(72)}</Ltr>], ['Smallest group', <><Ltr>{n(840)}</Ltr> · <Tag label="above threshold" tone="ok" /></>]]} />
            </PCard>
          </Dialog>
        </>
      )}
    </ProvPage>
  );
}

export function RevenueAnalysisPage() {
  const { t, tf, pct, money, fmt } = useI18n();
  const [cur, setCur] = useState('EUR');
  return (
    <ProvPage<{ cur: string; lastRun: string; mrr: number; arr: number; conv: number; churn: number; months: string[]; paid: number[]; gifts: number[]; team: number[]; company: number[]; addons: number[] }>
      fixture="analytics.revenue"
      params={{ cur }}
      actions={<Seg label="Currency" value={cur} onValue={setCur} opts={['EUR', 'USD', 'IRR']} />}
    >
      {(d) => {
        const labels = d.months.map((m) => formatMonthLabel(fmt, new Date(m)));
        return (
          <>
            <Box tone="info">{t('No automatic currency conversion is applied.')}</Box>
            <Freshness at={d.lastRun} />
            <Kpis
              items={[
                { label: tf('MRR ({cur})', { cur: d.cur }), value: <Ltr>{money(d.mrr, d.cur)}</Ltr>, href: '/billing/reports' },
                { label: tf('ARR ({cur})', { cur: d.cur }), value: <Ltr>{money(d.arr, d.cur)}</Ltr> },
                { label: 'Free → paid (30d)', value: <Ltr>{pct(d.conv)}</Ltr> },
                { label: 'Logo churn (30d)', value: <Ltr>{pct(d.churn)}</Ltr>, trend: 'down', delta: '+0.2 pp' },
              ]}
            />
            <div className="grid g2">
              <PCard title="Paid vs complimentary subscriptions">
                <BarChart labels={labels} stack series={[{ name: 'Paid · external', data: d.paid }, { name: 'Complimentary (not revenue)', data: d.gifts, c: 'c3' }]} label="Subscriptions" />
              </PCard>
              <PCard title={tf('MRR by plan · {cur}', { cur: d.cur })}>
                <LineChart labels={labels} area={false} series={[{ name: 'Team Pro', data: d.team }, { name: 'Company Plus', data: d.company, c: 'c2' }, { name: 'Add-ons', data: d.addons, c: 'c4' }]} label="MRR by plan" />
              </PCard>
            </div>
            <PCard title="Definitions">
              <details className="def">
                <summary>{t('Show definitions')}</summary>
                <Kv pairs={[['MRR', t('Monthly-normalized price of active paid-external subscriptions, per currency.')], ['Gifts', t('Complimentary grants are never counted as revenue.')], ['FX', t('No conversion. Each currency is reported separately.')]]} />
              </details>
              <Link href="/billing/reports">{t('Open Billing reports')}</Link>
            </PCard>
          </>
        );
      }}
    </ProvPage>
  );
}

export function AnalyticsReportsPage() {
  const { t } = useI18n();
  const act = useProvAction();
  const [edit, setEdit] = useState(false);
  return (
    <ProvPage<Array<{ id: string; n: string; f: string; r: string; sc: string; last: string; s: string }>> fixture="analytics.reports" actions={<PBtn label="New scheduled report" variant="primary" icon="plus" size="md" onClick={() => setEdit(true)} />}>
      {(rows) => (
        <>
          <DTable
            nopager
            rows={rows}
            cols={[
              { k: 'n', l: 'Report', r: (x) => <b>{t(x.n)}</b> },
              { k: 'f', l: 'Schedule', r: (x) => t(x.f) },
              { k: 'r', l: 'Recipients', r: (x) => t(x.r) },
              { k: 'sc', l: 'Data scope', r: (x) => t(x.sc) },
              { k: 'last', l: 'Last run', r: (x) => (<><Time iso={x.last} /> <St s={x.s} /></>) },
            ]}
            actions={(x) => (
              <>
                <PBtn label="Run now" onClick={() => void act('analytics.report.run', x.id, 'Run queued · audited')} />
                <PBtn label="CSV" icon="download" onClick={() => void act('analytics.export', x.id)} />
                <PBtn label="JSON" icon="download" onClick={() => void act('analytics.export', x.id)} />
                <PBtn label="Edit" variant="ghost" onClick={() => setEdit(true)} />
              </>
            )}
          />
          <Dialog
            open={edit}
            onClose={() => setEdit(false)}
            title={t('Scheduled report')}
            footer={
              <>
                <Button onClick={() => setEdit(false)}>{t('Cancel')}</Button>
                <PBtn label="Save schedule" variant="primary" size="md" onClick={async () => { await act('analytics.report.save', 'report', 'Server confirmed'); setEdit(false); }} />
              </>
            }
          >
            <Fld label="Report">
              <Sel opts={['Weekly product KPIs', 'Retention cohorts', 'Team activation funnel']} />
            </Fld>
            <Fld label="Frequency">
              <Sel opts={['Weekly', 'Monthly', 'On demand']} />
            </Fld>
            <Fld label="Recipients (operators only)">
              <Inp ltr />
            </Fld>
            <PCard title="Recipient data scope preview">
              <Checklist items={[[true, 'Aggregates only, no user-level rows'], [true, 'Cohorts under 20 users redacted'], [true, 'Each scheduled export is audited'], ['w', 'Files retained 30 days, then deleted']]} />
            </PCard>
          </Dialog>
        </>
      )}
    </ProvPage>
  );
}

