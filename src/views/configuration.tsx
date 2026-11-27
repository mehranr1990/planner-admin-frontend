'use client';
/** 19 Feature Flags, 20 Product Configuration, 21 Platform Settings & Maintenance (P6) — no approved contract (G-13). */
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/og';
import { DetailHeader, VersionTimeline } from '@/components/admin/detail';
import { Chips, Chk, Fld, Inp, LTabs, RadioCards, Sel, Ta } from '@/components/admin/forms';
import { Dialog } from '@/components/admin/overlay';
import { GoBtn, usePage } from '@/components/admin/page';
import { Bar, Box, Checklist, DiffTable, Empty, IdCopy, Kpi, Kv, Ltr, PCard, Rel, St, Tag, Time, Timeline } from '@/components/admin/primitives';
import { DTable, Table } from '@/components/admin/table';
import { useMaintenanceMode } from '@/core/maintenance';
import { useI18n, usePrefs } from '@/core/prefs';
import { useProvisional } from '@/core/data';
import { Filtered, WsLiteCell } from './commerce';
import { PBtn, PolicyEditor, ProvPage, useProvAction, useProvFlow, type PolicyVersion } from './prov';

/* ======================= 19 Feature Flags ======================= */
interface Flag {
  id: string;
  key: string;
  st: string;
  stKey: string;
  pct: number;
  v: string;
  kill: boolean;
  killKey: string;
  sum: string;
  by: string;
  at: string;
}

function FlagState({ f }: { f: Pick<Flag, 'kill' | 'st'> }) {
  if (f.kill) return <Tag label="Kill switch" tone="dng" dot />;
  if (f.st === 'rolling out') return <Tag label="Rolling out" tone="info" dot />;
  return <St s={f.st} />;
}

function useKill() {
  const pflow = useProvFlow();
  return (key: string) =>
    pflow({ title: 'Emergency off (kill switch)', op: 'flags.kill', targetId: key, target: <code className="mono" dir="ltr">{key}</code>, impact: ['Evaluates to OFF for everyone within ~30 seconds (cache TTL)', 'Rules and versions are kept; turning it back on needs a publish'], publicReason: false, mfa: true, confirm: 'Turn off now', danger: true });
}

export function FlagsPage() {
  const { t, pct } = useI18n();
  const act = useProvAction();
  const kill = useKill();
  return (
    <ProvPage<Flag[]> fixture="flags.list" actions={<PBtn label="New flag draft" variant="primary" icon="plus" size="md" onClick={() => void act('flags.create', 'new', 'Draft flag created')} />}>
      {(rows) => (
        <>
          <Box tone="info">{t('Single environment: this admin manages the environment it runs in. There is no global test mode.')}</Box>
          <Filtered rows={rows} keys={['stKey', 'killKey']} search={['key']}>
            {(f) => (
              <DTable
                nopager
                rows={f.rows}
                filtered={f.filtered}
                onClear={f.reset}
                filters={[
                  { t: 'search', k: 'search', ph: 'Flag key' },
                  { k: 'stKey', l: 'Status', o: [['on', 'On'], ['off', 'Off'], ['rolling', 'Rolling out'], ['draft', 'Draft']] },
                  { k: 'killKey', l: 'Kill switch', o: [['y', 'Active']] },
                ]}
                cols={[
                  { k: 'key', l: 'Flag', r: (x) => <Link href={`/feature-flags/${x.key}`}><code className="mono" dir="ltr">{x.key}</code></Link> },
                  { k: 'st', l: 'Status', r: (x) => <FlagState f={x} /> },
                  { k: 'sum', l: 'Targeting', r: (x) => t(x.sum) },
                  { k: 'pct', l: 'Rollout', r: (x) => (<div style={{ minWidth: 110 }} className="col"><Bar v={x.pct} /><span className="sub"><Ltr>{pct(x.pct, 0)}</Ltr></span></div>) },
                  { k: 'v', l: 'Published version', r: (x) => <Ltr>{x.v}</Ltr> },
                  { k: 'by', l: 'Modified', r: (x) => (<>{x.by}<span className="sub"><Rel iso={x.at} /></span></>) },
                ]}
                actions={(x) => (
                  <>
                    <GoBtn label="Open" href={`/feature-flags/${x.key}`} />
                    {!x.kill && x.st !== 'off' && x.st !== 'draft' ? <PBtn label="Emergency off" variant="danger" onClick={() => kill(x.key)} /> : null}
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

export function FlagPage() {
  const { t, n, pct } = useI18n();
  const { params } = usePage();
  const act = useProvAction();
  const pflow = useProvFlow();
  const kill = useKill();
  const [simmed, setSimmed] = useState(false);
  const [when, setWhen] = useState('sched');
  const [percent, setPercent] = useState<number | null>(null);
  return (
    <ProvPage<{ flag: Flag | null; sample: Array<Parameters<typeof WsLiteCell>[0]['w'] & { o: string; rule: string }>; versions: PolicyVersion[] }>
      fixture="flags.flag"
      params={{ key: params.flagKey }}
      title={<code className="mono" dir="ltr" style={{ fontSize: 20 }}>{params.flagKey}</code>}
    >
      {(d) => {
        const f = d.flag;
        if (!f) return <Empty title="This admin page does not exist" />;
        const p = percent ?? f.pct;
        return (
          <>
            <DetailHeader
              title={<code className="mono" dir="ltr">{f.key}</code>}
              id={f.key}
              state={
                <>
                  <FlagState f={f} />
                  <Tag label={f.v} raw />
                </>
              }
              actions={
                <>
                  <PBtn label="Save draft" size="md" onClick={() => void act('flags.save', f.key)} />
                  <PBtn label="Preview targets" size="md" onClick={() => setSimmed(true)} />
                  <PBtn label="Publish" variant="primary" size="md" onClick={() => pflow({ title: 'Publish flag version', op: 'flags.publish', targetId: f.key, target: `${f.key} v7`, diff: [['Team bucket', pct(f.pct, 0), pct(p, 0)], ['Start', when === 'now' ? t('Immediately') : t('Scheduled'), when === 'now' ? t('Immediately') : t('Scheduled')]], impact: ['Rollback creates a new version'], publicReason: false, confirm: when === 'now' ? 'Publish' : 'Schedule publish' })} />
                  <PBtn label="Kill switch" variant="danger" size="md" onClick={() => kill(f.key)} />
                </>
              }
            />
            <Box tone="warning">
              <b>{t('Rule conflict')}</b> · {t('Rule 2 (Company Workspaces) and rule 3 (segment “beta testers”) overlap for 42 Workspaces. Precedence decides: rule 2 wins.')}
            </Box>
            <div className="split">
              <div className="col" style={{ gap: 16 }}>
                <PCard title="Rules (evaluated top to bottom)" flush>
                  <Table
                    rows={[['Kill switch', 'If active → OFF', '—'], ['Explicit Workspaces', 'wsp list (3) → ON', 'ON'], ['Workspace type', 'Company → ON', 'ON'], ['Segment', 'beta testers (approved) → ON', 'ON'], ['Platform', 'iOS < 4.10 → OFF', 'OFF'], ['Percentage bucket', `Team: ${p}% by hash(workspace_id) → ON`, `${p}%`], ['Default', 'OFF', 'OFF']].map((x, i) => ({ id: String(i), n: i + 1, k: x[0], c: x[1], o: x[2] }))}
                    cols={[
                      { k: 'n', l: '#' as never, r: (x) => <Ltr>{n(x.n)}</Ltr> },
                      { k: 'k', l: 'Rule type', r: (x) => <b>{t(x.k)}</b> },
                      { k: 'c', l: 'Condition → value', r: (x) => <span dir="ltr" style={{ textAlign: 'start', display: 'inline-block' }}>{x.c}</span> },
                      { k: 'o', l: 'Outcome', r: (x) => <Tag label={x.o} raw tone={x.o === 'ON' ? 'ok' : x.o === 'OFF' ? '' : 'info'} /> },
                    ]}
                  />
                </PCard>
                <PCard title="Timing">
                  <div className="row wrap" style={{ gap: 10 }}>
                    <Fld label="Publish" group>
                      <RadioCards name="fp" value={when} onValue={setWhen} opts={[['now', 'Immediately'], ['sched', 'Scheduled']]} />
                    </Fld>
                    {when === 'sched' ? (
                      <Fld label="Start">
                        <Inp type="datetime-local" ltr />
                      </Fld>
                    ) : null}
                  </div>
                  <Fld label="Percentage" help="Deterministic: the same Workspace always lands in the same bucket.">
                    <div className="sl">
                      <input type="range" min={0} max={100} value={p} aria-label={t('Percentage')} onChange={(e) => setPercent(Number(e.target.value))} />
                      <span className="num">
                        <Ltr>{pct(p, 0)}</Ltr>
                      </span>
                    </div>
                  </Fld>
                </PCard>
                <PCard title="Sample effective evaluation">
                  {simmed ? (
                    <Table rows={d.sample} cols={[{ k: 'w', l: 'Workspace', r: (x) => <WsLiteCell w={x} /> }, { k: 'o', l: 'Value', r: (x) => <Tag label={x.o} raw tone={x.o === 'ON' ? 'ok' : ''} /> }, { k: 'r', l: 'Matched rule', r: (x) => t(x.rule) }]} />
                  ) : (
                    <span className="sub">{t('Run “Preview targets” to evaluate a sample.')}</span>
                  )}
                </PCard>
              </div>
              <div className="col" style={{ gap: 16 }}>
                <PCard title="Versions">
                  <VersionTimeline versions={d.versions} />
                  <PBtn label="Roll back to v5 as v8" variant="ghost" icon="undo" onClick={() => pflow({ title: 'Roll back as new version', op: 'flags.rollback', targetId: f.key, target: 'v5 → v8', impact: ['History is preserved: v8 copies the values of v5'], publicReason: false, confirm: 'Create rollback version' })} />
                </PCard>
                <PCard title="Guardrails">
                  <Checklist items={[[true, 'Flags do not grant RBAC permissions'], [true, 'Flags do not grant paid entitlements'], ['x', 'No A/B experiment engine'], [true, 'Every publish is audited']]} />
                </PCard>
                <Link href={`/audit?targetId=${f.key}`}>{t('Audit events for this flag')}</Link>
              </div>
            </div>
          </>
        );
      }}
    </ProvPage>
  );
}

export function EvaluatorPage() {
  const { t } = useI18n();
  const [flag, setFlag] = useState('');
  const [target, setTarget] = useState('');
  const [run, setRun] = useState<{ flag: string; target: string } | null>(null);
  return (
    <ProvPage<Flag[]> fixture="flags.list">
      {(flags) => (
        <>
          <PCard>
            <form
              className="row wrap"
              style={{ gap: 10, alignItems: 'flex-end' }}
              onSubmit={(e) => {
                e.preventDefault();
                setRun({ flag: flag || flags[0].key, target });
              }}
            >
              <Fld label="Flag" style={{ flex: 1 }}>
                <Sel raw opts={flags.map((f) => f.key)} value={flag || flags[0]?.key} onValue={setFlag} />
              </Fld>
              <Fld label="Target" style={{ flex: 1 }}>
                <Inp mono value={target} onValue={setTarget} />
              </Fld>
              <Fld label="Version" style={{ maxWidth: 160 }}>
                <Sel opts={[['cur', 'Current (v6)'], ['draft', 'Draft (v7)']]} />
              </Fld>
              <Button type="submit" variant="primary" icon="play" disabled={!target.trim()}>
                {t('Evaluate')}
              </Button>
            </form>
          </PCard>
          {run ? (
            <div className="split">
              <PCard title="Rule matches by precedence" flush>
                <Table
                  rows={[['Kill switch', 'No match'], ['Explicit Workspaces', 'No match'], ['Workspace type = Company', 'No match (Team)'], ['Segment', 'Hidden — requires flags.segments.read'], ['Platform', 'Not applicable (Workspace target)'], ['Percentage bucket 25%', 'Match: bucket 17'], ['Default', 'Not reached']].map((x, i) => ({ id: String(i), r: x[0], m: x[1] }))}
                  cols={[
                    { k: 'r', l: 'Rule', r: (x) => t(x.r) },
                    { k: 'm', l: 'Result', r: (x) => (x.m.startsWith('Match') ? <Tag label={x.m} tone="ok" /> : x.m.startsWith('Hidden') ? <Tag label={x.m} tone="warn" /> : <span className="sub">{t(x.m)}</span>) },
                  ]}
                />
              </PCard>
              <PCard title="Final outcome">
                <b className="h1" style={{ fontSize: 32 }}>
                  ON
                </b>
                <Kv pairs={[['Explanation', t('Team Workspace in the 25% bucket (hash = 17).')], ['Deterministic', <Tag key="d" label="Yes" tone="ok" />], ['Target', <IdCopy key="t" id={run.target} />]]} />
              </PCard>
            </div>
          ) : (
            <PCard>
              <Empty icon="toggle" title="Choose a flag and target" desc="Evaluation is read-only and never changes the flag." />
            </PCard>
          )}
        </>
      )}
    </ProvPage>
  );
}

export function RolloutsPage() {
  const { t, n } = useI18n();
  const pflow = useProvFlow();
  const act = useProvAction();
  const col = (title: string, items: Array<{ key: string; stage: string; note: string; metric?: string; actions?: React.ReactNode }>) => (
    <div className="card col" style={{ padding: 14, gap: 10, minWidth: 0 }}>
      <div className="row">
        <b className="f1">{t(title)}</b>
        <Tag label={<Ltr>{n(items.length)}</Ltr>} />
      </div>
      {items.map((i) => (
        <div key={i.key} className="well col" style={{ padding: 12, gap: 6 }}>
          <code className="mono" dir="ltr">
            {i.key}
          </code>
          <div className="row sb">
            <span className="sub">{t('Stage')}</span>
            <Ltr>{i.stage}</Ltr>
          </div>
          <Bar v={parseInt(i.stage, 10)} />
          <span className="sub">{t(i.note)}</span>
          {i.metric ? <span className="sub">{t(i.metric)}</span> : null}
          <div className="row wrap" style={{ gap: 6 }}>
            {i.actions}
          </div>
        </div>
      ))}
    </div>
  );
  return (
    <ProvPage<Flag[]> fixture="flags.list">
      {() => (
        <div className="grid g4">
          {col('Planned', [{ key: 'mobile.offline_mode', stage: '5%', note: 'Internal Workspaces · starts 1 Dec', actions: <PBtn label="Edit" onClick={() => void act('flags.rollout.edit', 'mobile.offline_mode')} /> }])}
          {col('In progress', [
            {
              key: 'planner.gantt_view',
              stage: '25%',
              note: 'Teams · next stage 50% on 26 Nov',
              metric: 'Error metrics: no source connected',
              actions: (
                <>
                  <PBtn label="Advance to 50%" variant="primary" onClick={() => pflow({ title: 'Advance rollout stage', op: 'flags.advance', target: 'planner.gantt_view · 25% → 50%', impact: ['Deterministic: the existing 25% stay included'], publicReason: false, confirm: 'Advance' })} />
                  <PBtn label="Roll back" onClick={() => pflow({ title: 'Roll back stage', op: 'flags.rollbackStage', target: 'planner.gantt_view · 25% → 10%', impact: ['Some Workspaces lose the feature; no data is deleted'], publicReason: false, confirm: 'Roll back', danger: true })} />
                </>
              ),
            },
          ])}
          {col('Completed', [{ key: 'planner.new_editor', stage: '100%', note: 'Everyone since 21 Nov', metric: 'API errors unchanged (−0.01 pp)' }])}
          {col('Rolled back', [{ key: 'calendar.two_way_sync', stage: '40%', note: 'Kill switch 35 min ago', metric: 'Sync errors 3.2% vs 0.4% baseline' }])}
        </div>
      )}
    </ProvPage>
  );
}

/* ======================= 20 Product Configuration ======================= */
interface Cfg {
  id: string;
  key: string;
  ty: string;
  def: string;
  eff: string;
  ov: number;
  tier: string;
  cat: string;
}

export function ConfigurationPage() {
  const { t, n } = useI18n();
  return (
    <ProvPage<Cfg[]> fixture="config.list">
      {(rows) => (
        <Filtered rows={rows} keys={['cat', 'tier']} search={['key']}>
          {(f) => (
            <DTable
              nopager
              rows={f.rows}
              filtered={f.filtered}
              onClear={f.reset}
              filters={[
                { t: 'search', k: 'search', ph: 'Key' },
                { k: 'cat', l: 'Category', o: [...new Set(rows.map((c) => c.cat))] },
                { k: 'tier', l: 'Safety tier', o: [['High', 'High'], ['Medium', 'Medium'], ['Low', 'Low']] },
              ]}
              cols={[
                { k: 'key', l: 'Key', r: (c) => <Link href={`/configuration/${c.key}`}><code className="mono" dir="ltr">{c.key}</code></Link> },
                { k: 'ty', l: 'Type', r: (c) => t(c.ty) },
                { k: 'def', l: 'Default', r: (c) => <code className="mono" dir="ltr">{c.def}</code> },
                { k: 'eff', l: 'Effective (global)', r: (c) => <code className="mono" dir="ltr">{c.eff}</code> },
                { k: 'ov', l: 'Target overrides', num: true, r: (c) => <Ltr>{n(c.ov)}</Ltr> },
                { k: 'tier', l: 'Safety tier', r: (c) => <Tag label={c.tier} tone={c.tier === 'High' ? 'dng' : c.tier === 'Medium' ? 'warn' : ''} /> },
                { k: 'cat', l: 'Category', r: (c) => t(c.cat) },
              ]}
              actions={(c) => <GoBtn label="Open editor" href={`/configuration/${c.key}`} />}
            />
          )}
        </Filtered>
      )}
    </ProvPage>
  );
}

export function ConfigKeyPage() {
  const { t, tf, n } = useI18n();
  const { params } = usePage();
  const [val, setVal] = useState('5');
  const num = Number(val);
  const invalid = !Number.isInteger(num) || num < 1 || num > 50;
  return (
    <ProvPage<{ cfg: Cfg | null; versions: PolicyVersion[]; target: string }> fixture="config.key" params={{ key: params.key }} title={<code className="mono" dir="ltr" style={{ fontSize: 20 }}>{params.key}</code>}>
      {(d) => {
        const c = d.cfg;
        if (!c) return <Empty title="This admin page does not exist" />;
        return (
          <PolicyEditor
            name={c.key}
            op="config"
            base="v5"
            approval={c.tier === 'High'}
            versions={d.versions}
            body={
              <>
                <PCard title="Effective resolution">
                  <Table
                    rows={[['Global default', c.def, 'superseded'], ['Global (published v5)', c.eff, 'applies'], ['Workspace type: Company', String(Number(c.eff) * 2 || c.eff), 'override'], [tf('Target: {name}', { name: d.target }), String(Number(c.eff) * 3 || c.eff), 'override']].map((x, i) => ({ id: String(i), l: x[0], v: x[1], s: x[2] }))}
                    cols={[
                      { k: 'l', l: 'Level', r: (x) => t(x.l) },
                      { k: 'v', l: 'Value', r: (x) => <code className="mono" dir="ltr">{x.v}</code> },
                      { k: 's', l: 'Status', r: (x) => <Tag label={x.s} tone={x.s === 'applies' ? 'ok' : x.s === 'override' ? 'info' : ''} /> },
                    ]}
                  />
                  <Fld label="New global value (draft)" help={tf('Allowed range: {range} · type {type}', { range: '1–50', type: c.ty }) as never} err={invalid ? 'Outside the allowed range' : null}>
                    <Inp type="number" ltr value={val} onValue={setVal} invalid={invalid} />
                  </Fld>
                  <Box tone="warning">{t('Lowering the limit does not delete existing data. 1,204 tasks already above the new limit keep their attachments; only new uploads are blocked.')}</Box>
                </PCard>
                <PCard title="Dependencies">
                  <Checklist items={[['w', 'upload.max_file_size_mb × this value must stay under the storage safety cap'], [true, 'Planner client reads this on next config refresh (≤ 5 min)']]} />
                </PCard>
              </>
            }
            impact={<Kv pairs={[['Tasks above new limit', <Ltr key="t">{n(1204)}</Ltr>], ['Workspaces affected', <Ltr key="w">{n(311)}</Ltr>], ['Data deleted', <><Ltr>{n(0)}</Ltr> <Tag label="never" /></>], ['Cache invalidation', t('Planner config cache refreshed on publish')]]} />}
          />
        );
      }}
    </ProvPage>
  );
}

export function ConfigChangesPage() {
  const { t, n } = useI18n();
  const act = useProvAction();
  const pflow = useProvFlow();
  const [tab, setTab] = useState('pending approval');
  return (
    <ProvPage<Array<{ id: string; k: string; d: string; s: string; by: string; im: string }>> fixture="config.changes">
      {(rows) => (
        <>
          <LTabs
            value={tab}
            onValue={setTab}
            opts={[
              ['draft', 'Drafts'],
              ['pending approval', 'Awaiting approval', <Ltr key="a">{n(rows.filter((r) => r.s === 'pending approval').length)}</Ltr>],
              ['scheduled', 'Scheduled'],
              ['published', 'Published'],
              ['rolled back', 'Rolled back'],
            ]}
          />
          <DTable
            nopager
            rows={rows.filter((r) => r.s === tab)}
            cols={[
              { k: 'id', l: 'Change', r: (x) => <IdCopy id={x.id} /> },
              { k: 'k', l: 'Key', r: (x) => <code className="mono" dir="ltr">{x.k}</code> },
              { k: 'd', l: 'Change', r: (x) => <Ltr>{x.d}</Ltr> },
              { k: 's', l: 'Status', r: (x) => (x.s === 'rolled back' ? <Tag label="Rolled back" dot /> : <St s={x.s} />) },
              { k: 'by', l: 'Actor', r: (x) => x.by },
              { k: 'im', l: 'Impact summary', r: (x) => t(x.im) },
            ]}
            actions={(x) =>
              x.s === 'pending approval' ? (
                <GoBtn label="Review" href="/security/approvals" variant="primary" />
              ) : x.s === 'published' ? (
                <PBtn label="Revert" onClick={() => pflow({ title: 'Roll back as new version', op: 'config.revert', targetId: x.id, target: x.k, impact: ['Rollback creates a new version'], publicReason: false, confirm: 'Create rollback version' })} />
              ) : x.s === 'scheduled' ? (
                <PBtn label="Cancel schedule" onClick={() => void act('config.schedule.cancel', x.id, 'Schedule canceled')} />
              ) : x.s === 'draft' ? (
                <GoBtn label="Open" href={`/configuration/${x.k}`} />
              ) : null
            }
          />
        </>
      )}
    </ProvPage>
  );
}

/* ======================= 21 Platform Settings & Maintenance ======================= */
const MODE_LABEL: Record<string, string> = { off: 'Off', notice: 'Notice', readonly: 'Read-only', full: 'Full' };

export function SettingsPage() {
  const { t } = useI18n();
  const live = useMaintenanceMode();
  return (
    <ProvPage<{ maintenance: string; changes: Array<{ t: string; tone: string; actor: string; at: string }> }> fixture="settings.categories">
      {(d) => (
        <>
          <div className="grid g3">
            {(
              [
                ['General', [['Display name', 'Mehran Planner'], ['Default locale', 'fa-IR']], '/settings/general'],
                ['Locale & time', [['Default timezone', 'Asia/Tehran'], ['Calendar display', 'Jalali (fa) · Gregorian (en)']], '/settings/general'],
                ['Notifications', [['Policy version', 'v3'], ['Mandatory categories', '4']], '/communications/preferences'],
                ['Operations & maintenance', [['Mode', MODE_LABEL[live] ?? 'Off'], ['Next window', '26 Nov 02:00']], '/settings/maintenance'],
                ['Security (approved)', [['Admin session length', '8 h'], ['Sensitive action MFA', 'Required']], '/security/alerts'],
                ['Retention', [['Audit policy', 'v7'], ['Privacy policy', 'v4']], '/privacy/policies'],
              ] as Array<[string, Array<[string, string]>, string]>
            ).map(([title, pairs, href]) => (
              <PCard key={title} title={title} actions={<GoBtn label="Open" href={href} variant="ghost" />}>
                <Kv pairs={pairs.map(([k, v]) => [k, <span key={k} dir="auto">{t(v)}</span>])} />
              </PCard>
            ))}
          </div>
          <PCard title="Recent changes" actions={<GoBtn label="All versions" href="/settings/changes" variant="ghost" />}>
            <Timeline items={d.changes.map((c) => ({ t: c.t, tone: c.tone as 'ok' | 'info', m: <>{c.actor} · <Time iso={c.at} /></> }))} />
          </PCard>
        </>
      )}
    </ProvPage>
  );
}

export function SettingsGeneralPage() {
  const { t, n } = useI18n();
  const [locales, setLocales] = useState(['fa-IR', 'en-GB']);
  return (
    <ProvPage<{ versions: PolicyVersion[] }> fixture="settings.general">
      {(d) => (
        <PolicyEditor
          name="General settings"
          op="settings.general"
          base="v9"
          versions={d.versions}
          body={
            <PCard title="General (draft v10)">
              <div className="grid g2">
                <Fld label="Display name (English)">
                  <Inp defaultValue="Mehran Planner" />
                </Fld>
                <Fld label="Display name (Persian)">
                  <Inp defaultValue="برنامه‌ریز مهران" dir="rtl" />
                </Fld>
              </div>
              <Fld label="Supported locales" help="Only locales with complete product strings can be enabled." group>
                <Chips opts={[['fa-IR', 'Persian (fa-IR)'], ['en-GB', 'English (en-GB)']]} values={locales} onToggle={(v) => setLocales((c) => (c.includes(v) ? (c.length > 1 ? c.filter((x) => x !== v) : c) : [...c, v]))} />
              </Fld>
              <div className="grid g2">
                <Fld label="Default locale">
                  <Sel opts={[['fa-IR', 'Persian'], ['en-GB', 'English']]} />
                </Fld>
                <Fld label="Default timezone">
                  <Sel raw opts={['Asia/Tehran', 'Europe/Berlin', 'UTC']} />
                </Fld>
                <Fld label="Default calendar display">
                  <Sel opts={[['jalali', 'Jalali for fa, Gregorian for en'], ['greg', 'Gregorian for all']]} />
                </Fld>
                <Fld label="Week starts on">
                  <Sel opts={['Saturday', 'Monday', 'Sunday']} />
                </Fld>
              </div>
              <Fld label="Module preferences users may change" group>
                <div className="col" style={{ gap: 8 }}>
                  <Chk label="Reminder lead time" on />
                  <Chk label="Calendar week start" on />
                  <Chk label="Digest email frequency" on />
                </div>
              </Fld>
            </PCard>
          }
          impact={<Kv pairs={[['Users affected (never changed locale)', <Ltr key="u">{n(41220)}</Ltr>], ['Users with explicit choices', t('unchanged')]]} />}
        />
      )}
    </ProvPage>
  );
}

interface Maint {
  mode: string;
  next: string;
  nextStart: string;
  nextEnd: string;
  lastUpdate: string;
  health: number;
  incidents: string[];
}

export function MaintenancePage() {
  const { t, date } = useI18n();
  const { prefs } = usePrefs();
  const pflow = useProvFlow();
  const act = useProvAction();
  const [mode, setMode] = useState('readonly');
  const [scope, setScope] = useState('all');
  const [mods, setMods] = useState(['files']);
  const [lang, setLang] = useState('en');
  const [reopen, setReopen] = useState(false);
  return (
    <ProvPage<Maint> fixture="settings.maintenance">
      {(d) => (
        <>
          <Box tone="info" icon="clock">
            {t('The countdown is an estimate shown to users. It never reopens the app automatically. A static fallback status page stays available even if the API or database is down.')}
          </Box>
          <div className="grid g4">
            <Kpi icon="server" label="Current mode" value={t(MODE_LABEL[d.mode] ?? 'Off')} />
            <Kpi icon="cal" label="Next window" value={d.next} def="26 Nov 02:00–04:00 (est.)" />
            <Kpi icon="checkc" label="Last health evidence" value={<Tag label="Passing" tone="ok" dot />} def="12 checks · 2 min ago" />
            <Kpi icon="clock" label="Last update" value={<Time iso={d.lastUpdate} mode="t" />} />
          </div>
          <div className="split">
            <div className="col" style={{ gap: 16 }}>
              <PCard title="Mode & scope">
                <Fld label="Mode" group>
                  <RadioCards name="mm" value={mode} onValue={setMode} opts={[['notice', 'Notice', 'Banner only; everything works'], ['readonly', 'Read-only', 'Reads allowed; mutations blocked by the server'], ['full', 'Full', 'Users see the localized holding page']]} />
                </Fld>
                <Fld label="Scope" group>
                  <RadioCards name="msc" value={scope} onValue={setScope} opts={[['all', 'Whole platform'], ['mods', 'Selected modules'], ['acts', 'Selected actions']]} />
                </Fld>
                {scope !== 'all' ? (
                  <Fld label="Modules / actions" group>
                    <Chips opts={[['tasks', 'Tasks'], ['files', 'File uploads'], ['billing', 'Billing'], ['invites', 'Invitations']]} values={mods} onToggle={(v) => setMods((c) => (c.includes(v) ? c.filter((x) => x !== v) : [...c, v]))} />
                  </Fld>
                ) : null}
              </PCard>
              <PCard title="Schedule">
                <div className="grid g2">
                  <Fld label="Begins" help={prefs.tz as never}>
                    <Inp type="datetime-local" ltr />
                  </Fld>
                  <Fld label="Estimated completion" help="Advisory only">
                    <Inp type="datetime-local" ltr />
                  </Fld>
                </div>
                <Fld label="Link incident" opt>
                  <Sel opts={[['none', 'None'] as [string, string], ...d.incidents.map((i) => [i, i] as [string, string])]} />
                </Fld>
              </PCard>
              <PCard title="User message">
                <LTabs value={lang} onValue={setLang} opts={[['en', 'English'], ['fa', 'Persian']]} />
                {lang === 'fa' ? (
                  <textarea className="in" dir="rtl" rows={3} defaultValue="برنامه‌ریز مهران برای نگهداری از ساعت ۰۲:۰۰ فقط‌خواندنی است. زمان پایان تخمینی است و ممکن است تغییر کند." aria-label={t('Persian')} />
                ) : (
                  <Ta rows={3} defaultValue="Mehran Planner is read-only for maintenance from 02:00. The end time is an estimate and may change." aria-label={t('English')} />
                )}
                <span className="sub">{t('If a translation is missing, the English message is shown.')}</span>
              </PCard>
              <PCard title="Progress">
                <Fld label="Progress note (shown to users)">
                  <Inp defaultValue="Database upgrade 60% complete" />
                </Fld>
                <Bar v={60} />
                <PBtn label="Post progress update" onClick={() => void act('settings.maintenance.progress', d.next, 'Progress update published')} />
              </PCard>
            </div>
            <div className="col" style={{ gap: 16 }}>
              <PCard title="Actions">
                <div className="col" style={{ gap: 8 }}>
                  <PBtn label="Schedule window" size="md" onClick={() => pflow({ title: 'Schedule maintenance window', op: 'settings.maintenance.schedule', target: `${d.next} · ${date(d.nextStart)} → ${date(d.nextEnd, 't')}`, impact: ['Users get a Notice banner now and the mode at start time'], publicReason: false, confirm: 'Schedule' })} />
                  <PBtn label="Activate now" variant="primary" size="md" onClick={() => pflow({ title: 'Activate maintenance now', op: 'settings.maintenance.activate', target: `${t(MODE_LABEL[mode])} · ${t(scope === 'all' ? 'Whole platform' : 'Selected modules')}`, input: { mode }, impact: ['Client switches within ~30 seconds', 'Admin app stays available; server blocks client mutations', 'Never reopens automatically at the ETA'], mfa: true, publicReason: false, confirm: 'Activate' })} />
                  <PBtn label="Change scope" size="md" onClick={() => void act('settings.maintenance.scope', d.next, 'Scope updated · audited')} />
                  <PBtn label="Request reopen" size="md" disabled={d.mode === 'off'} onClick={() => setReopen(true)} />
                  <PBtn label="Emergency: switch to Full" variant="danger" size="md" onClick={() => pflow({ title: 'Emergency: Full maintenance', op: 'settings.maintenance.full', target: t('Whole platform'), impact: ['All users see the holding page immediately', 'Static fallback status stays up independently'], mfa: true, confirm: 'Switch to Full', danger: true, publicReason: false })} />
                </div>
              </PCard>
              <PCard title="Client preview" sub={t('What users see in the Planner app')}>
                <div className="preview col" style={{ gap: 10, textAlign: 'center', alignItems: 'center' }}>
                  <span className={`tag ${mode === 'full' ? 'dng' : mode === 'readonly' ? 'warn' : 'info'}`}>{t(MODE_LABEL[mode])}</span>
                  <b>{t(mode === 'full' ? 'We’ll be right back' : mode === 'readonly' ? 'Read-only for maintenance' : 'Maintenance scheduled')}</b>
                  <span className="sub">
                    {t('Estimated completion')} <Time iso={d.nextEnd} mode="t" /> · {t('last update')} <Time iso={d.lastUpdate} mode="t" />
                  </span>
                  {mode === 'full' ? <span className="sub">{t('Estimate, not a guarantee')}</span> : null}
                </div>
                <span className="sub">{t('Handoff: the client app renders this from the public maintenance status contract.')}</span>
              </PCard>
              <PCard title="Health gate for reopening">
                <Checklist items={[[true, 'API smoke checks'], [true, 'Database integrity'], [true, 'Queue drained below threshold'], ['pending', 'Operator confirmation']]} />
              </PCard>
            </div>
          </div>
          <Dialog open={reopen} kind="modal" title={t('Request reopen')} onClose={() => setReopen(false)} footer={<><Button onClick={() => setReopen(false)}>{t('Close')}</Button><Button variant="primary" disabled>{t('Reopen now')}</Button></>}>
            <Checklist items={[[true, 'API smoke checks passing'], [true, 'Database integrity verified'], ['w', 'Queue backlog 2,140 (threshold 1,000)']]} />
            <Box tone="warning">{t('Reopen stays blocked until all health checks pass.')}</Box>
          </Dialog>
        </>
      )}
    </ProvPage>
  );
}

export function MaintenanceHistoryPage() {
  const { t } = useI18n();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <ProvPage<Array<{ id: string; m: string; sc: string; s: string; e: string; a: string; why: string; inc: string | null }>> fixture="settings.maintenance.history">
      {(rows) => (
        <>
          <DTable
            nopager
            rows={rows}
            cols={[
              { k: 'id', l: 'Window', r: (x) => <IdCopy id={x.id} /> },
              { k: 'm', l: 'Mode', r: (x) => <Tag label={x.m} tone={x.m === 'Full' ? 'dng' : x.m === 'Read-only' ? 'warn' : 'info'} /> },
              { k: 'sc', l: 'Scope', r: (x) => t(x.sc) },
              { k: 's', l: 'Start', r: (x) => <Time iso={x.s} /> },
              { k: 'e', l: 'Estimated end', r: (x) => <Time iso={x.e} mode="t" /> },
              { k: 'a', l: 'Actual end', r: (x) => (<><Time iso={x.a} mode="t" />{new Date(x.a) > new Date(x.e) ? <> <Tag label="overran" tone="warn" /></> : null}</>) },
              { k: 'why', l: 'Reason', r: (x) => t(x.why) },
              { k: 'inc', l: 'Incident', r: (x) => (x.inc ? <IdCopy id={x.inc} href={`/operations/health/incidents/${x.inc}`} /> : '—') },
            ]}
            actions={(x) => (
              <Button size="sm" onClick={() => setOpen(x.id)}>
                {t('Details')}
              </Button>
            )}
          />
          <Dialog open={!!open} onClose={() => setOpen(null)} title={open ?? ''} footer={<GoBtn label="Open audit" href={`/audit?targetId=${open}`} size="md" />}>
            <WindowTimeline />
            <PCard title="Post-incident notes">{t('Upgrade took longer due to index rebuild. Next time schedule 3 hours.')}</PCard>
            <span className="sub">{t('Read-only record.')}</span>
          </Dialog>
        </>
      )}
    </ProvPage>
  );
}

function WindowTimeline() {
  const { t } = useI18n();
  const q = useProvisional<Array<{ t: string; tone?: string; actor: string }>>('settings.maintenance.window');
  return <Timeline items={(q.data ?? []).map((e) => ({ t: e.t, tone: e.tone as 'ok' | 'warn' | undefined, m: t(e.actor) }))} />;
}

export function SettingsChangesPage() {
  const { t } = useI18n();
  const pflow = useProvFlow();
  const [diff, setDiff] = useState(false);
  return (
    <ProvPage<Array<{ id: string; c: string; v: string; s: string; by: string; why: string; ap: string | null; rb: boolean }>> fixture="settings.changes">
      {(rows) => (
        <>
          <DTable
            nopager
            rows={rows}
            cols={[
              { k: 'c', l: 'Settings', r: (x) => t(x.c) },
              { k: 'v', l: 'Version', r: (x) => <Ltr>{x.v}</Ltr> },
              { k: 's', l: 'Status', r: (x) => <St s={x.s} /> },
              { k: 'by', l: 'Actor', r: (x) => x.by },
              { k: 'why', l: 'Reason', r: (x) => t(x.why) },
              { k: 'ap', l: 'Second approval', r: (x) => (x.ap ? t(x.ap) : '—') },
              { k: 'rb', l: 'Rollback', r: (x) => (x.s === 'published' ? (x.rb ? <Tag label="Eligible" tone="ok" /> : <Tag label="Not eligible" />) : '—') },
            ]}
            actions={(x) => (
              <>
                <Button size="sm" onClick={() => setDiff(true)}>
                  {t('Diff')}
                </Button>
                {x.s === 'pending approval' ? (
                  <GoBtn label="Review" href="/security/approvals" variant="primary" />
                ) : x.s === 'draft' ? (
                  <PBtn label="Publish" variant="primary" onClick={() => pflow({ title: 'Publish new version', op: 'settings.publish', targetId: x.id, target: `${t(x.c)} ${x.v}`, impact: ['Change applies only from the effective date; it is never backdated'], publicReason: false, confirm: 'Publish' })} />
                ) : (
                  <PBtn label="Roll back" onClick={() => pflow({ title: 'Roll back as new version', op: 'settings.rollback', targetId: x.id, target: `${t(x.c)} ${x.v}`, impact: ['Rollback creates a new version'], publicReason: false, confirm: 'Create rollback version' })} />
                )}
              </>
            )}
          />
          <Box tone="info">{t('Rollback always creates a new immutable version. If a published version fails validation at load, the last valid version is used and an alert is raised.')}</Box>
          <Dialog open={diff} onClose={() => setDiff(false)} title="General v9 → v10" footer={<Button onClick={() => setDiff(false)}>{t('Close')}</Button>}>
            <DiffTable rows={[['week_start_user_editable', 'false', 'true'], ['display_name.fa', 'برنامه‌ریز مهران', 'برنامه‌ریز مهران']]} />
          </Dialog>
        </>
      )}
    </ProvPage>
  );
}

