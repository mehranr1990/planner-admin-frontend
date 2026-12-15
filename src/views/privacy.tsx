'use client';
/** 08 Privacy & Retention (P2) — no approved contract in the committed snapshot (G-13). */
import { useState } from 'react';
import { Button } from '@/components/og';
import { HBars } from '@/components/admin/charts';
import { DetailHeader } from '@/components/admin/detail';
import { Fld, Inp, RadioCards, Sel } from '@/components/admin/forms';
import { Dialog } from '@/components/admin/overlay';
import { GoBtn, usePage } from '@/components/admin/page';
import { Bar, Box, Checklist, IdCopy, Kpis, Kv, Ltr, PCard, Person, St, Tag, Time, Timeline } from '@/components/admin/primitives';
import { DTable, Table } from '@/components/admin/table';
import { useI18n } from '@/core/prefs';
import { PersonalRetentionPolicyCard } from './personal-retention';
import { PBtn, PolicyEditor, ProvPage, useFilteredRows, useProvAction, useProvFlow, type PolicyVersion } from './prov';

interface Prq {
  id: string;
  kind: 'export' | 'delete';
  subject: string;
  subjectName: string;
  subjectEmail: string;
  ws: string | null;
  stage: string;
  created: string;
  due: string;
  retry: number;
  rv: string | null;
  blocker?: string | null;
  scopes?: Array<{ id: string; s: string; ty: string; res: string; b: string }>;
}

const STAGE_TONE: Record<string, '' | 'ok' | 'warn' | 'dng' | 'info'> = { submitted: 'info', 'in review': 'warn', approved: 'ok', processing: 'info', completed: 'ok', failed: 'dng', pending: 'warn', canceled: '' };
function StageTag({ s }: { s: string }) {
  return <Tag label={s.charAt(0).toUpperCase() + s.slice(1)} tone={STAGE_TONE[s] ?? ''} dot />;
}

function NewRequestDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const pflow = useProvFlow();
  const [kind, setKind] = useState('export');
  const [subject, setSubject] = useState('');
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('New privacy request')}
      footer={
        <>
          <Button onClick={onClose}>{t('Cancel')}</Button>
          <PBtn
            label="Create request"
            variant="primary"
            size="md"
            disabled={!subject.trim()}
            onClick={() => {
              onClose();
              pflow({ title: 'New privacy request', op: kind === 'delete' ? 'privacy.deletions.start' : 'privacy.exports.request', target: <Ltr>{subject}</Ltr>, impact: [kind === 'delete' ? 'Deletion cannot start while the subject owns shared Workspaces — handover first' : 'Processing starts as a background job'], publicReason: false, mfa: kind === 'delete', approval: kind === 'delete', confirm: 'Create request' });
            }}
          />
        </>
      }
    >
      <Fld label="Kind" group>
        <RadioCards
          name="pk"
          value={kind}
          onValue={setKind}
          opts={[
            ['export', 'Data export', 'Portable copy of the subject’s own data'],
            ['delete', 'Deletion', 'Account, Team or Company deletion with recovery window'],
          ]}
        />
      </Fld>
      <Fld label="Subject" req>
        <Inp ph="User ID or email" ltr value={subject} onValue={setSubject} />
      </Fld>
      <Fld label="Scope">
        <Sel opts={[['acct', 'Account (personal data)'], ['ws', 'Workspace I own']]} />
      </Fld>
      <Fld label="Authorization evidence" group>
        <div className="row" style={{ gap: 8 }}>
          <PBtn label="Attach file" icon="upload" />
          <span className="sub">{t('PDF, PNG · max 10 MB')}</span>
        </div>
      </Fld>
    </Dialog>
  );
}

interface PrivacyOverview {
  exportOpen: number;
  deleteOpen: number;
  oldestDays: number;
  failed: number;
  byState: Array<[string, number]>;
  tombstones: number;
  lastCheck: string;
}

export function PrivacyOverviewPage() {
  const { t, n } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <ProvPage<PrivacyOverview> fixture="privacy.overview" actions={<PBtn label="New privacy request" variant="primary" icon="plus" size="md" onClick={() => setOpen(true)} />}>
      {(d) => (
        <>
          <Kpis
            items={[
              { icon: 'download', label: 'Export requests open', value: n(d.exportOpen), href: '/privacy/requests?kind=export' },
              { icon: 'trash', label: 'Deletion requests open', value: n(d.deleteOpen), href: '/privacy/requests?kind=delete' },
              { icon: 'clock', label: 'Oldest open request', value: <Ltr>{`${n(d.oldestDays)} ${t('days')}`}</Ltr>, trend: 'warn', delta: 'SLA 30 days' },
              { icon: 'alert', label: 'Failed (needs retry)', value: n(d.failed), trend: 'down', delta: String(d.failed) },
            ]}
          />
          <div className="grid g3">
            <PCard title="Requests by state">
              <HBars rows={d.byState.map(([s, c]) => [s.charAt(0).toUpperCase() + s.slice(1), c, undefined, s === 'failed' ? 'dng' : undefined])} />
            </PCard>
            <PCard title="Retention policies" actions={<GoBtn label="Open policies" href="/privacy/policies" variant="ghost" />}>
              <Kv pairs={[['Active version', 'v4'], ['Deleted account recovery', t('30 days')], ['Deleted Workspace recovery', t('30 days')], ['Export link validity', t('7 days')]]} />
            </PCard>
            <PCard title="Backup tombstone health">
              <Kv pairs={[['Tombstones tracked', <Ltr key="t">{n(d.tombstones)}</Ltr>], ['Replayed after last restore drill', <Tag key="r" label="Yes — 0 resurrections" tone="ok" dot />], ['Last check', <Time key="l" iso={d.lastCheck} />]]} />
            </PCard>
          </div>
          <Box tone="info" icon="lock">
            {t('Admins see request metadata and evidence only. Exported files are downloadable only by authorized subjects or roles, and each download is audited.')}
          </Box>
          <NewRequestDrawer open={open} onClose={() => setOpen(false)} />
        </>
      )}
    </ProvPage>
  );
}

function usePrqActions() {
  const pflow = useProvFlow();
  return {
    approve: (r: Prq) => pflow({ title: 'Approve privacy request', op: 'privacy.requests.approve', targetId: r.id, target: r.id, impact: ['Processing starts as a background job', 'Subject is notified of the status change'], publicReason: false, confirm: 'Approve' }),
    retry: (r: Prq) => pflow({ title: 'Retry failed step', op: 'privacy.requests.retry', targetId: r.id, target: r.id, impact: ['Only the failed step is retried; completed steps are kept'], publicReason: false, noReason: true, internal: false, confirm: 'Retry step' }),
    execute: (r: Prq) => pflow({ title: 'Execute request', op: 'privacy.requests.execute', targetId: r.id, target: r.id, impact: ['Blocked scopes are skipped and reported', 'Deletion starts the recovery window; final purge happens only after it ends'], publicReason: false, confirm: 'Execute', danger: true, mfa: true }),
    cancel: (r: Prq) => pflow({ title: 'Cancel request', op: 'privacy.requests.cancel', targetId: r.id, target: r.id, impact: ['The subject is notified with the public reason'], confirm: 'Cancel request', danger: true }),
    restore: (id: string) => pflow({ title: 'Restore within recovery window', op: 'privacy.deletions.recover', targetId: id, target: id, impact: ['Account and Personal Workspace are restored'], confirm: 'Restore', mfa: true }),
  };
}

export function PrivacyRequestsPage() {
  const { t, n } = useI18n();
  const acts = usePrqActions();
  return (
    <ProvPage<Prq[]> fixture="privacy.requests">
      {(rows) => <RequestsTable rows={rows} acts={acts} t={t} n={n} />}
    </ProvPage>
  );
}

function RequestsTable({ rows, acts, n }: { rows: Prq[]; acts: ReturnType<typeof usePrqActions>; t: (s: string) => string; n: (v: number) => string }) {
  const f = useFilteredRows(rows, ['kind', 'stage', 'rv'], ['id', 'subject', 'subjectName']);
  return (
    <DTable
      rows={f.rows}
      total={f.rows.length}
      filtered={f.filtered}
      onClear={f.reset}
      filters={[
        { k: 'kind', l: 'Kind', o: [['export', 'Export'], ['delete', 'Deletion']] },
        { k: 'stage', l: 'Stage', o: ['submitted', 'in review', 'approved', 'processing', 'completed', 'failed'].map((x) => [x, x.charAt(0).toUpperCase() + x.slice(1)] as [string, string]) },
        { t: 'search', k: 'search', ph: 'Subject ID or request ID' },
      ]}
      cols={[
        { k: 'id', l: 'Request', r: (x) => <IdCopy id={x.id} href={`/privacy/requests/${x.id}`} /> },
        { k: 'kind', l: 'Kind', r: (x) => <Tag label={x.kind === 'delete' ? 'Deletion' : 'Export'} tone={x.kind === 'delete' ? 'dng' : 'info'} /> },
        { k: 'subj', l: 'Subject', r: (x) => <Person name={x.subjectName} sub={x.subjectEmail} href={`/users/${x.subject}`} /> },
        { k: 'ws', l: 'Workspace', r: (x) => x.ws ?? '—' },
        { k: 'stage', l: 'Stage', r: (x) => <StageTag s={x.stage} /> },
        { k: 'created', l: 'Created', r: (x) => <Time iso={x.created} mode="d" /> },
        { k: 'due', l: 'Due by', r: (x) => <Time iso={x.due} mode="d" /> },
        { k: 'retry', l: 'Retries', num: true, r: (x) => <Ltr>{n(x.retry)}</Ltr> },
        { k: 'rv', l: 'Reviewer', r: (x) => x.rv ?? <Tag label="Unassigned" tone="warn" /> },
      ]}
      actions={(x) => (
        <>
          <GoBtn label="Open" href={`/privacy/requests/${x.id}`} />
          {x.stage === 'in review' ? <PBtn label="Approve" variant="primary" onClick={() => acts.approve(x)} /> : x.stage === 'failed' ? <PBtn label="Retry" onClick={() => acts.retry(x)} /> : null}
        </>
      )}
    />
  );
}

export function PrivacyRequestPage() {
  const { t, tf, n, bytes } = useI18n();
  const { params } = usePage();
  const acts = usePrqActions();
  const act = useProvAction();
  return (
    <ProvPage<Prq | null>
      fixture="privacy.request"
      params={{ id: params.requestId }}
      title={
        <>
          {t('Request')} <span dir="ltr">{params.requestId}</span>
        </>
      }
    >
      {(r) => {
        if (!r) return <Box tone="warning">{t('This admin page does not exist')}</Box>;
        const del = r.kind === 'delete';
        return (
          <>
            <DetailHeader
              title={`${t(del ? 'Deletion' : 'Export')} · ${r.subjectName}`}
              id={r.id}
              state={<StageTag s={r.stage} />}
              actions={
                <>
                  <PBtn label="Approve" variant="primary" size="md" disabled={r.stage !== 'in review'} onClick={() => acts.approve(r)} />
                  <PBtn label="Execute" size="md" disabled={r.stage !== 'approved'} onClick={() => acts.execute(r)} />
                  <PBtn label="Retry" size="md" disabled={r.stage !== 'failed'} onClick={() => acts.retry(r)} />
                  <PBtn label="Cancel request" variant="danger" size="md" disabled={['completed', 'canceled'].includes(r.stage)} onClick={() => acts.cancel(r)} />
                  {del ? <PBtn label="Restore (in window)" size="md" onClick={() => acts.restore(r.id)} /> : null}
                </>
              }
            />
            {del ? <Box tone="danger">{t('Deletion is irreversible after the 30-day recovery window. Audit records required by law are kept as minimal tombstones.')}</Box> : null}
            <div className="split">
              <div className="col" style={{ gap: 16 }}>
                <PCard title="Affected scopes inventory">
                  <Table
                    rows={r.scopes ?? []}
                    cols={[
                      { k: 's', l: 'Scope', r: (x) => t(x.s) },
                      { k: 'ty', l: 'Type', r: (x) => t(x.ty) },
                      { k: 'res', l: 'Resolution', r: (x) => <Tag label={x.res} tone={x.res === 'Blocked' ? 'dng' : x.res === 'Included' ? 'ok' : 'info'} /> },
                      { k: 'b', l: 'Blocker', r: (x) => (x.b ? <>{t(x.b)} · <GoBtn label="Start handover" href="/workspaces" variant="ghost" /></> : '—') },
                    ]}
                  />
                </PCard>
                {!del ? (
                  <PCard title="Export file">
                    {r.stage === 'completed' ? (
                      <>
                        <Kv pairs={[['Format', 'ZIP (JSON + files)'], ['Size', <Ltr key="s">{bytes(331350016)}</Ltr>], ['Link expires', <Time key="e" iso={r.due} />]]} />
                        <PBtn label="Download (signed, audited)" icon="download" size="md" onClick={() => void act('privacy.exports.download', r.id, 'Signed link opened · download audited')} />
                      </>
                    ) : (
                      <>
                        <Kv pairs={[['Progress', <div key="p"><Bar v={64} /><span className="sub">{t('Collecting files · step 3 of 5')}</span></div>]]} />
                        <Box tone="info">{t('The download appears only when the export is completed. Links are signed and expire.')}</Box>
                      </>
                    )}
                  </PCard>
                ) : null}
                <PCard title="Timeline">
                  <Timeline
                    items={[
                      { t: 'Submitted by subject in Planner app', m: <Time iso={r.created} /> },
                      { t: 'Identity confirmed (signed-in + recent MFA)', tone: 'ok' },
                      { t: 'Assigned to reviewer', m: r.rv ?? '—' },
                      { t: 'Ownership check', tone: r.blocker ? 'warn' : 'ok', m: r.blocker ? tf('Blocked: owns {workspace}', { workspace: r.blocker }) : t('Passed') },
                      { t: 'Reviewer note', note: t('Waiting for owner handover before approval.'), int: true },
                    ]}
                  />
                </PCard>
              </div>
              <div className="col" style={{ gap: 16 }}>
                <PCard title="Request">
                  <Kv
                    pairs={[
                      ['Kind', t(del ? 'Deletion' : 'Export')],
                      ['Subject', <Person key="s" name={r.subjectName} sub={r.subjectEmail} href={`/users/${r.subject}`} />],
                      ['Requested by', t('Subject (self-service)')],
                      ['Due by', <Time key="d" iso={r.due} mode="d" />],
                      ['Retries', <Ltr key="r">{n(r.retry)}</Ltr>],
                      ['Recovery window', del ? t('30 days after execution') : '—'],
                    ]}
                  />
                </PCard>
                <PCard title="Authorization evidence">
                  <Checklist items={[[true, 'Signed-in request from verified email'], [true, 'Recent MFA on request'], ['w', 'Company data: only own contributions are included']]} />
                </PCard>
              </div>
            </div>
          </>
        );
      }}
    </ProvPage>
  );
}

interface PolicyRow {
  id: string;
  ty: string;
  rec: string;
  act: string;
  bk: string;
}

export function PrivacyPoliciesPage() {
  const { t, n } = useI18n();
  return (
    <ProvPage<{ rows: PolicyRow[]; versions: PolicyVersion[] }> fixture="privacy.policies">
      {({ rows, versions }) => (
        <>
        <PersonalRetentionPolicyCard />
        <PolicyEditor
          name="Retention policy"
          op="privacy.policy"
          base="v4"
          approval
          versions={versions}
          body={
            <>
              <PCard title="Data types (draft v5)" flush>
                <Table
                  rows={rows}
                  cols={[
                    { k: 'ty', l: 'Data type', r: (x) => t(x.ty) },
                    { k: 'rec', l: 'Recovery / retention', r: (x) => <input className="in" style={{ maxWidth: 160 }} defaultValue={t(x.rec)} aria-label={t('Retention')} /> },
                    { k: 'act', l: 'After period', r: (x) => t(x.act) },
                    { k: 'bk', l: 'Backup restore behavior', r: (x) => t(x.bk) },
                  ]}
                />
              </PCard>
              <Box tone="info">{t('No jurisdiction selector and no unguarded purge. Restores always replay deletion tombstones so deleted data is not resurrected.')}</Box>
            </>
          }
          impact={<Kv pairs={[['Accounts entering purge sooner', <Ltr key="a">{n(0)}</Ltr>], ['Tickets to anonymize on effective date', <Ltr key="t">{n(1204)}</Ltr>]]} />}
        />
        </>
      )}
    </ProvPage>
  );
}

interface ExportJob {
  id: string;
  subject: string;
  subjectName: string;
  subjectEmail: string;
  fmt: string;
  prog: number;
  st: string;
  size: number;
  exp: string;
}

export function PrivacyExportsPage() {
  const { t, bytes } = useI18n();
  const [open, setOpen] = useState(false);
  const act = useProvAction();
  const pflow = useProvFlow();
  return (
    <ProvPage<ExportJob[]> fixture="privacy.exports" actions={<PBtn label="Request export" variant="primary" icon="plus" size="md" onClick={() => setOpen(true)} />}>
      {(rows) => (
        <>
          <ExportsTable
            rows={rows}
            render={(f) => (
              <DTable
                rows={f.rows}
                filtered={f.filtered}
                onClear={f.reset}
                total={f.rows.length}
                filters={[{ k: 'st', l: 'Status', o: [['processing', 'Processing'], ['completed', 'Completed'], ['failed', 'Failed'], ['expired', 'Expired']] }]}
                cols={[
                  { k: 'id', l: 'Export', r: (x) => <IdCopy id={x.id} /> },
                  { k: 'subj', l: 'Subject', r: (x) => <Person name={x.subjectName} sub={x.subjectEmail} href={`/users/${x.subject}`} /> },
                  { k: 'fmt', l: 'Format', r: (x) => t(x.fmt) },
                  { k: 'prog', l: 'Progress', r: (x) => <div style={{ minWidth: 120 }}><Bar v={x.prog} tone={x.st === 'failed' ? 'dng' : undefined} /></div> },
                  { k: 'st', l: 'Status', r: (x) => <St s={x.st} /> },
                  { k: 'size', l: 'Size', num: true, r: (x) => (x.size ? <Ltr>{bytes(x.size)}</Ltr> : '—') },
                  { k: 'exp', l: 'Link expires', r: (x) => (x.st === 'completed' ? <Time iso={x.exp} mode="d" /> : '—') },
                ]}
                actions={(x) =>
                  x.st === 'completed' ? (
                    <PBtn label="Download" icon="download" title={t('Only if you are authorized for this subject')} onClick={() => void act('privacy.exports.download', x.id, 'Signed link opened · download audited')} />
                  ) : x.st === 'failed' ? (
                    <PBtn label="Retry" onClick={() => pflow({ title: 'Retry failed step', op: 'privacy.requests.retry', targetId: x.id, target: x.id, impact: ['Only the failed step is retried; completed steps are kept'], publicReason: false, noReason: true, internal: false, confirm: 'Retry step' })} />
                  ) : null
                }
              />
            )}
          />
          <span className="sub">{t('Maximum export size: 5 GB. Larger exports are split into parts.')}</span>
          <NewRequestDrawer open={open} onClose={() => setOpen(false)} />
        </>
      )}
    </ProvPage>
  );
}

function ExportsTable({ rows, render }: { rows: ExportJob[]; render: (f: { rows: ExportJob[]; filtered: boolean; reset: () => void }) => React.ReactNode }) {
  const f = useFilteredRows(rows, ['st']);
  return <>{render(f)}</>;
}

interface DeletionCase {
  id: string;
  ty: string;
  nm: string;
  st: string;
  d: number | null;
  pre: boolean;
}

export function PrivacyDeletionsPage() {
  const { t, n } = useI18n();
  const pflow = useProvFlow();
  const acts = usePrqActions();
  const [target, setTarget] = useState('');
  return (
    <ProvPage<DeletionCase[]>
      fixture="privacy.deletions"
      actions={
        <PBtn
          label="Start controlled deletion"
          variant="danger"
          icon="trash"
          size="md"
          onClick={() =>
            pflow({
              title: 'Start controlled deletion',
              op: 'privacy.deletions.start',
              target: t('User ID or Workspace reference'),
              fields: (v, set) => (
                <Fld label="User ID or Workspace reference" req>
                  <Inp mono value={v.target ?? target} onValue={(x) => { set('target', x); setTarget(x); }} />
                </Fld>
              ),
              validate: (v) => (!v.values.target ? { target: 'required' } : null),
              impact: ['Deletion cannot start while the subject owns shared Workspaces — handover first', 'A 30-day recovery window starts; final purge needs a separate step', 'Required audit records are kept'],
              mfa: true,
              approval: true,
              confirm: 'Submit for approval',
              danger: true,
            })
          }
        />
      }
    >
      {(rows) => (
        <>
          <DTable
            nopager
            rows={rows}
            cols={[
              { k: 'id', l: 'Case', r: (x) => <IdCopy id={x.id} /> },
              { k: 'ty', l: 'Type', r: (x) => t(x.ty) },
              { k: 'nm', l: 'Subject', r: (x) => x.nm },
              { k: 'st', l: 'State', r: (x) => <Tag label={x.st} tone={x.st === 'Blocked' ? 'dng' : x.st === 'Purged' || x.st === 'Recovered' ? '' : 'warn'} dot /> },
              { k: 'd', l: 'Recovery days left', num: true, r: (x) => (x.d == null ? '—' : <Ltr>{n(x.d)}</Ltr>) },
              { k: 'pre', l: 'Prerequisites', r: (x) => (x.pre ? <Tag label="Met" tone="ok" /> : <Tag label="Ownership handover pending" tone="dng" />) },
            ]}
            actions={(x) =>
              x.st === 'In recovery window' ? (
                <>
                  <PBtn label="Recover" onClick={() => acts.restore(x.id)} />
                  <PBtn label="Cancel deletion" onClick={() => pflow({ title: 'Cancel request', op: 'privacy.deletions.cancel', targetId: x.id, target: x.id, impact: ['The subject is notified with the public reason'], confirm: 'Cancel request', danger: true })} />
                  <PBtn
                    label="Final cleanup"
                    variant="danger"
                    disabled={(x.d ?? 0) > 0}
                    title={(x.d ?? 0) > 0 ? t('Available after the recovery window ends') : undefined}
                    onClick={() => pflow({ title: 'Execute final cleanup', op: 'privacy.deletions.purge', targetId: x.id, target: x.id, impact: ['Data is purged permanently; backups replay the tombstone'], mfa: true, confirmText: x.id, confirm: 'Purge permanently', danger: true })}
                  />
                </>
              ) : x.st === 'Blocked' ? (
                <GoBtn label="Resolve handover" href="/workspaces" />
              ) : (
                <GoBtn label="Audit evidence" href={`/audit?targetId=${x.id}`} variant="ghost" />
              )
            }
          />
          <PCard title="Per-resource resolution · DEL-298">
            <Table
              rows={[
                ['Company root', 'Soft-deleted', 'ok'],
                ['3 child Teams (logical)', 'Soft-deleted with root', 'ok'],
                ['Active subscription', 'Canceled at end of term', 'info'],
                ['Invoices (11)', 'Retained 10 years (legal)', ''],
                ['Files (14 GB)', 'Scheduled for purge after window', 'warn'],
              ].map((x, i) => ({ id: String(i), r: x[0], s: x[1], tn: x[2] as '' | 'ok' | 'info' | 'warn' }))}
              cols={[
                { k: 'r', l: 'Resource', r: (x) => t(x.r) },
                { k: 's', l: 'Resolution', r: (x) => <Tag label={x.s} tone={x.tn} /> },
              ]}
            />
          </PCard>
        </>
      )}
    </ProvPage>
  );
}

