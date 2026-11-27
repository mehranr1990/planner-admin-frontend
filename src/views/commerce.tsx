'use client';
/** 16 Plans + 17 Subscriptions (P5) — no approved contract (G-13). Monetization is off: nothing is charged. */
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { DetailHeader, VersionTimeline } from '@/components/admin/detail';
import { Chk, Fld, Inp, LTabs, RadioCards, Sel, Sw, Ta } from '@/components/admin/forms';
import { Dialog } from '@/components/admin/overlay';
import { GoBtn, usePage } from '@/components/admin/page';
import { Box, Checklist, DiffTable, Empty, IdCopy, Kpi, Kv, Ltr, Money, PCard, St, Steps, Tag, Time, Timeline } from '@/components/admin/primitives';
import { DTable, Table } from '@/components/admin/table';
import { Button } from '@/components/og';
import type { AdminWorkspace } from '@/api/types';
import { useI18n, usePrefs } from '@/core/prefs';
import { utcToZonedLocal } from '@/lib/format';
import { WsTypeTag } from './identity-shared';
import { PBtn, PolicyEditor, ProvPage, useFilteredRows, useProvAction, useProvFlow, type PolicyVersion } from './prov';

export function MonetizationGate() {
  const { t } = useI18n();
  return (
    <Box tone="info" icon="lock" action={<GoBtn label="Billing settings" href="/billing/settings" />}>
      <b>{t('Commercial monetization is off.')}</b> {t('Plans, prices and subscriptions can be configured and granted, but nothing is charged automatically and there is no paywall or checkout.')}
    </Box>
  );
}

interface WsLite {
  id: string;
  title: string;
  type: AdminWorkspace['type'];
  parentScopeId: string | null;
}
export function WsLiteCell({ w }: { w: WsLite }) {
  return (
    <span className="col">
      <Link href={`/workspaces/${w.id}`}>
        <b dir="auto">{w.title}</b>
      </Link>
      <span className="sub">
        <WsTypeTag w={w} />
      </span>
    </span>
  );
}

interface Plan {
  id: string;
  name: string;
  st: string;
  vis: string;
  sc: string[];
  scKey: string;
  v: string;
  prices: number;
  subs: number | null;
}
interface Feature {
  id: string;
  key: string;
  mod: string;
  name: string;
  unit: string | null;
  st: string;
}

function useArchive() {
  const pflow = useProvFlow();
  const { t, n } = useI18n();
  return (p: Plan) =>
    pflow({ title: 'Archive plan', op: 'plans.archive', targetId: p.id, target: p.name, impact: ['Plan is hidden from new purchases and grants', `${n(p.subs ?? 0)} ${t('existing subscriptions keep their terms until they end')}`, 'Nothing is deleted'], publicReason: false, confirm: 'Archive plan' });
}

export function PlansPage() {
  const { n } = useI18n();
  const act = useProvAction();
  const archive = useArchive();
  return (
    <ProvPage<Plan[]> fixture="plans.catalog" actions={<GoBtn label="New plan" href="/plans/new" variant="primary" icon="plus" size="md" />}>
      {(rows) => (
        <>
          <MonetizationGate />
          <Filtered rows={rows} keys={['st', 'vis']} search={['name']}>
            {(f) => (
              <DTable
                nopager
                rows={f.rows}
                filtered={f.filtered}
                onClear={f.reset}
                filters={[
                  { t: 'search', k: 'search', ph: 'Plan name' },
                  { k: 'st', l: 'Status', o: [['draft', 'Draft'], ['published', 'Published'], ['archived', 'Archived']] },
                  { k: 'vis', l: 'Visibility', o: ['Public', 'Private', 'Targeted', 'Admin-only'] },
                ]}
                cols={[
                  { k: 'name', l: 'Plan', r: (p) => (<><Link href={`/plans/${p.id}`}><b>{p.name}</b></Link><span className="sub"><IdCopy id={p.id} /></span></>) },
                  { k: 'st', l: 'Status', r: (p) => <St s={p.st} /> },
                  { k: 'vis', l: 'Visibility', r: (p) => <Tag label={p.vis} tone={p.vis === 'Public' ? 'info' : ''} /> },
                  { k: 'sc', l: 'Eligible scopes', r: (p) => (<span className="row wrap" style={{ gap: 4 }}>{p.sc.map((s) => <Tag key={s} label={s} />)}</span>) },
                  { k: 'v', l: 'Version', r: (p) => <Ltr>{p.v}</Ltr> },
                  { k: 'prices', l: 'Price options', num: true, r: (p) => <Ltr>{n(p.prices)}</Ltr> },
                  { k: 'subs', l: 'Active subscriptions', num: true, r: (p) => (p.subs == null ? '—' : <Ltr>{n(p.subs)}</Ltr>) },
                ]}
                actions={(p) => (
                  <>
                    <GoBtn label="Open" href={`/plans/${p.id}`} />
                    <PBtn label="Clone" variant="ghost" onClick={() => void act('plans.clone', p.id, 'Cloned as draft')} />
                    {p.st === 'published' ? <PBtn label="Archive" variant="ghost" onClick={() => archive(p)} /> : null}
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

export function Filtered<R extends object>({ rows, keys, search, children }: { rows: R[]; keys: string[]; search?: string[]; children: (f: { rows: R[]; filtered: boolean; reset: () => void }) => ReactNode }) {
  const f = useFilteredRows(rows, keys, search);
  return <>{children(f)}</>;
}

export function PlanNewPage() {
  const { t } = useI18n();
  const act = useProvAction();
  const pflow = useProvFlow();
  const [s, setS] = useState(0);
  const [name, setName] = useState('');
  const [aud, setAud] = useState('public');
  const [scopes, setScopes] = useState(['Team']);
  return (
    <ProvPage<Feature[]> fixture="plans.features">
      {(feats) => {
        const panes = [
          <PCard key="b" title="Basics">
            <Fld label="Plan name" req help="Any name. Free/Pro/Enterprise are not assumed.">
              <Inp value={name} onValue={setName} ph="For example: Team Pro" />
            </Fld>
            <Fld label="Description">
              <Ta rows={3} />
            </Fld>
          </PCard>,
          <PCard key="a" title="Eligibility & audience">
            <Fld label="Eligible Workspace types" help="There is no Guest scope." group>
              <div className="row wrap" style={{ gap: 14 }}>
                {['Personal', 'Team', 'Company'].map((x) => (
                  <Chk key={x} label={x} on={scopes.includes(x)} onToggle={(v) => setScopes((c) => (v ? [...c, x] : c.filter((y) => y !== x)))} />
                ))}
              </div>
            </Fld>
            <Fld label="Audience" group>
              <RadioCards name="aud" value={aud} onValue={setAud} opts={[['public', 'Public', 'Anyone eligible can see it'], ['private', 'Private', 'Only by direct grant'], ['targeted', 'Targeted', 'Audience rules decide who sees it'], ['admin', 'Admin-only activation', 'Only operators can activate it']]} />
            </Fld>
            <Sw label="Show on pricing page" on={aud === 'public'} />
          </PCard>,
          <PCard key="f" title="Features" sub={t('From the feature catalog. Features under development cannot be sold.')}>
            {feats.map((f) => (
              <div key={f.key} className="row" style={{ gap: 10 }}>
                <Chk label={t(f.name)} on={['tasks.unlimited', 'storage.capacity', 'members.seats', 'reports.advanced'].includes(f.key)} dis={f.st !== 'available'} />
                <code className="mono" dir="ltr" style={{ fontSize: 11 }}>
                  {f.key}
                </code>
                <span className="f1" />
                {f.st !== 'available' ? <Tag label="Under development" tone="warn" /> : null}
              </div>
            ))}
          </PCard>,
          <PCard key="q" title="Limits & quotas">
            {['Storage capacity (GB)', 'Member seats', 'Projects'].map((x, i) => (
              <Fld key={x} label={x} help={i === 2 ? '0 = unlimited' : undefined}>
                <Inp type="number" defaultValue={[200, 25, 0][i]} ltr />
              </Fld>
            ))}
            <Box tone="info">{t('Infrastructure safety caps still apply above any plan quota.')}</Box>
          </PCard>,
          <PCard key="p" title="Version preview">
            <Kv pairs={[['Name', name || '—'], ['Version', 'v1 (draft)'], ['Eligible', <span key="e" className="row wrap" style={{ gap: 4 }}>{scopes.map((x) => <Tag key={x} label={x} />)}</span>], ['Audience', t(aud === 'admin' ? 'Admin-only activation' : aud.charAt(0).toUpperCase() + aud.slice(1))], ['Prices', t('None yet — add after saving')]]} />
            <Checklist items={[[true, 'Entitlements valid'], [true, 'Quotas within safety caps'], [true, 'No under-development feature included'], ['w', 'Publishing does not activate charging']]} />
          </PCard>,
        ];
        return (
          <>
            <MonetizationGate />
            <Steps list={['Basics', 'Audience', 'Features', 'Quotas', 'Preview']} cur={s} />
            {panes[s]}
            <div className="row wrap" style={{ gap: 8, justifyContent: 'flex-end' }}>
              {s ? <Button onClick={() => setS(s - 1)}>{t('Back')}</Button> : null}
              <PBtn label="Save draft" size="md" onClick={() => void act('plans.saveDraft', name || 'new')} />
              {s < 4 ? (
                <Button variant="primary" disabled={s === 0 && !name.trim()} onClick={() => setS(s + 1)}>
                  {t('Continue')}
                </Button>
              ) : (
                <>
                  <PBtn label="Validate" size="md" onClick={() => void act('plans.validate', name, 'Validation passed')} />
                  <PBtn label="Publish v1" variant="primary" size="md" onClick={() => pflow({ title: 'Publish new version', op: 'plans.publish', target: `${name} v1`, impact: ['Publishing does not activate charging'], approval: true, mfa: true, publicReason: false, confirm: 'Submit for approval' })} />
                </>
              )}
            </div>
          </>
        );
      }}
    </ProvPage>
  );
}

interface PlanDetail {
  plan: Plan | null;
  features: Feature[];
  assoc: Array<WsLite & { src: string; sub: string }>;
  versions: PolicyVersion[];
  prices: Array<{ id: string; cur: string; amt: number; per: string; ty: string; ov: string | null; on: boolean }>;
  priceHistory: Array<{ t: string; actor: string; at: string }>;
}

function PlanTabs({ id, cur }: { id: string; cur: string }) {
  const { t } = useI18n();
  return (
    <nav className="tabs">
      {(
        [
          ['', 'Overview'],
          ['/prices', 'Prices'],
          ['/versions', 'Versions'],
        ] as const
      ).map(([s, l]) => (
        <Link key={s} href={`/plans/${id}${s}`} aria-selected={cur === s} role="tab">
          {t(l)}
        </Link>
      ))}
    </nav>
  );
}

function usePlanPublish() {
  const pflow = useProvFlow();
  const { t } = useI18n();
  const { prefs } = usePrefs();
  return (name: string) =>
    pflow({
      title: 'Publish new plan version',
      op: 'plans.publish',
      target: `${name} v4`,
      diff: [['Storage capacity', '200 GB', '250 GB'], ['Advanced reports', t('Included'), t('Included')], ['Monthly price (EUR)', '€12.00', '€12.00']],
      initial: { roll: 'new', eff: utcToZonedLocal(new Date(Date.now() + 86400e3).toISOString(), prefs.tz) },
      fields: (v, set) => (
        <>
          <Fld label="Entitlement rollout" group>
            <RadioCards name="roll" value={v.roll} onValue={(x) => set('roll', x)} opts={[['all', 'Existing and new subscriptions', 'Existing subscribers get v4 entitlements now; prices are unchanged until renewal policy says otherwise'], ['new', 'New subscriptions only', 'Existing subscribers stay on v3']]} />
          </Fld>
          <Fld label="Effective" help="Cannot be in the past.">
            <Inp type="datetime-local" ltr value={v.eff} onValue={(x) => set('eff', x)} />
          </Fld>
        </>
      ),
      validate: (v) => (v.values.eff && new Date(v.values.eff).getTime() < Date.now() - 60e3 ? { eff: 'past' } : null),
      impact: ['v3 becomes superseded; history is kept', 'Price increases for renewals follow the separate renewal notice workflow'],
      publicReason: false,
      approval: true,
      mfa: true,
      confirm: 'Publish v4',
    });
}

export function PlanPage() {
  const { t, n } = useI18n();
  const { params } = usePage();
  const archive = useArchive();
  const act = useProvAction();
  const publish = usePlanPublish();
  const [tab, setTab] = useState('sum');
  const [simmed, setSimmed] = useState(false);
  return (
    <ProvPage<PlanDetail> fixture="plans.plan" params={{ id: params.planId }}>
      {(d) => {
        const p = d.plan;
        if (!p) return <Empty title="This admin page does not exist" />;
        return (
          <>
            <MonetizationGate />
            <DetailHeader
              title={p.name}
              id={p.id}
              state={
                <>
                  <St s={p.st} />
                  <Tag label={p.v} raw />
                </>
              }
              actions={
                <>
                  <PBtn label="Edit draft" icon="edit" size="md" onClick={() => void act('plans.edit', p.id, 'Draft v4 opened')} />
                  <PBtn label="Publish new version" variant="primary" size="md" onClick={() => publish(p.name)} />
                  <PBtn label="Archive" variant="ghost" size="md" onClick={() => archive(p)} />
                </>
              }
            />
            <PlanTabs id={p.id} cur="" />
            <LTabs value={tab} onValue={setTab} opts={[['sum', 'Summary'], ['feat', 'Features'], ['quota', 'Quotas'], ['aud', 'Audience'], ['assoc', 'Active associations'], ['rule', 'Rule preview']]} />
            {tab === 'sum' ? (
              <>
                <div className="grid g4">
                  <Kpi label="Published version" value={<Ltr>{p.v}</Ltr>} />
                  <Kpi label="Active subscriptions" value={p.subs == null ? '—' : n(p.subs)} href={`/subscriptions?plan=${p.id}`} />
                  <Kpi label="Price options" value={n(p.prices)} href={`/plans/${p.id}/prices`} />
                  <Kpi label="Add-ons compatible" value={n(3)} />
                </div>
                <PCard title="Summary">
                  <Kv pairs={[['Plan ID', <IdCopy key="i" id={p.id} />], ['Eligible', <span key="e" className="row wrap" style={{ gap: 4 }}>{p.sc.map((s) => <Tag key={s} label={s} />)}</span>], ['Visibility', t(p.vis)], ['Pricing page', p.vis === 'Public' ? <Tag key="p" label="Shown" tone="ok" /> : <Tag key="p" label="Hidden" />], ['Activation', p.vis === 'Admin-only' ? t('Operators only') : t('Self-service when monetization is enabled')]]} />
                </PCard>
              </>
            ) : tab === 'feat' ? (
              <PCard title="Features" flush>
                <Table rows={d.features} cols={[{ k: 'name', l: 'Feature', r: (f) => t(f.name) }, { k: 'key', l: 'Key', r: (f) => <code className="mono" dir="ltr">{f.key}</code> }, { k: 'st', l: 'In plan', r: () => <Tag label="Included" tone="ok" /> }]} />
              </PCard>
            ) : tab === 'quota' ? (
              <PCard title="Quotas">
                <Kv pairs={[['Storage capacity', <Ltr key="s">200 GB</Ltr>], ['Member seats', <Ltr key="m">25</Ltr>], ['Projects', t('Unlimited')], ['Automation rules', <Tag key="a" label="Under development — not sold" tone="warn" />]]} />
              </PCard>
            ) : tab === 'aud' ? (
              <PCard title="Audience">
                <Kv pairs={[['Visibility', t(p.vis)], ['Rules', <Link key="r" href="/plans/eligibility">{t('2 targeting rules')}</Link>]]} />
              </PCard>
            ) : tab === 'assoc' ? (
              <DTable
                title="Active associations"
                nopager
                rows={d.assoc}
                cols={[
                  { k: 'name', l: 'Workspace', r: (w) => <WsLiteCell w={w} /> },
                  { k: 'v', l: 'Plan version', r: () => <Ltr>v3</Ltr> },
                  { k: 'src', l: 'Source', r: (w) => <Tag label={w.src} tone={w.src === 'Complimentary' ? 'ai' : 'info'} /> },
                ]}
                actions={(w) => <GoBtn label="Subscription" href={`/subscriptions/${w.sub}`} variant="ghost" />}
              />
            ) : (
              <PCard title="Rule preview for a target">
                <div className="row wrap" style={{ gap: 10, alignItems: 'flex-end' }}>
                  <Fld label="Workspace reference" style={{ flex: 1 }}>
                    <Inp mono />
                  </Fld>
                  <PBtn label="Preview" onClick={() => setSimmed(true)} />
                </div>
                {simmed ? <Kv pairs={[['Eligible', <Tag key="e" label="Yes" tone="ok" />], ['Visible on pricing page', <Tag key="v" label="Yes" tone="ok" />], ['Current plan', 'Team Pro v3'], ['Effective storage', <Ltr key="s">200 GB + 100 GB add-on = 300 GB</Ltr>]]} /> : null}
              </PCard>
            )}
          </>
        );
      }}
    </ProvPage>
  );
}

function PriceDrawer({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const act = useProvAction();
  const [amount, setAmount] = useState('12.00');
  const [reason, setReason] = useState('');
  return (
    <Dialog
      open
      onClose={onClose}
      title={t('Price option')}
      footer={
        <>
          <Button onClick={onClose}>{t('Cancel')}</Button>
          <PBtn label="Save price option" variant="primary" size="md" disabled={!amount || !reason.trim()} onClick={async () => { await act('plans.price.save', 'price', 'Server confirmed'); onClose(); }} />
        </>
      }
    >
      <Fld label="Currency" help="Fixed per document. No automatic conversion.">
        <Sel raw opts={['EUR', 'USD', 'IRR']} />
      </Fld>
      <Fld label="Amount" req>
        <Inp type="number" ltr value={amount} onValue={setAmount} />
      </Fld>
      <Fld label="Term">
        <Sel opts={['Monthly', 'Yearly', 'One-time', 'Custom term…']} />
      </Fld>
      <Fld label="Type">
        <Sel opts={['Recurring', 'One-time', 'Negotiated']} />
      </Fld>
      <Fld label="Customer override (optional)" opt>
        <Inp mono ph="Workspace reference" />
      </Fld>
      <Fld label="Reason" req>
        <Ta value={reason} onValue={setReason} />
      </Fld>
    </Dialog>
  );
}

export function PlanPricesPage() {
  const { t } = useI18n();
  const { params } = usePage();
  const act = useProvAction();
  const [edit, setEdit] = useState(false);
  return (
    <ProvPage<PlanDetail> fixture="plans.plan" params={{ id: params.planId }} actions={<PBtn label="Add price option" variant="primary" icon="plus" size="md" onClick={() => setEdit(true)} />}>
      {(d) => (
        <>
          <MonetizationGate />
          <PlanTabs id={params.planId} cur="/prices" />
          <DTable
            nopager
            rows={d.prices}
            cols={[
              { k: 'cur', l: 'Currency', r: (x) => <Ltr>{x.cur}</Ltr> },
              { k: 'amt', l: 'Amount', num: true, r: (x) => <Money amount={x.amt} currency={x.cur} /> },
              { k: 'per', l: 'Term', r: (x) => t(x.per) },
              { k: 'ty', l: 'Type', r: (x) => <Tag label={x.ty} tone={x.ty === 'Negotiated' ? 'ai' : ''} /> },
              { k: 'ov', l: 'Customer override', r: (x) => x.ov ?? '—' },
              { k: 'on', l: 'Status', r: (x) => (x.on ? <Tag label="Active" tone="ok" dot /> : <Tag label="Inactive" dot />) },
            ]}
            actions={(x) => (
              <>
                <PBtn label="Edit" onClick={() => setEdit(true)} />
                {x.on ? <PBtn label="Deactivate" variant="ghost" onClick={() => void act('plans.price.deactivate', x.id, 'Price option deactivated · existing subscriptions unchanged')} /> : null}
              </>
            )}
          />
          <PCard title="Price history">
            <Timeline items={d.priceHistory.map((h) => ({ t: h.t, m: <>{h.actor} · <Time iso={h.at} /></> }))} />
          </PCard>
          {edit ? <PriceDrawer onClose={() => setEdit(false)} /> : null}
        </>
      )}
    </ProvPage>
  );
}

export function PlanVersionsPage() {
  const { t, n, date } = useI18n();
  const { params } = usePage();
  const publish = usePlanPublish();
  const pflow = useProvFlow();
  const [simmed, setSimmed] = useState(false);
  return (
    <ProvPage<PlanDetail> fixture="plans.plan" params={{ id: params.planId }}>
      {(d) => (
        <>
          <MonetizationGate />
          <PlanTabs id={params.planId} cur="/versions" />
          <div className="split">
            <div className="col" style={{ gap: 16 }}>
              <PCard title="v3 → v4 (draft)">
                <DiffTable rows={[['Storage capacity', '200 GB', '250 GB'], ['Automation rules', '—', t('Not included (under development)')], ['Audience', 'Public', 'Public'], ['EUR monthly', '€12.00', '€12.00']]} />
                <Kv
                  pairs={[
                    ['Effective date', date(d.versions[0].at, 'd')],
                    ['Rollout cohort', t('New subscriptions only')],
                    ['Impacted subscriptions', <><Ltr>{n(0)}</Ltr> <span className="sub">({t('would be')} <Ltr>{n(5210)}</Ltr> {t('with existing+new')})</span></>],
                  ]}
                />
                {simmed ? <Box tone="info">{t('Simulation finished · read-only, nothing changed')}</Box> : null}
                <div className="row" style={{ gap: 8 }}>
                  <PBtn label="Preview rollout" onClick={() => setSimmed(true)} />
                  <PBtn label="Publish v4" variant="primary" onClick={() => publish(d.plan?.name ?? '')} />
                </div>
              </PCard>
              <PCard title="v2 → v3">
                <DiffTable head={['Field', 'v2', 'v3']} rows={[['Member seats', '15', '25'], ['Advanced reports', '—', t('Included')]]} />
              </PCard>
            </div>
            <div className="col">
              <PCard title="Versions">
                <VersionTimeline versions={d.versions} />
                <PBtn label="Roll back to v2 as v5" variant="ghost" icon="undo" onClick={() => pflow({ title: 'Roll back as new version', op: 'plans.rollback', target: 'v2 → v5', impact: ['History is preserved: v5 copies the values of v2'], publicReason: false, confirm: 'Create rollback version' })} />
              </PCard>
            </div>
          </div>
        </>
      )}
    </ProvPage>
  );
}

interface Addon {
  id: string;
  name: string;
  sc: string[];
  st: string;
  cust: number;
}

function useGrantAddon() {
  const pflow = useProvFlow();
  return (target?: string) =>
    pflow({
      title: 'Grant add-on manually',
      op: 'plans.addon.grant',
      target: target ?? 'Subscription ID',
      initial: { sub: '', src: 'comp' },
      fields: (v, set) => (
        <>
          <Fld label="Subscription ID" req>
            <Inp mono value={v.sub} onValue={(x) => set('sub', x)} />
          </Fld>
          <Fld label="Source" group>
            <RadioCards name="gsrc" value={v.src} onValue={(x) => set('src', x)} opts={[['comp', 'Complimentary', 'Not counted as revenue'], ['ext', 'Paid externally', 'Record the payment separately in Billing']]} />
          </Fld>
        </>
      ),
      validate: (v) => (!v.values.sub ? { sub: 'required' } : null),
      impact: ['Entitlements apply immediately', 'If the base plan already includes it, renewal charges are suppressed but the grant is recorded'],
      publicReason: false,
      confirm: 'Grant add-on',
    });
}

export function AddonsPage() {
  const { t, n } = useI18n();
  const act = useProvAction();
  const grant = useGrantAddon();
  return (
    <ProvPage<Addon[]> fixture="plans.addons" actions={<PBtn label="New add-on" variant="primary" icon="plus" size="md" onClick={() => void act('plans.addon.create', 'new', 'Draft add-on created')} />}>
      {(rows) => (
        <>
          <MonetizationGate />
          <DTable
            nopager
            rows={rows}
            cols={[
              { k: 'name', l: 'Add-on', r: (a) => (<><Link href={`/plans/add-ons/${a.id}`}><b>{t(a.name)}</b></Link><span className="sub"><IdCopy id={a.id} /></span></>) },
              { k: 'sc', l: 'Eligible scopes', r: (a) => (<span className="row wrap" style={{ gap: 4 }}>{a.sc.map((s) => <Tag key={s} label={s} />)}</span>) },
              { k: 'pr', l: 'Prices', r: () => (<><Money amount={5} currency="EUR" /> / {t('month')}</>) },
              { k: 'st', l: 'Status', r: (a) => <St s={a.st === 'available' ? 'published' : a.st} /> },
              { k: 'cust', l: 'Customers', num: true, r: (a) => <Ltr>{n(a.cust)}</Ltr> },
            ]}
            actions={(a) => (
              <>
                <GoBtn label="Open" href={`/plans/add-ons/${a.id}`} />
                <PBtn label="Grant" variant="ghost" onClick={() => grant()} />
                <PBtn label="Archive" variant="ghost" onClick={() => void act('plans.addon.archive', a.id, 'Archived')} />
              </>
            )}
          />
          <PCard title="Overlap preview">
            <Kv pairs={[['Base plan', 'Team Pro v3 (includes Advanced reports)'], ['Add-on', t('Advanced reports')], ['Result', <Tag key="r" label="Overlap: future renewal charge suppressed" tone="warn" />], ['Record', t('Add-on grant is kept for history')]]} />
          </PCard>
        </>
      )}
    </ProvPage>
  );
}

export function AddonPage() {
  const { t, n } = useI18n();
  const { params } = usePage();
  const act = useProvAction();
  const grant = useGrantAddon();
  const pflow = useProvFlow();
  return (
    <ProvPage<{ addon: Addon | null; grants: Array<WsLite & { q: number; src: string; overlap: boolean }>; versions: PolicyVersion[] }> fixture="plans.addon" params={{ id: params.addOnId }}>
      {(d) => {
        const a = d.addon;
        if (!a) return <Empty title="This admin page does not exist" />;
        return (
          <>
            <MonetizationGate />
            <DetailHeader
              title={t(a.name)}
              id={a.id}
              state={<St s={a.st === 'available' ? 'published' : a.st} />}
              actions={
                <>
                  <PBtn label="Edit draft" size="md" onClick={() => void act('plans.addon.edit', a.id)} />
                  <PBtn label="Publish" variant="primary" size="md" onClick={() => pflow({ title: 'Publish new version', op: 'plans.addon.publish', target: a.name, impact: ['Published versions are immutable. Rollback creates a new version.'], publicReason: false, confirm: 'Publish' })} />
                  <PBtn label="Grant manually" size="md" onClick={() => grant(a.name)} />
                </>
              }
            />
            <div className="grid g2">
              <PCard title="Entitlement bundle">
                <Kv pairs={[['Adds', <Ltr key="a">+100 GB storage</Ltr>], ['Stacks', t('Up to 5 per Workspace')], ['Eligible', <span key="e" className="row wrap" style={{ gap: 4 }}>{a.sc.map((s) => <Tag key={s} label={s} />)}</span>], ['When base plan changes', t('Kept; re-checked for overlap. Never canceled unconditionally.')]]} />
              </PCard>
              <PCard title="Price options">
                <Kv pairs={[['EUR', <><Money amount={5} currency="EUR" /> / {t('month')}</>], ['USD', <><Money amount={6} currency="USD" /> / {t('month')}</>], ['IRR', <><Money amount={1900000} currency="IRR" /> / {t('month')}</>]]} />
              </PCard>
            </div>
            <DTable
              title="Active grants"
              nopager
              rows={d.grants}
              cols={[
                { k: 'name', l: 'Workspace', r: (w) => <WsLiteCell w={w} /> },
                { k: 'q', l: 'Quantity', num: true, r: (w) => <Ltr>{n(w.q)}</Ltr> },
                { k: 'src', l: 'Source', r: (w) => <Tag label={w.src} tone={w.src === 'Complimentary' ? 'ai' : 'info'} /> },
                { k: 'ov', l: 'Overlap', r: (w) => (w.overlap ? <Tag label="Overlaps base plan" tone="warn" /> : '—') },
              ]}
            />
            <PCard title="History">
              <VersionTimeline versions={d.versions} />
            </PCard>
          </>
        );
      }}
    </ProvPage>
  );
}

export function FeaturesPage() {
  const { t } = useI18n();
  const [edit, setEdit] = useState(false);
  const act = useProvAction();
  return (
    <ProvPage<Feature[]> fixture="plans.features">
      {(rows) => (
        <>
          <MonetizationGate />
          <Filtered rows={rows} keys={['st']} search={['key', 'name']}>
            {(f) => (
              <DTable
                nopager
                rows={f.rows}
                filtered={f.filtered}
                onClear={f.reset}
                filters={[
                  { t: 'search', k: 'search', ph: 'Feature key' },
                  { k: 'st', l: 'State', o: [['available', 'Available'], ['dev', 'Under development']] },
                ]}
                cols={[
                  { k: 'key', l: 'Key', r: (x) => <code className="mono" dir="ltr">{x.key}</code> },
                  { k: 'name', l: 'Name', r: (x) => t(x.name) },
                  { k: 'mod', l: 'Module', r: (x) => t(x.mod) },
                  { k: 'unit', l: 'Quota dimension', r: (x) => (x.unit ? <Ltr>{x.unit}</Ltr> : '—') },
                  { k: 'st', l: 'State', r: (x) => (x.st === 'available' ? <Tag label="Available" tone="ok" /> : <Tag label="Under development" tone="warn" />) },
                  { k: 'sl', l: 'Safety limit', r: (x) => (x.unit === 'GB' ? <Ltr>2 TB</Ltr> : x.unit === 'seats' ? <Ltr>5,000</Ltr> : '—') },
                ]}
                actions={() => <PBtn label="Edit descriptor" onClick={() => setEdit(true)} />}
              />
            )}
          </Filtered>
          <Box tone="info">{t('New features need code. This catalog cannot create runtime feature definitions.')}</Box>
          <Dialog
            open={edit}
            onClose={() => setEdit(false)}
            title={t('Edit feature descriptor')}
            footer={
              <>
                <Button onClick={() => setEdit(false)}>{t('Cancel')}</Button>
                <PBtn label="Save" variant="primary" size="md" onClick={async () => { await act('plans.feature.descriptor', 'reports.advanced', 'Server confirmed'); setEdit(false); }} />
              </>
            }
          >
            <Fld label="Display name (EN)">
              <Inp defaultValue="Advanced reports" />
            </Fld>
            <Fld label="Display name (FA)">
              <Inp defaultValue="گزارش‌های پیشرفته" dir="rtl" />
            </Fld>
            <Fld label="Description">
              <Ta rows={2} defaultValue="Charts and exports for Workspace activity." />
            </Fld>
            <Box tone="info">{t('Key, module and quota dimension are defined in code and are read-only.')}</Box>
          </Dialog>
        </>
      )}
    </ProvPage>
  );
}

export function EligibilityPage() {
  const { t, n } = useI18n();
  const act = useProvAction();
  const [simmed, setSimmed] = useState(false);
  return (
    <ProvPage<{ rules: Array<{ id: string; p: string; v: string; r: string; c: number }>; preview: Array<{ id: string; p: string; e: boolean; vis: boolean }> }> fixture="plans.eligibility" actions={<PBtn label="New rule" variant="primary" icon="plus" size="md" onClick={() => void act('plans.rule.create', 'new', 'Draft rule created')} />}>
      {(d) => (
        <>
          <MonetizationGate />
          <DTable
            nopager
            rows={d.rules}
            cols={[
              { k: 'p', l: 'Plan', r: (x) => <b>{x.p}</b> },
              { k: 'v', l: 'Visibility', r: (x) => <Tag label={x.v} /> },
              { k: 'r', l: 'Rule', r: (x) => t(x.r) },
              { k: 'c', l: 'Eligible now', num: true, r: (x) => <Ltr>{n(x.c)}</Ltr> },
            ]}
            actions={(x) => <PBtn label="Edit" onClick={() => void act('plans.rule.edit', x.id)} />}
          />
          <PCard title="Eligibility preview">
            <div className="row wrap" style={{ gap: 10, alignItems: 'flex-end' }}>
              <Fld label="User or Workspace" style={{ flex: 1 }}>
                <Inp mono />
              </Fld>
              <PBtn label="Preview" onClick={() => setSimmed(true)} />
            </div>
            {simmed ? (
              <Table
                rows={d.preview}
                cols={[
                  { k: 'p', l: 'Plan', r: (x) => x.p },
                  { k: 'e', l: 'Eligible', r: (x) => (x.e ? <Tag label="Yes" tone="ok" /> : <Tag label="No" />) },
                  { k: 'vis', l: 'Sees price', r: (x) => (x.vis ? <Tag label="Yes" tone="ok" /> : <Tag label="Hidden" />) },
                ]}
              />
            ) : null}
          </PCard>
        </>
      )}
    </ProvPage>
  );
}

/* ======================= 17 Subscriptions ======================= */
interface Sub {
  id: string;
  ws: WsLite;
  plan: string;
  planId: string;
  v: string;
  st: string;
  start: string;
  end: string;
  ren: string;
  src: string;
  srcKey: string;
  addons: number;
  cur: string;
  price: number;
}

export function SubscriptionsPage() {
  const { t, n } = useI18n();
  return (
    <ProvPage<Sub[]> fixture="subs.list" actions={<GoBtn label="Manual grant" href="/subscriptions/grant" variant="primary" icon="plus" size="md" />}>
      {(rows) => (
        <>
          <MonetizationGate />
          <Filtered rows={rows} keys={['st', 'planId', 'srcKey']} search={['id', 'plan']}>
            {(f) => (
              <DTable
                rows={f.rows}
                total={f.rows.length}
                filtered={f.filtered}
                onClear={f.reset}
                filters={[
                  { t: 'search', k: 'search', ph: 'Workspace, user or subscription ID' },
                  { k: 'st', l: 'Status', o: ['active', 'scheduled', 'paused', 'canceled', 'expired'].map((x) => [x, x.charAt(0).toUpperCase() + x.slice(1)] as [string, string]) },
                  { k: 'planId', l: 'Plan', o: [['pln_team', 'Team Pro'], ['pln_company', 'Company Plus']] },
                  { k: 'srcKey', l: 'Source', o: [['comp', 'Complimentary'], ['ext', 'Paid · external']] },
                ]}
                cols={[
                  { k: 'id', l: 'Subscription', r: (s) => <IdCopy id={s.id} href={`/subscriptions/${s.id}`} /> },
                  { k: 'ws', l: 'Scope', r: (s) => <WsLiteCell w={s.ws} /> },
                  { k: 'plan', l: 'Base plan', r: (s) => (<>{s.plan} <span className="sub">{s.v}</span></>) },
                  { k: 'st', l: 'Status', r: (s) => <St s={s.st} /> },
                  { k: 'per', l: 'Current period', r: (s) => (<><Time iso={s.start} mode="d" /> → <Time iso={s.end} mode="d" /></>) },
                  { k: 'ren', l: 'Renewal', r: (s) => t(s.ren) },
                  { k: 'src', l: 'Source', r: (s) => <Tag label={s.src} tone={s.src === 'Complimentary' ? 'ai' : 'info'} /> },
                  { k: 'addons', l: 'Add-ons', num: true, r: (s) => <Ltr>{n(s.addons)}</Ltr> },
                ]}
                actions={(s) => <GoBtn label="Open" href={`/subscriptions/${s.id}`} />}
              />
            )}
          </Filtered>
        </>
      )}
    </ProvPage>
  );
}

export function GrantPage() {
  const { t } = useI18n();
  const pflow = useProvFlow();
  const [src, setSrc] = useState('ext');
  const [end, setEnd] = useState('date');
  const [reason, setReason] = useState('');
  return (
    <ProvPage<{ plans: Plan[]; target: WsLite }> fixture="subs.grant">
      {(d) => (
        <>
          <MonetizationGate />
          <div className="split">
            <div className="col" style={{ gap: 16 }}>
              <PCard title="Recipient">
                <div className="row wrap" style={{ gap: 10, alignItems: 'flex-end' }}>
                  <Fld label="Scope type" style={{ maxWidth: 180 }}>
                    <Sel opts={[['team', 'Team'], ['company', 'Company'], ['personal', 'Personal (user)']]} />
                  </Fld>
                  <Fld label="Reference" style={{ flex: 1 }}>
                    <Inp mono defaultValue={d.target.id} />
                  </Fld>
                </div>
                <Kv pairs={[['Resolved', <WsLiteCell key="r" w={d.target} />], ['Current base plan', <Tag key="c" label="None (Free entitlements)" />], ['Conflict', <Tag key="x" label="No active base plan — OK" tone="ok" />]]} />
              </PCard>
              <PCard title="Plan & price">
                <Fld label="Plan">
                  <Sel raw opts={d.plans.map((p) => [p.id, `${p.name} · ${p.v}`] as [string, string])} />
                </Fld>
                <Fld label="Price option">
                  <Sel raw opts={[['m', '€12.00 / month (EUR)'], ['y', '€120.00 / year (EUR)'], ['n', t('Negotiated…')]]} />
                </Fld>
                <Fld label="Source" group>
                  <RadioCards name="gs" value={src} onValue={setSrc} opts={[['ext', 'Paid externally', 'Record the payment in Billing › Payments'], ['comp', 'Complimentary (gift)', 'Never counted as revenue']]} />
                </Fld>
              </PCard>
              <PCard title="Term">
                <div className="row wrap" style={{ gap: 10 }}>
                  <Fld label="Start" style={{ flex: 1 }}>
                    <Sel opts={[['now', 'Now'], ['future', 'Future date…']]} />
                  </Fld>
                  <Fld label="End" style={{ flex: 1 }}>
                    <Sel opts={[['date', 'On date'], ['never', 'Never (until revoked)']]} value={end} onValue={setEnd} />
                  </Fld>
                  {end === 'date' ? (
                    <Fld label="End date" style={{ flex: 1 }}>
                      <Inp type="date" ltr />
                    </Fld>
                  ) : null}
                </div>
                <Fld label="Renewal mode" help="Automatic renewal cannot be selected while monetization is off.">
                  <select className="in" defaultValue="manual">
                    <option value="manual">{t('Manual renewal')}</option>
                    <option value="none">{t('No renewal')}</option>
                    <option value="auto" disabled>
                      {t('Automatic (disabled until commercial activation)')}
                    </option>
                  </select>
                </Fld>
                <Fld label="Reason" req>
                  <Ta value={reason} onValue={setReason} />
                </Fld>
              </PCard>
            </div>
            <div className="col" style={{ gap: 16 }}>
              <PCard title="Resolved entitlements preview">
                <Kv pairs={[['Storage', <Ltr key="s">10 GB → 200 GB</Ltr>], ['Seats', <Ltr key="t">5 → 25</Ltr>], ['Advanced reports', <Tag key="a" label="Granted" tone="ok" />]]} />
                <Checklist items={[[true, 'One active base plan per scope'], [src === 'comp' ? true : 'w', src === 'comp' ? 'Gift: excluded from revenue' : 'External payment must be recorded separately'], [true, 'No automatic payment collection']]} />
                <PBtn
                  label="Grant subscription"
                  variant="primary"
                  size="md"
                  disabled={!reason.trim()}
                  onClick={() => pflow({ title: 'Confirm manual grant', op: 'subs.grant', target: `${d.target.title} · Team Pro v3`, impact: ['Entitlements apply from the start date', src === 'comp' ? 'Grant is recorded as complimentary' : 'Grant is recorded as paid externally'], approval: true, publicReason: false, confirm: 'Submit grant' })}
                />
                {src === 'ext' ? <GoBtn label="Record external payment" href="/billing/payments" variant="ghost" /> : null}
              </PCard>
            </div>
          </div>
        </>
      )}
    </ProvPage>
  );
}

interface SubDetail {
  sub: Sub | null;
  invoices: Array<{ id: string; amount: number; cur: string; status: string }>;
  credit: { amount: number; cur: string };
  history: Array<{ t: string; tone: string; internal: boolean; actor: string; at: string }>;
  overrides: Array<{ id: string; d: string; v: string; life: string; why: string }>;
}

function SubTabs({ id, cur }: { id: string; cur: string }) {
  const { t } = useI18n();
  return (
    <nav className="tabs">
      {(
        [
          ['', 'Summary'],
          ['/change', 'Change plan'],
          ['/overrides', 'Custom entitlements'],
          ['/history', 'History'],
        ] as const
      ).map(([s, l]) => (
        <Link key={s} href={`/subscriptions/${id}${s}`} aria-selected={cur === s} role="tab">
          {t(l)}
        </Link>
      ))}
    </nav>
  );
}

/** Pause requires an explicit expiry-clock choice with the forecast end date (spec "Pause UX"). */
function useSubActions(s: Sub) {
  const pflow = useProvFlow();
  const { t, date } = useI18n();
  const target = `${s.plan} · ${s.ws.title}`;
  const end = new Date(s.end).getTime();
  return {
    pause: () =>
      pflow({
        title: 'Pause subscription',
        op: 'subs.pause',
        targetId: s.id,
        target,
        initial: { clk: '' },
        fields: (v, set, errors) => (
          <>
            <Fld label="Expiry clock (required choice)" group err={errors.clk ? 'Choose how the expiry clock behaves during the pause' : null}>
              <RadioCards name="clk" value={v.clk} onValue={(x) => set('clk', x)} opts={[['freeze', 'Freeze expiry clock', 'Paused days are added to the end date'], ['cont', 'Continue expiry clock', 'End date stays the same']]} />
            </Fld>
            <Kv pairs={[['Current end', date(s.end, 'd')], ['Forecast end if paused 14 days', v.clk === 'freeze' ? date(new Date(end + 14 * 86400e3).toISOString(), 'd') : v.clk === 'cont' ? date(s.end, 'd') : '—']]} />
          </>
        ),
        validate: (v) => (!v.values.clk ? { clk: 'required' } : null),
        impact: ['Paid features become read-only during pause', 'Add-on charges are handled separately from the base plan', 'Resume keeps the full audit history'],
        confirm: 'Pause',
      }),
    resume: () => pflow({ title: 'Resume subscription', op: 'subs.resume', targetId: s.id, target, impact: ['Entitlements return immediately'], confirm: 'Resume' }),
    renew: () => pflow({ title: 'Renew manually', op: 'subs.renew', targetId: s.id, target: `${s.plan} ${s.v} · 1 month`, impact: ['A new term starts at the current end date', 'An invoice draft is created; nothing is charged automatically'], publicReason: false, confirm: 'Renew' }),
    cancel: () =>
      pflow({
        title: 'Cancel subscription',
        op: 'subs.cancel',
        targetId: s.id,
        target,
        initial: { ce: 'end' },
        fields: (v, set) => (
          <Fld label="Effective" group>
            <RadioCards name="ce" value={v.ce} onValue={(x) => set('ce', x)} opts={[['end', 'At end of term', 'Keeps access until the current period ends'], ['now', 'Immediately', 'Access to paid features ends now; no data is deleted']]} />
          </Fld>
        ),
        impact: ['No data is deleted; the Workspace becomes read-only for paid features after the effective date'],
        confirm: 'Cancel subscription',
        danger: true,
      }),
    revoke: () => pflow({ title: 'Revoke subscription', op: 'subs.revoke', targetId: s.id, target, impact: ['Ends the subscription now for policy reasons', 'Any refund is recorded separately in Billing'], mfa: true, confirm: 'Revoke', danger: true }),
    t,
  };
}

function SubHeader({ s }: { s: Sub }) {
  const a = useSubActions(s);
  return (
    <DetailHeader
      title={`${s.plan} · ${s.ws.title}`}
      id={s.id}
      state={
        <>
          <St s={s.st} />
          <Tag label={s.src} tone={s.src === 'Complimentary' ? 'ai' : 'info'} />
        </>
      }
      actions={
        <>
          <PBtn label="Renew" size="md" onClick={a.renew} />
          {s.st === 'paused' ? <PBtn label="Resume" size="md" onClick={a.resume} /> : <PBtn label="Pause" size="md" onClick={a.pause} />}
          <GoBtn label="Change plan" href={`/subscriptions/${s.id}/change`} size="md" />
          <PBtn label="Cancel" variant="danger" size="md" onClick={a.cancel} />
          <PBtn label="Revoke" variant="ghost" size="md" onClick={a.revoke} />
        </>
      }
    />
  );
}

export function SubscriptionPage() {
  const { t, n, date } = useI18n();
  const { params } = usePage();
  return (
    <ProvPage<SubDetail>
      fixture="subs.sub"
      params={{ id: params.subscriptionId }}
      title={
        <>
          {t('Subscription')} <span dir="ltr">{params.subscriptionId}</span>
        </>
      }
    >
      {(d) => {
        const s = d.sub;
        if (!s) return <Empty title="This admin page does not exist" />;
        return (
          <>
            <MonetizationGate />
            <SubHeader s={s} />
            {s.st === 'expired' ? <Box tone="warning">{t('Expired: the Workspace is read-only for paid features. No data was deleted.')}</Box> : null}
            <SubTabs id={s.id} cur="" />
            <div className="grid g4">
              <Kpi label="Current period ends" value={date(s.end, 'd')} />
              <Kpi label="Plan version" value={<Ltr>{s.v}</Ltr>} href={`/plans/${s.planId}`} />
              <Kpi label="Price origin" value={<Money amount={s.price} currency={s.cur} />} def="Monthly · price option prc_0" />
              <Kpi label="Add-ons" value={n(s.addons)} href="/plans/add-ons" />
            </div>
            <div className="grid g2">
              <PCard title="Current entitlements">
                <Kv pairs={[['Storage', <Ltr key="s">200 GB + 100 GB (add-on) = 300 GB</Ltr>], ['Seats', <Ltr key="t">25</Ltr>], ['Advanced reports', <Tag key="a" label="Included" tone="ok" />], ['Admin cap', <Link key="c" href={`/subscriptions/${s.id}/overrides`}>{t('1 override active')}</Link>]]} />
              </PCard>
              <PCard title="Payments & invoices">
                <div className="col" style={{ gap: 8 }}>
                  {d.invoices.map((v, i) => (
                    <span key={v.id} style={{ display: 'contents' }}>
                      {i ? <hr className="hr" /> : null}
                      <Link className="row" href={`/billing/invoices/${v.id}`} style={{ gap: 10, color: 'inherit' }}>
                        <code className="mono" dir="ltr">{v.id}</code>
                        <span className="f1" />
                        <Money amount={v.amount} currency={v.cur} />
                        <St s={v.status} />
                      </Link>
                    </span>
                  ))}
                </div>
                <Link href="/billing/credits">
                  {t('Credit balance')}: <Money amount={d.credit.amount} currency={d.credit.cur} />
                </Link>
              </PCard>
              <PCard title="Timeline">
                <Timeline items={[{ t: 'Granted (paid externally)', tone: 'ok', m: <Time iso={s.start} /> }, { t: 'Add-on Storage +100 GB' }, { t: 'Expiry notice sent (30 days)', tone: 'info' }]} />
              </PCard>
              <PCard title="Notifications">
                <Kv pairs={[['Expiry notices', t('30, 7 and 1 days before end')], ['Recipient', t('Workspace owner')]]} />
              </PCard>
            </div>
          </>
        );
      }}
    </ProvPage>
  );
}

export function SubscriptionChangePage() {
  const { t, money } = useI18n();
  const { params } = usePage();
  const pflow = useProvFlow();
  const [tm, setTm] = useState('credit');
  const [agreed, setAgreed] = useState(false);
  const rows = [
    ['Credit: unused Team Pro (18 of 30 days)', tm === 'credit' ? -7.2 : 0],
    ['New invoice draft: Company Plus (pro-rated)', tm === 'end' ? 0 : 23.4],
    ['Storage add-on overlap (included in Company Plus)', 0],
  ].map((x, i) => ({ id: String(i), l: x[0] as string, a: x[1] as number }));
  return (
    <ProvPage<SubDetail> fixture="subs.sub" params={{ id: params.subscriptionId }} crumbs={[[<span key="c" dir="ltr">{params.subscriptionId}</span>, `/subscriptions/${params.subscriptionId}`]]}>
      {(d) => (
        <>
          <MonetizationGate />
          <SubTabs id={params.subscriptionId} cur="/change" />
          <Steps list={['Target plan', 'Timing & credit', 'Impact', 'Confirm']} cur={2} />
          <div className="split">
            <div className="col" style={{ gap: 16 }}>
              <PCard title="Current vs target">
                <DiffTable head={['Field', 'Current', 'Target']} rows={[['Plan', `${d.sub?.plan ?? 'Team Pro'} ${d.sub?.v ?? 'v3'}`, 'Company Plus v2'], ['Price', '€12.00 / month', '€39.00 / month'], ['Storage', '200 GB', '1 TB'], ['Seats', '25', '100']]} />
              </PCard>
              <PCard title="Timing">
                <RadioCards name="tm" value={tm} onValue={setTm} opts={[['credit', 'Immediately, with credit for unused time', 'Unused 18 days credited'], ['nocredit', 'Immediately, no credit', 'No adjustment'], ['end', 'At end of term', 'Scheduled; current plan continues until then']]} />
              </PCard>
              <PCard title="Ledger preview">
                <Table rows={rows} cols={[{ k: 'l', l: 'Entry', r: (x) => t(x.l) }, { k: 'a', l: 'Amount', num: true, r: (x) => <Ltr>{money(x.a, 'EUR')}</Ltr> }]} />
                <span className="sub">{t('Estimate. Final amounts come from the server preview. Overlapping add-on stops renewing; its record is kept.')}</span>
              </PCard>
            </div>
            <div className="col" style={{ gap: 16 }}>
              <PCard title="Impact">
                <Checklist items={[[true, 'Quotas increase; nothing becomes read-only'], ['w', 'Storage +100 GB add-on overlaps: renewal suppressed'], [true, 'Existing v3 price policy respected'], [true, 'Submitted idempotently — no double billing']]} />
              </PCard>
              <PCard title="Confirm">
                <Chk label="The customer agreed to this change (reference in reason)" on={agreed} onToggle={setAgreed} />
                <PBtn label={tm === 'end' ? 'Schedule change' : 'Change plan now'} variant="primary" size="md" disabled={!agreed} onClick={() => pflow({ title: 'Confirm plan change', op: tm === 'end' ? 'subs.change.schedule' : 'subs.change', targetId: params.subscriptionId, target: `${params.subscriptionId} · Team Pro v3 → Company Plus v2`, impact: ['Ledger adjustments are posted in one transaction', 'Customer is notified'], publicReason: false, confirm: 'Confirm change' })} />
              </PCard>
            </div>
          </div>
        </>
      )}
    </ProvPage>
  );
}

export function SubscriptionOverridesPage() {
  const { t } = useI18n();
  const { params } = usePage();
  const act = useProvAction();
  const [edit, setEdit] = useState(false);
  const [type, setType] = useState('add');
  const [reason, setReason] = useState('');
  return (
    <ProvPage<SubDetail> fixture="subs.sub" params={{ id: params.subscriptionId }} crumbs={[[<span key="c" dir="ltr">{params.subscriptionId}</span>, `/subscriptions/${params.subscriptionId}`]]} actions={<PBtn label="New override" variant="primary" icon="plus" size="md" onClick={() => setEdit(true)} />}>
      {(d) => (
        <>
          <MonetizationGate />
          <SubTabs id={params.subscriptionId} cur="/overrides" />
          <PCard title="Effective access" flush>
            <Table
              rows={[['Storage (GB)', '200', '+100', '+50', '300 (cap)', '300'], ['Seats', '25', '—', '+5', '—', '30'], ['Automation rules', '—', '—', '—', '—', t('Not available')]].map((x, i) => ({ id: String(i), d: x[0], b: x[1], a: x[2], o: x[3], c: x[4], e: x[5] }))}
              cols={[
                { k: 'd', l: 'Dimension', r: (x) => t(x.d) },
                { k: 'b', l: 'Base plan', num: true, r: (x) => <Ltr>{x.b}</Ltr> },
                { k: 'a', l: 'Add-ons', num: true, r: (x) => <Ltr>{x.a}</Ltr> },
                { k: 'o', l: 'Override', num: true, r: (x) => <Ltr>{x.o}</Ltr> },
                { k: 'c', l: 'Admin cap', num: true, r: (x) => <Ltr>{x.c}</Ltr> },
                { k: 'e', l: 'Effective', num: true, r: (x) => <b><Ltr>{x.e}</Ltr></b> },
              ]}
            />
          </PCard>
          <DTable
            title="Overrides"
            nopager
            rows={d.overrides}
            cols={[
              { k: 'd', l: 'Dimension', r: (x) => t(x.d) },
              { k: 'v', l: 'Value', r: (x) => <Ltr>{x.v}</Ltr> },
              { k: 'life', l: 'Lifetime', r: (x) => t(x.life) },
              { k: 'why', l: 'Reason', r: (x) => t(x.why) },
            ]}
            actions={(x) => (
              <>
                <PBtn label="Edit" onClick={() => setEdit(true)} />
                <PBtn label="Revoke" variant="danger" onClick={() => void act('subs.override.revoke', x.id, 'Override revoked')} />
              </>
            )}
          />
          <Dialog
            open={edit}
            onClose={() => setEdit(false)}
            title={t('Custom entitlement')}
            footer={
              <>
                <Button onClick={() => setEdit(false)}>{t('Cancel')}</Button>
                <PBtn label="Save override" variant="primary" size="md" disabled={!reason.trim()} onClick={async () => { await act('subs.override.save', params.subscriptionId, 'Server confirmed'); setEdit(false); }} />
              </>
            }
          >
            <Fld label="Dimension">
              <Sel opts={['Storage (GB)', 'Seats', 'Projects']} />
            </Fld>
            <Fld label="Type" group>
              <RadioCards name="ot" value={type} onValue={setType} opts={[['add', 'Additive allowance'], ['cap', 'Admin final cap (takes precedence)']]} />
            </Fld>
            <Fld label="Value">
              <Inp type="number" defaultValue={50} ltr />
            </Fld>
            <Fld label="Lifetime">
              <Sel opts={['Until end of term', 'Until date…', 'Never expires']} />
            </Fld>
            <Fld label="Reason" req>
              <Ta value={reason} onValue={setReason} />
            </Fld>
            <PCard title="Effective preview">
              <Kv pairs={[['Storage', <Ltr key="s">300 → 350 GB (cap 300 applies → 300 GB)</Ltr>]]} />
            </PCard>
          </Dialog>
        </>
      )}
    </ProvPage>
  );
}

export function SubscriptionHistoryPage() {
  const { t } = useI18n();
  const { params } = usePage();
  const [cust, setCust] = useState(false);
  return (
    <ProvPage<SubDetail> fixture="subs.sub" params={{ id: params.subscriptionId }} crumbs={[[<span key="c" dir="ltr">{params.subscriptionId}</span>, `/subscriptions/${params.subscriptionId}`]]}>
      {(d) => (
        <>
          <MonetizationGate />
          <SubTabs id={params.subscriptionId} cur="/history" />
          <div className="row" style={{ gap: 8 }}>
            <Sw label="Preview as customer sees it" on={cust} onToggle={setCust} />
          </div>
          <PCard>
            <Timeline
              items={d.history
                .filter((e) => !cust || !e.internal)
                .map((e) => ({ t: e.t, tone: e.tone as 'ok' | 'warn' | 'info' | '', m: <>{e.actor} · <Time iso={e.at} /> · {t(e.internal ? 'Internal' : 'User-visible')}</> }))}
            />
          </PCard>
          <span className="sub">{t('History cannot be edited. Dates shown in Asia/Tehran; stored in UTC.')}</span>
        </>
      )}
    </ProvPage>
  );
}

export function SubscriptionPoliciesPage() {
  const { t, n } = useI18n();
  return (
    <ProvPage<{ versions: PolicyVersion[] }> fixture="subs.policies">
      {(d) => (
        <>
          <MonetizationGate />
          <PolicyEditor
            name="Renewal policy"
            op="subs.policy"
            base="v2"
            versions={d.versions}
            body={
              <PCard title="Policy (draft v3)">
                <Fld label="Default renewal mode">
                  <select className="in" defaultValue="manual">
                    <option value="manual">{t('Manual')}</option>
                    <option value="none">{t('None')}</option>
                    <option value="auto" disabled>
                      {t('Automatic — locked until commercial activation')}
                    </option>
                  </select>
                </Fld>
                <div className="row wrap" style={{ gap: 10 }}>
                  <Fld label="Payment retry attempts" style={{ flex: 1 }}>
                    <Inp type="number" defaultValue={3} ltr />
                  </Fld>
                  <Fld label="Retry interval (days)" style={{ flex: 1 }}>
                    <Inp type="number" defaultValue={3} ltr />
                  </Fld>
                </div>
                <div className="row wrap" style={{ gap: 10 }}>
                  <Fld label="Grace period (days)" style={{ flex: 1 }}>
                    <Inp type="number" defaultValue={7} ltr />
                  </Fld>
                  <Fld label="Then read-only for (days)" style={{ flex: 1 }}>
                    <Inp type="number" defaultValue={30} ltr />
                  </Fld>
                </div>
                <Fld label="Expiry notices (days before)">
                  <Inp defaultValue="30, 7, 1" ltr />
                </Fld>
                <Fld label="Notice rate limit">
                  <Sel opts={['Max 1 per day per Workspace']} />
                </Fld>
                <Box tone="warning">{t('Retries and fees are dormant: no automatic charge runs until the owner activates commerce.')}</Box>
              </PCard>
            }
            impact={<Kv pairs={[['Subscriptions entering grace under v3', <Ltr key="g">{n(14)}</Ltr>], ['Moving to read-only', <Ltr key="r">{n(3)}</Ltr>]]} />}
          />
        </>
      )}
    </ProvPage>
  );
}
