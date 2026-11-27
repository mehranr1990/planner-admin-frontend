'use client';
/** 07 Audit (P2) — no approved contract in the committed snapshot (G-13). */
import { Button } from '@/components/og';
import { DetailHeader, ExportAction } from '@/components/admin/detail';
import { GoBtn, useConnected, usePage } from '@/components/admin/page';
import { useTransport } from '@/core/data';
import { useToast } from '@/components/admin/overlay';
import { Box, DiffTable, Empty, IdCopy, Kv, Ltr, PCard, St, Tag, Time } from '@/components/admin/primitives';
import { DTable, Table } from '@/components/admin/table';
import { useRole } from '@/core/auth';
import { useI18n } from '@/core/prefs';
import { can } from '@/lib/permissions';
import { PolicyEditor, ProvPage, useFilteredRows, type PolicyVersion } from './prov';

interface AuditEvent {
  id: string;
  at: string;
  actorT: string;
  actor: string;
  actor_type: string;
  act: string;
  category: string;
  sens: string;
  tgt: string;
  tgtKind: string;
  outcome: string;
  req: string;
  src: string;
  diff?: Array<[string, string, string]>;
  publicReason?: string;
  internal?: { note: string; related: string };
}

export function AuditPage() {
  const { t } = useI18n();
  const connected = useConnected();
  const tr = useTransport();
  return (
    <ProvPage<AuditEvent[]>
      fixture="audit.events"
      actions={<ExportAction name="Audit events" perm="admin.audit.export" connected={connected} cols="event_id, timestamp_utc, actor_type, actor_id, action, target_id, outcome, category, request_id" run={async () => ({ queued: (await tr.provisional.mutate('audit.export', 'audit')).reference })} />}
    >
      {(rows) => <AuditTable rows={rows} t={t} />}
    </ProvPage>
  );
}

function AuditTable({ rows, t }: { rows: AuditEvent[]; t: (s: string) => string }) {
  const f = useFilteredRows(rows, ['actor_type', 'outcome', 'category', 'sens', 'src'], ['act', 'tgt', 'req', 'id']);
  return (
    <DTable
      rows={f.rows}
      total={f.rows.length}
      exact={false}
      filtered={f.filtered}
      onClear={f.reset}
      filters={[
        { t: 'date', k: 'range', l: 'Time range' },
        { k: 'actor_type', l: 'Actor type', o: [['admin', 'Admin'], ['user', 'Ordinary user'], ['system', 'System']] },
        { t: 'search', k: 'search', ph: 'Action, target ID or request ID' },
        { k: 'outcome', l: 'Outcome', o: [['succeeded', 'Succeeded'], ['denied', 'Denied'], ['failed', 'Failed']] },
        { k: 'category', l: 'Category', o: ['Account', 'Security', 'Workspace', 'Billing', 'Privacy', 'Configuration', 'Support'].map((x) => [x, x] as [string, string]) },
        { k: 'sens', l: 'Sensitivity', o: [['high', 'High'], ['medium', 'Medium'], ['low', 'Low']] },
        { k: 'src', l: 'Source', o: ['admin-web', 'planner-api', 'scheduler'] },
      ]}
      cols={[
        { k: 'at', l: 'Timestamp', r: (e) => <Time iso={e.at} /> },
        { k: 'actor', l: 'Actor', r: (e) => (<>{e.actor}<span className="sub">{t(e.actorT)}</span></>) },
        { k: 'act', l: 'Action', r: (e) => <code className="mono" dir="ltr">{e.act}</code> },
        { k: 'tgt', l: 'Target', r: (e) => <IdCopy id={e.tgt} /> },
        { k: 'out', l: 'Outcome', r: (e) => <St s={e.outcome} /> },
        { k: 'cat', l: 'Category', r: (e) => (<>{t(e.category)} {e.sens === 'high' ? <Tag label="Sensitive" tone="warn" /> : null}</>) },
        { k: 'req', l: 'Request ID', r: (e) => <code className="mono" dir="ltr" style={{ fontSize: 11 }}>{e.req}</code> },
      ]}
      actions={(e) => <GoBtn label="Open" href={`/audit/${e.id}`} />}
    />
  );
}

export function AuditEventPage() {
  const { t } = useI18n();
  const { params } = usePage();
  const role = useRole();
  const toast = useToast();
  const internal = can(role, 'admin.audit.sensitive');
  return (
    <ProvPage<AuditEvent | null>
      fixture="audit.event"
      params={{ id: params.eventId }}
      title={
        <>
          {t('Event')}{' '}
          <span dir="ltr" className="mono" style={{ fontSize: 20 }}>
            {params.eventId}
          </span>
        </>
      }
    >
      {(e) =>
        !e ? (
          <PCard>
            <Empty icon="clock" title="This event is past its retention period" desc="The audit retention policy removed the event body. Only the tombstone (ID, category and deletion time) remains as proof that it existed." action={<GoBtn label="Retention policy" href="/audit/retention" />} />
          </PCard>
        ) : (
          <>
            <DetailHeader
              title={<code className="mono" dir="ltr">{e.act}</code>}
              id={e.id}
              audit={false}
              state={
                <>
                  <St s={e.outcome} />
                  <Tag label="Immutable" />
                </>
              }
              actions={
                <>
                  <Button
                    icon="copy"
                    onClick={() => {
                      void navigator.clipboard?.writeText(e.id);
                      toast(<>{t('Copied')} <Ltr>{e.id}</Ltr></>);
                    }}
                  >
                    {t('Copy event ID')}
                  </Button>
                  <GoBtn label="Jump to target" href={e.tgtKind === 'user' ? `/users/${e.tgt}` : `/workspaces/${e.tgt}`} icon="ext" size="md" />
                </>
              }
            />
            <div className="grid g2">
              <PCard title="Event">
                <Kv
                  pairs={[
                    ['Timestamp', <><Time iso={e.at} /> <span className="sub" dir="ltr">{e.at}</span></>],
                    ['Actor', `${e.actor} · ${t(e.actorT)}`],
                    ['Action', <code key="a" className="mono" dir="ltr">{e.act}</code>],
                    ['Target', <IdCopy key="t" id={e.tgt} />],
                    ['Outcome', <St key="o" s={e.outcome} />],
                    ['Category', t(e.category)],
                    ['Sensitivity', <St key="s" s={e.sens} />],
                    ['Request ID', <code key="r" className="mono" dir="ltr">{e.req}</code>],
                    ['Source', <code key="c" className="mono" dir="ltr">{e.src}</code>],
                  ]}
                />
              </PCard>
              <PCard title="Before / after" sub={t('Safe fields only. Redacted values are never sent to the browser.')}>
                <DiffTable head={['Field', 'Before', 'After']} rows={(e.diff ?? []).map(([f, a, b]) => [f, <span key="a" dir="auto">{a}</span>, <span key="b" dir="auto">{b}</span>])} />
              </PCard>
            </div>
            <div className="grid g2">
              <PCard title="Public fields">
                <Kv pairs={[['Public reason', e.publicReason ? t(e.publicReason) : '—'], ['User notified', <Tag key="n" label="Yes" tone="ok" />]]} />
              </PCard>
              <PCard title="Internal fields">
                {internal && e.internal ? (
                  <Kv pairs={[['Internal note', t(e.internal.note)], ['Related request', <code key="r" className="mono" dir="ltr">{e.internal.related}</code>]]} />
                ) : (
                  <Box tone="warning" icon="lock">
                    {t('Internal fields require the audit.internal role. They are not loaded for you.')}
                  </Box>
                )}
              </PCard>
            </div>
          </>
        )
      }
    </ProvPage>
  );
}

interface RetentionRow {
  id: string;
  c: string;
  cur: string;
  nw: string;
  cnt: number;
}

export function AuditRetentionPage() {
  const { t, n, date } = useI18n();
  return (
    <ProvPage<{ rows: RetentionRow[]; versions: PolicyVersion[]; effective: string }> fixture="audit.retention">
      {({ rows, versions, effective }) => (
        <PolicyEditor
          name="Audit retention"
          op="audit.retention"
          approval
          versions={versions}
          body={
            <>
              <PCard title="Per-category retention (draft v8)" flush>
                <Table
                  rows={rows}
                  cols={[
                    { k: 'c', l: 'Category', r: (x) => t(x.c) },
                    { k: 'cur', l: 'Current (v7)', r: (x) => t(x.cur) },
                    { k: 'nw', l: 'Draft', r: (x) => (x.nw !== x.cur ? <span className="tag warn">{t(x.nw)}</span> : t(x.nw)) },
                    { k: 'cnt', l: 'Events stored', num: true, r: (x) => <Ltr>{n(x.cnt)}</Ltr> },
                  ]}
                />
              </PCard>
              <Box tone="warning">{t('Mass-delete guard: shortening retention removes at most 50,000 events per day after the effective date. Existing evidence is not rewritten.')}</Box>
            </>
          }
          impact={
            <Kv
              pairs={[
                ['Effective date', date(effective, 'd')],
                ['Events past new cutoff', <Ltr key="e">{n(611830)}</Ltr>],
                ['Categories affected', t('Account & Workspace')],
                ['Deletion schedule', t('~13 days at the daily cap')],
              ]}
            />
          }
        />
      )}
    </ProvPage>
  );
}
