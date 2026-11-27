'use client';
/** 13 Email & Push (P4) — no approved contract (G-13). Push stays "Not configured" (no provider). */
import { useState } from 'react';
import { Icon } from '@/components/og';
import { HBars } from '@/components/admin/charts';
import { DetailHeader, ExportAction } from '@/components/admin/detail';
import { Chips, Fld, Inp, LTabs, RadioCards, Sel, Sw, Ta } from '@/components/admin/forms';
import { GoBtn, useConnected, usePage } from '@/components/admin/page';
import { Box, Checklist, DiffTable, Empty, IdCopy, Kpi, Kpis, Kv, Ltr, PCard, St, Tag, Time, Timeline } from '@/components/admin/primitives';
import { DTable, Table } from '@/components/admin/table';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransport } from '@/core/data';
import { useI18n, usePrefs } from '@/core/prefs';
import { PBtn, PolicyEditor, ProvPage, useFilteredRows, useProvAction, useProvFlow, type PolicyVersion } from './prov';
import { VersionTimeline } from '@/components/admin/detail';

interface Campaign {
  id: string;
  t: string;
  cat: string;
  ch: string;
  st: string;
  n: number;
  at: string;
  template?: string;
  trail?: Array<{ t: string; tone?: string; actor: string; ref?: string }>;
}
interface Template {
  id: string;
  key: string;
  v: string;
  st: string;
  ch: string;
  chKey: string;
  loc: string[];
  locKey: string;
  vars: string;
}

export function CommunicationsPage() {
  const { t, n } = useI18n();
  return (
    <ProvPage<{ accepted: number; delivered: number; failed: number; suppressed: number; campaigns: Campaign[]; queued: number; oldest: string; throughput: number; throttlingIncident: string | null }>
      fixture="comms.overview"
      actions={<GoBtn label="Compose message" href="/communications/compose" variant="primary" icon="send" size="md" />}
    >
      {(d) => (
        <>
          <Kpis
            items={[
              { icon: 'send', label: 'Accepted for sending (7d)', value: n(d.accepted), def: 'Queued ≠ delivered' },
              { icon: 'checkc', label: 'Provider-confirmed delivered (7d)', value: n(d.delivered), href: '/communications/deliveries?state=delivered' },
              { icon: 'alert', label: 'Failed (7d)', value: n(d.failed), trend: 'down', delta: '0.5%', href: '/communications/deliveries?state=failed' },
              { icon: 'x', label: 'Suppressed by preference (7d)', value: n(d.suppressed), def: 'Non-essential only' },
            ]}
          />
          <div className="grid g3">
            {[
              ['Email', 'operational', 'Provider connected · SPF/DKIM verified', 'mail'],
              ['In-app', 'operational', 'Delivered via Planner inbox', 'bell'],
              ['Push', 'not configured', 'No push provider is connected. Push cannot be selected.', 'mobile'],
            ].map((c) => (
              <PCard key={c[0]}>
                <div className="row" style={{ gap: 10 }}>
                  <Icon name={c[3]} />
                  <b className="f1">{t(c[0])}</b>
                  {c[1] === 'not configured' ? <Tag label="Not configured" /> : <Tag label="Ready" tone="ok" dot />}
                </div>
                <span className="sub">{t(c[2])}</span>
              </PCard>
            ))}
          </div>
          <DTable
            title="Recent campaigns"
            nopager
            rows={d.campaigns}
            cols={[
              { k: 'id', l: 'Campaign', r: (c) => (<><IdCopy id={c.id} href={`/communications/campaigns/${c.id}`} /><span className="sub">{t(c.t)}</span></>) },
              { k: 'cat', l: 'Category', r: (c) => t(c.cat) },
              { k: 'ch', l: 'Channel', r: (c) => t(c.ch) },
              { k: 'n', l: 'Recipients', num: true, r: (c) => <Ltr>{n(c.n)}</Ltr> },
              { k: 'st', l: 'Status', r: (c) => <St s={c.st} /> },
              { k: 'at', l: 'Send time', r: (c) => <Time iso={c.at} /> },
            ]}
            actions={(c) => <GoBtn label="Open" href={`/communications/campaigns/${c.id}`} />}
          />
          <div className="grid g2">
            <PCard title="Sending queue">
              <Kv pairs={[['Queued now', <Ltr key="q">{n(d.queued)}</Ltr>], ['Oldest queued', <Ltr key="o">{d.oldest}</Ltr>], ['Throughput', <Ltr key="t">{`${n(d.throughput)} / min`}</Ltr>], ['Provider throttling', <Tag key="p" label={d.throttlingIncident ? <>{t('Active')} (<Ltr>{d.throttlingIncident}</Ltr>)</> : t('None')} tone="warn" dot />]]} />
            </PCard>
            <PCard title="Opt-out compliance" actions={<GoBtn label="Preferences" href="/communications/preferences" variant="ghost" />}>
              <Checklist items={[[true, 'Unsubscribe link in every non-essential email'], [true, 'Opt-outs honored within 1 minute'], [true, 'Security notices are mandatory and exempt'], [true, '0 sends to opted-out users in the last 30 days']]} />
            </PCard>
          </div>
        </>
      )}
    </ProvPage>
  );
}

export function ComposePage() {
  const { t, n } = useI18n();
  const { prefs } = usePrefs();
  const router = useRouter();
  const pflow = useProvFlow();
  const act = useProvAction();
  const [cat, setCat] = useState('segment');
  const [ch, setCh] = useState(['email', 'inapp']);
  const [lang, setLang] = useState('en');
  const [when, setWhen] = useState('later');
  const wide = cat === 'global' || cat === 'segment';
  return (
    <ProvPage<{ templates: Template[]; counts: Record<string, number>; excluded: number; variables: Array<[string, string]>; nextCampaign: string }> fixture="comms.compose">
      {(d) => {
        const count = d.counts[cat] ?? 0;
        return (
          <div className="split">
            <div className="col" style={{ gap: 16 }}>
              <PCard title="1 · Category & channel">
                <Fld label="Category" group>
                  <RadioCards
                    name="mcat"
                    value={cat}
                    onValue={setCat}
                    opts={[
                      ['system', 'System', 'Operational notice triggered by an event'],
                      ['direct', 'Direct', 'One or a few named users'],
                      ['segment', 'Segment', 'Approved audience segment'],
                      ['global', 'Global', 'All users — always requires second approval'],
                    ]}
                  />
                </Fld>
                <Fld label="Channels" group>
                  <div className="row wrap" style={{ gap: 6 }}>
                    <Chips opts={[['email', 'Email'], ['inapp', 'In-app']]} values={ch} onToggle={(v) => setCh((c) => (c.includes(v) ? c.filter((x) => x !== v) : [...c, v]))} />
                    <button className="chip" type="button" disabled title={t('No push provider connected')}>
                      {t('Push (not configured)')}
                    </button>
                  </div>
                </Fld>
              </PCard>
              <PCard title="2 · Recipients">
                {cat === 'direct' ? (
                  <Fld label="Users">
                    <Inp ph="User IDs or emails, comma separated" ltr />
                  </Fld>
                ) : cat === 'segment' ? (
                  <Fld label="Segment">
                    <Sel opts={[['s1', 'Active Team owners (approved)'], ['s2', 'Users with fa-IR locale (approved)'], ['s3', 'Companies on paid plans (approved)']]} />
                  </Fld>
                ) : cat === 'global' ? (
                  <Box tone="warning">{t('Global: every user who has not opted out of this category. Mandatory security notices ignore opt-outs.')}</Box>
                ) : (
                  <Fld label="Trigger">
                    <Sel raw opts={['maintenance.scheduled', 'security.new_signin']} />
                  </Fld>
                )}
                <div className="row wrap" style={{ gap: 10 }}>
                  <Kpi label="Server recipient count" value={n(count)} />
                  <Kpi label="Excluded by preference" value={n(cat === 'direct' ? 0 : d.excluded)} />
                </div>
                <span className="sub">{t('Counts come from the server. Recipient emails are not listed here.')}</span>
              </PCard>
              <PCard title="3 · Template & content">
                <Fld label="Template">
                  <Sel raw opts={d.templates.map((x) => [x.key, `${x.key} · ${x.v}`] as [string, string])} />
                </Fld>
                <Fld label="Variables" group>
                  <div className="col" style={{ gap: 8 }}>
                    {d.variables.map((v) => (
                      <div key={v[0]} className="row" style={{ gap: 8 }}>
                        <code className="mono" dir="ltr" style={{ minWidth: 120 }}>{`{{${v[0]}}}`}</code>
                        <Inp defaultValue={v[1]} ltr aria-label={v[0]} />
                      </div>
                    ))}
                  </div>
                </Fld>
                <LTabs value={lang} onValue={setLang} opts={[['en', 'English'], ['fa', 'Persian']]} />
                <div className="preview" dir={lang === 'fa' ? 'rtl' : undefined}>
                  <b>{lang === 'fa' ? 'نگهداری برنامه‌ریزی‌شده در ۵ آذر' : 'Scheduled maintenance on 26 Nov'}</b>
                  <p className="t2" style={{ margin: '8px 0 0', fontSize: 13 }}>
                    {lang === 'fa' ? 'سلام سارا، Mehran Planner از ساعت ۰۲:۰۰ تا ۰۴:۰۰ فقط‌خواندنی خواهد بود. زمان پایان تخمینی است.' : 'Hi Sara, Mehran Planner will be read-only from 02:00 to 04:00 (Asia/Tehran). The end time is an estimate.'}
                  </p>
                </div>
                <span className="sub">{t('Preview uses fake sample values, never real user data.')}</span>
              </PCard>
              <PCard title="4 · Delivery">
                <Fld label="When" group>
                  <RadioCards name="mwhen" value={when} onValue={setWhen} opts={[['now', 'Send now'], ['later', 'Schedule']]} />
                </Fld>
                {when === 'later' ? (
                  <Fld label="Send at" help={prefs.tz as never}>
                    <Inp type="datetime-local" ltr />
                  </Fld>
                ) : null}
                <Fld label="Test recipients" help="Operators only. Max 5.">
                  <Inp ltr />
                </Fld>
              </PCard>
            </div>
            <div className="col" style={{ gap: 16 }}>
              <PCard title="Review">
                <Kv pairs={[['Category', t(cat.charAt(0).toUpperCase() + cat.slice(1))], ['Channels', ch.map((c) => t(c === 'email' ? 'Email' : 'In-app')).join(' + ')], ['Recipients', <Ltr key="r">{n(count)}</Ltr>], ['Approval', wide ? <Tag key="a" label="Second approval required" tone="warn" /> : <Tag key="a" label="Not required" />]]} />
                <div className="col" style={{ gap: 8 }}>
                  <PBtn label="Send test" icon="send" size="md" onClick={() => void act('comms.test', 'test', 'Test sent to 1 operator address')} />
                  <PBtn
                    label={wide ? 'Submit for approval' : when === 'later' ? 'Schedule message' : 'Send now'}
                    variant="primary"
                    size="md"
                    disabled={!ch.length}
                    onClick={() =>
                      pflow({
                        title: wide ? 'Submit broadcast for approval' : 'Send message',
                        op: wide ? 'comms.broadcast' : when === 'later' ? 'comms.schedule' : 'comms.send',
                        target: `${n(count)} ${t('Recipients')}`,
                        impact: ['The recipient list is frozen as an immutable snapshot at submit', 'Accepted ≠ delivered: delivery is confirmed per recipient by the provider'],
                        approval: wide,
                        mfa: wide,
                        publicReason: false,
                        confirm: wide ? 'Submit for approval' : 'Send',
                        onDone: () => router.push(`/communications/campaigns/${d.nextCampaign}`),
                      })
                    }
                  />
                </div>
                <span className="sub">{t('Unsent messages can be canceled from the campaign page.')}</span>
              </PCard>
            </div>
          </div>
        );
      }}
    </ProvPage>
  );
}

export function TemplatesPage() {
  const { t } = useI18n();
  const act = useProvAction();
  return (
    <ProvPage<Template[]> fixture="comms.templates" actions={<PBtn label="New template" variant="primary" icon="plus" size="md" onClick={() => void act('comms.template.create', 'new', 'Draft template created')} />}>
      {(rows) => <TemplatesTable rows={rows} t={t} act={act} />}
    </ProvPage>
  );
}

function TemplatesTable({ rows, t, act }: { rows: Template[]; t: (s: string) => string; act: ReturnType<typeof useProvAction> }) {
  const f = useFilteredRows(rows, ['st', 'chKey'], ['key']);
  return (
    <DTable
      nopager
      rows={f.rows}
      filtered={f.filtered}
      onClear={f.reset}
      filters={[
        { t: 'search', k: 'search', ph: 'Template key' },
        { k: 'st', l: 'Status', o: [['draft', 'Draft'], ['published', 'Published']] },
        { k: 'chKey', l: 'Channel', o: [['email', 'Email'], ['inapp', 'In-app']] },
      ]}
      cols={[
        { k: 'key', l: 'Template key', r: (x) => <Link href={`/communications/templates/${x.id}`}><code className="mono" dir="ltr">{x.key}</code></Link> },
        { k: 'v', l: 'Version', r: (x) => <Ltr>{x.v}</Ltr> },
        { k: 'st', l: 'Status', r: (x) => <St s={x.st} /> },
        { k: 'ch', l: 'Channel', r: (x) => t(x.ch) },
        { k: 'loc', l: 'Locales', r: (x) => (<span className="row wrap" style={{ gap: 4 }}>{x.loc.map((l) => <Tag key={l} label={l.toUpperCase()} raw />)}{x.loc.length < 2 ? <Tag label="FA falls back to EN" tone="warn" /> : null}</span>) },
        { k: 'vars', l: 'Variables', r: (x) => <span className="sub" dir="ltr" style={{ textAlign: 'start' }}>{x.vars}</span> },
      ]}
      actions={(x) => (
        <>
          <GoBtn label="Edit" href={`/communications/templates/${x.id}`} />
          <PBtn label="Clone" variant="ghost" onClick={() => void act('comms.template.clone', x.id, 'Cloned as new draft')} />
        </>
      )}
    />
  );
}

const ALLOWED_VARS = ['user.first_name', 'suspension.reason', 'suspension.expires_at', 'support.url'];
/** Returns placeholders that are not in the template's variable allowlist. */
export function forbiddenVars(body: string, allowed: string[] = ALLOWED_VARS): string[] {
  return [...body.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map((m) => m[1]).filter((v) => !allowed.includes(v));
}

export function TemplatePage() {
  const { t } = useI18n();
  const { params } = usePage();
  const act = useProvAction();
  const pflow = useProvFlow();
  const [lang, setLang] = useState('en');
  const [subject, setSubject] = useState('Your account has been suspended');
  const [body, setBody] = useState('Hi {{user.first_name}},\nYour account is suspended until {{suspension.expires_at}}.\nReason: {{suspension.reason}}\n{{user.password}}');
  const [checked, setChecked] = useState(false);
  const bad = forbiddenVars(body);
  return (
    <ProvPage<{ tpl: Template | null; versions: PolicyVersion[] }> fixture="comms.template" params={{ id: params.id }}>
      {({ tpl, versions }) =>
        !tpl ? (
          <Empty title="This admin page does not exist" />
        ) : (
          <>
            <DetailHeader
              title={<code className="mono" dir="ltr">{tpl.key}</code>}
              id={tpl.id}
              state={
                <>
                  <St s={tpl.st} />
                  <Tag label={`${tpl.v} → v${Number(tpl.v.slice(1)) + 1} draft`} tone="ai" raw />
                </>
              }
              actions={
                <>
                  <PBtn label="Validate" size="md" onClick={() => { setChecked(true); void act('comms.template.validate', tpl.id, bad.length ? 'Validation failed: 1 forbidden variable' : 'Validation passed'); }} />
                  <PBtn label="Save draft" size="md" onClick={() => void act('comms.template.save', tpl.id)} />
                  <PBtn label="Publish new version" variant="primary" size="md" disabled={bad.length > 0} title={bad.length ? t('Fix validation errors first') : undefined} onClick={() => pflow({ title: 'Publish new version', op: 'comms.template.publish', targetId: tpl.id, target: tpl.key, impact: ['Published versions are immutable. Rollback creates a new version.'], publicReason: false, confirm: 'Publish' })} />
                </>
              }
            />
            <div className="split">
              <div className="col" style={{ gap: 16 }}>
                <PCard>
                  <LTabs value={lang} onValue={setLang} opts={[['en', 'English (default)'], ['fa', 'Persian']]} />
                  <Fld label="Subject">
                    <Inp value={subject} onValue={setSubject} dir={lang === 'fa' ? 'rtl' : 'ltr'} />
                  </Fld>
                  <Fld label="Body" err={checked && bad.length ? ('Unknown or forbidden variable: {{user.password}}. Only allowlisted variables can be used.' as never) : null}>
                    <Ta rows={7} value={body} onValue={setBody} />
                  </Fld>
                  <span className="sub">{t('HTML is escaped. Template logic and scripts are not supported.')}</span>
                </PCard>
                <PCard title="Rendered preview" sub={t('Fake sample values')}>
                  <div className="preview" dir={lang === 'fa' ? 'rtl' : undefined}>
                    <b>{lang === 'fa' ? 'حساب شما معلق شد' : subject}</b>
                    <p className="t2" style={{ whiteSpace: 'pre-line', fontSize: 13, margin: '8px 0 0' }}>
                      {lang === 'fa' ? 'سلام سارا،\nحساب شما تا ۱۷ آذر ۱۴۰۵ معلق است.\nدلیل: نمونهٔ دلیل' : body.replace('{{user.first_name}}', 'Sara').replace('{{suspension.expires_at}}', '8 Dec 2026').replace('{{suspension.reason}}', 'Sample reason text').replace(/\{\{[^}]+\}\}/g, '')}
                    </p>
                  </div>
                </PCard>
                <PCard title="Version diff">
                  <DiffTable head={['Field', 'v4 (published)', 'v5 (draft)']} rows={[['Subject (en)', 'Account suspended', subject], ['Body (fa)', '—', 'Added Persian translation']]} />
                </PCard>
              </div>
              <div className="col" style={{ gap: 16 }}>
                <PCard title="Approved variables">
                  <div className="col" style={{ gap: 6 }}>
                    {ALLOWED_VARS.map((v) => (
                      <div key={v} className="row" style={{ gap: 8 }}>
                        <code className="mono" dir="ltr">{`{{${v}}}`}</code>
                        <span className="f1" />
                        <PBtn label="Insert" variant="ghost" onClick={() => setBody((b) => `${b}{{${v}}}`)} />
                      </div>
                    ))}
                  </div>
                </PCard>
                <PCard title="Versions">
                  <VersionTimeline versions={versions} />
                </PCard>
                <PCard title="Locale fallback">{t('If a Persian version is missing, the English version is sent. Published versions are immutable.')}</PCard>
              </div>
            </div>
          </>
        )
      }
    </ProvPage>
  );
}

interface Delivery {
  id: string;
  r: string;
  camp: string;
  ch: string;
  chKey: string;
  state: string;
  att: number;
  why: string;
  at: string;
}

export function DeliveriesPage() {
  const { t, n } = useI18n();
  const act = useProvAction();
  const connected = useConnected();
  const tr = useTransport();
  return (
    <ProvPage<Delivery[]>
      fixture="comms.deliveries"
      actions={<ExportAction name="Delivery metadata" perm="admin.email.read" connected={connected} cols="delivery_id, campaign_id, channel, state, attempts, updated_at (no recipient addresses)" run={async () => ({ queued: (await tr.provisional.mutate('comms.export', 'deliveries')).reference })} />}
    >
      {(rows) => <DeliveryTable rows={rows} t={t} n={n} act={act} />}
    </ProvPage>
  );
}

function DeliveryTable({ rows, t, n, act }: { rows: Delivery[]; t: (s: string) => string; n: (v: number) => string; act: ReturnType<typeof useProvAction> }) {
  const f = useFilteredRows(rows, ['state', 'chKey'], ['camp', 'id']);
  return (
    <DTable
      rows={f.rows}
      total={f.rows.length}
      exact={false}
      filtered={f.filtered}
      onClear={f.reset}
      filters={[
        { k: 'state', l: 'State', o: ['queued', 'sent', 'delivered', 'failed', 'suppressed', 'retrying'].map((x) => [x, x.charAt(0).toUpperCase() + x.slice(1)] as [string, string]) },
        { k: 'chKey', l: 'Channel', o: [['email', 'Email'], ['inapp', 'In-app']] },
        { t: 'search', k: 'search', ph: 'Campaign ID or recipient user ID' },
      ]}
      cols={[
        { k: 'r', l: 'Recipient (masked)', r: (x) => <span dir="ltr">{x.r}</span> },
        { k: 'camp', l: 'Campaign', r: (x) => <IdCopy id={x.camp} href={`/communications/campaigns/${x.camp}`} /> },
        { k: 'ch', l: 'Channel', r: (x) => t(x.ch) },
        { k: 'st', l: 'State', r: (x) => <St s={x.state} /> },
        { k: 'att', l: 'Attempts', num: true, r: (x) => <Ltr>{n(x.att)}</Ltr> },
        { k: 'why', l: 'Failure (safe)', r: (x) => (x.why ? <span className="sub">{t(x.why)}</span> : '—') },
        { k: 'at', l: 'Updated', r: (x) => <Time iso={x.at} mode="t" /> },
      ]}
      actions={(x) =>
        x.state === 'queued' ? (
          <PBtn label="Cancel" variant="danger" onClick={() => void act('comms.delivery.cancel', x.id, 'Canceled before sending')} />
        ) : (x.state === 'failed' && x.why.includes('timeout')) || x.state === 'retrying' ? (
          <PBtn label="Retry" onClick={() => void act('comms.delivery.retry', x.id, 'Retry queued (deduplicated)')} />
        ) : x.state === 'failed' ? (
          <Tag label="Not retryable" />
        ) : null
      }
    />
  );
}

export function PreferencesPage() {
  const { t, n } = useI18n();
  return (
    <ProvPage<{ versions: PolicyVersion[]; rows: Array<{ id: string; c: string; e: boolean; a: boolean; o: number }> }> fixture="comms.preferences">
      {(d) => (
        <PolicyEditor
          name="Notification policy"
          op="comms.preferences"
          base="v3"
          versions={d.versions}
          body={
            <>
              <PCard title="Mandatory (cannot be turned off by users)">
                <Checklist items={[[true, 'New sign-in and password change alerts'], [true, 'Account suspension and reactivation'], [true, 'Ownership handover requests'], [true, 'Privacy request status']]} />
              </PCard>
              <PCard title="Category defaults (draft v4)" flush>
                <PrefTable rows={d.rows} />
              </PCard>
              <Box tone="info">{t('Defaults apply to new users and to users who never changed a preference. Existing personal choices are never overwritten.')}</Box>
            </>
          }
          impact={<Kv pairs={[['Users whose effective setting changes', <><Ltr>{n(41220)}</Ltr> <span className="sub">{t('only users who never changed this preference')}</span></>], ['Users with explicit choices affected', <Ltr key="x">{n(0)}</Ltr>]]} />}
        />
      )}
    </ProvPage>
  );
}

function PrefTable({ rows }: { rows: Array<{ id: string; c: string; e: boolean; a: boolean; o: number }> }) {
  const { t, pct } = useI18n();
  const [state, setState] = useState(rows);
  const set = (id: string, k: 'e' | 'a', v: boolean) => setState((s) => s.map((x) => (x.id === id ? { ...x, [k]: v } : x)));
  return (
    <Table
      rows={state}
      cols={[
        { k: 'c', l: 'Category', r: (x) => t(x.c) },
        { k: 'e', l: 'Email default', r: (x) => <Sw label="Email" on={x.e} onToggle={(v) => set(x.id, 'e', v)} /> },
        { k: 'a', l: 'In-app default', r: (x) => <Sw label="In-app" on={x.a} onToggle={(v) => set(x.id, 'a', v)} /> },
        { k: 'o', l: 'Users opted out', num: true, r: (x) => <Ltr>{pct(x.o)}</Ltr> },
      ]}
    />
  );
}

export function CampaignPage() {
  const { t, n, pct } = useI18n();
  const { params } = usePage();
  const pflow = useProvFlow();
  return (
    <ProvPage<Campaign | null>
      fixture="comms.campaign"
      params={{ id: params.id }}
      title={
        <>
          {t('Campaign')} <span dir="ltr">{params.id}</span>
        </>
      }
    >
      {(c) =>
        !c ? (
          <Empty title="This admin page does not exist" />
        ) : (
          <>
            <DetailHeader
              title={t(c.t)}
              id={c.id}
              state={<St s={c.st} />}
              actions={
                ['scheduled', 'pending approval', 'sending'].includes(c.st) ? (
                  <PBtn label="Cancel unsent messages" variant="danger" size="md" onClick={() => pflow({ title: 'Cancel unsent messages', op: 'comms.campaign.cancel', targetId: c.id, target: t('Messages not yet handed to the provider'), impact: ['Messages already sent cannot be recalled', 'The target snapshot stays as evidence'], confirm: 'Cancel unsent', danger: true, publicReason: false })} />
                ) : null
              }
            />
            <div className="grid g4">
              <Kpi label="Target snapshot" value={n(c.n)} def="Frozen at submit · immutable" />
              <Kpi label="Accepted / queued" value={n(Math.round(c.n * 0.12))} />
              <Kpi label="Delivered (provider-confirmed)" value={n(Math.round(c.n * 0.84))} />
              <Kpi label="Failed" value={n(Math.round(c.n * 0.006))} trend="down" delta="0.6%" />
            </div>
            <div className="split">
              <div className="col" style={{ gap: 16 }}>
                <PCard title="Per-channel summary" flush>
                  <Table
                    rows={[['Email', 0.84, 0.006, 0.12], ['In-app', 0.97, 0, 0.03]].map((x, i) => ({ id: String(i), ch: x[0] as string, d: x[1] as number, f: x[2] as number, q: x[3] as number }))}
                    cols={[
                      { k: 'ch', l: 'Channel', r: (x) => t(x.ch) },
                      { k: 'd', l: 'Delivered', num: true, r: (x) => <Ltr>{pct(x.d * 100)}</Ltr> },
                      { k: 'q', l: 'Still queued', num: true, r: (x) => <Ltr>{pct(x.q * 100)}</Ltr> },
                      { k: 'f', l: 'Failed', num: true, r: (x) => <Ltr>{pct(x.f * 100)}</Ltr> },
                    ]}
                  />
                </PCard>
                <PCard title="Top failure reasons">
                  <HBars c="dng" rows={[['Mailbox does not exist', 412], ['Provider throttled (retrying)', 288], ['Message too large', 0]]} />
                </PCard>
              </div>
              <div className="col" style={{ gap: 16 }}>
                <PCard title="Scope & schedule">
                  <Kv pairs={[['Category', t(c.cat)], ['Channels', t(c.ch)], ['Template', <code key="t" className="mono" dir="ltr">{c.template ?? '—'}</code>], ['Send time', <Time key="s" iso={c.at} />]]} />
                </PCard>
                <PCard title="Approval trail">
                  <Timeline items={[...(c.trail ?? []).map((e) => ({ t: e.t, tone: e.tone as 'ok' | undefined, m: <>{e.actor}{e.ref ? <> · <Ltr>{e.ref}</Ltr></> : null}</> })), { t: 'Dispatch started', tone: 'info', m: <Time iso={c.at} /> }]} />
                </PCard>
                <GoBtn label="Campaign audit history" href={`/audit?targetId=${c.id}`} variant="ghost" icon="list" size="md" />
              </div>
            </div>
          </>
        )
      }
    </ProvPage>
  );
}
