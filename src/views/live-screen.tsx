'use client';

import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { operationFor, parameterSchema, relativePath, resolveSchema, type Operation, type ResponseOf } from '@/api/contracts';
import { ApiFailure, asFailure } from '@/api/errors';
import { requestIssues, saveDownload, submitOperation, type Download, type FormRequest } from '@/api/request';
import { SCREEN_BINDINGS, screenOperations, type ScreenBinding } from '@/api/screens';
import { useAuth, useRole } from '@/core/auth';
import { useAdminQuery, useRateLimitReset, useUrlQuery } from '@/core/data';
import { useI18n } from '@/core/prefs';
import { can } from '@/lib/permissions';
import { idempotencyKeyFor, intentFingerprint, releaseIdempotencyKey } from '@/lib/idempotency';
import { contractLabel } from '@/i18n/contract-labels';
import { Button } from '@/components/og';
import { ContractFields, initialValue } from '@/components/admin/contract-fields';
import { AnalyticsSnapshot, isRecord, ServerResult, type ServerRecord } from '@/components/admin/contract-result';
import { ActBtn, FailureBlock, Frame, PageState, useMutationBlock, usePage } from '@/components/admin/page';
import { Dialog } from '@/components/admin/overlay';
import { Box, Ltr, PCard } from '@/components/admin/primitives';
import { Pager, useCursor } from '@/components/admin/table';
import { Fld, Inp } from '@/components/admin/forms';
import { SystemEmailLogs } from './system-email-logs';
import { PersonalRetentionPolicyCard } from './personal-retention';

/** Resource identities, never display labels, determine which IDs may be carried between steps. */
export function resultResource(op: Operation): string {
  const path = relativePath(op).split('/');
  if (op.method === 'POST' && /operations\/(jobs\/.*|health\/repair)/.test(relativePath(op))) return 'job-controls';
  if (op.method === 'POST' && relativePath(op) === 'privacy/retention/preview') return 'changes';
  if (op.method === 'POST' && /configuration\/drafts\/\{id\}\/publish/.test(relativePath(op))) return 'versions';
  if (op.method === 'POST' && path.at(-1) === 'drafts') return 'drafts';
  if (op.method === 'POST' && path.join('/') === 'moderation/reports') return 'cases';
  if (op.method === 'POST' && path.join('/') === 'communications/preview') return 'communications';
  if (op.method === 'POST' && /commerce\/products\/\{id\}\/publish/.test(path.join('/'))) return 'versions';
  const idx = path.indexOf('{id}');
  if (op.method === 'POST' && idx >= 0 && ['invoices', 'payments', 'subscriptions', 'overrides', 'financial-grants'].includes(path.at(-1)!))
    return path.at(-1)!;
  if (
    idx >= 0 &&
    idx < path.length - 1 &&
    op.method === 'GET' &&
    !['effective', 'content', 'readiness', 'reopen-schedule', 'kill-release-preview'].includes(path.at(-1)!)
  )
    return path.at(-1)!;
  if (idx >= 0) return path[idx - 1];
  if (['preview', 'run', 'check', 'repair', 'expire', 'query', 'compare', 'financial'].includes(path.at(-1)!)) return path.at(-2)!;
  return path.at(-1)!;
}
/** Downloads only evidence the server marks eligible; pending or unavailable files are never requested. */
export function evidenceBlocked(op: Operation, record?: ServerRecord): boolean {
  return op.path.endsWith('/evidence') && record?.downloadEligible === false;
}
function sharedDeletionRecovery(op: Operation, record?: ServerRecord): boolean {
  return relativePath(op) === 'privacy/deletion-requests/{id}/recover' && (record?.kind === 'TEAM' || record?.kind === 'COMPANY');
}
export function operationLabel(op: Operation, lang: 'en' | 'fa'): string {
  const parts = relativePath(op).split('/');
  const resource = parts.includes('{id}')
    ? parts[parts.indexOf('{id}') - 1]
    : ['preview', 'run', 'query', 'compare', 'financial'].includes(parts.at(-1)!)
      ? parts.at(-2)!
      : parts.at(-1)!;
  const action =
    parts.at(-1) === '{id}'
      ? op.method === 'GET'
        ? 'inspect'
        : 'update'
      : parts.includes('{id}')
        ? parts.at(-1)!
        : op.method === 'GET'
          ? ''
          : ['preview', 'run', 'check', 'repair', 'expire', 'query', 'compare', 'financial'].includes(parts.at(-1)!)
            ? parts.at(-1)!
            : op.method === 'PATCH'
              ? 'update'
              : 'create';
  return contractLabel(`${action} ${resource}`, lang);
}
export function routeInput(
  op: Operation,
  params: Record<string, string>,
  binding: ScreenBinding,
  url: Record<string, string> = {},
): FormRequest {
  const input: FormRequest = { path: {}, query: (initialValue(parameterSchema(op, 'query')) as Record<string, unknown>) ?? {} };
  const pathParam: Array<[string, string]> = [
    ['privacy/deletion-requests/{id}', 'requestId'],
    ['operations/backups/{id}', 'backupId'],
    ['support/tickets/{id}', 'ticketId'],
    ['moderation/cases/{id}', 'caseId'],
    ['operations/incidents/{id}', 'id'],
    ['communications/{id}', 'id'],
    ['communications/templates/{id}', 'id'],
    ['commerce/products/{id}', 'planId'],
    ['commerce/subscriptions/{id}', 'subscriptionId'],
    ['commerce/invoices/{id}', 'invoiceId'],
    ['commerce/payments/{id}', 'paymentId'],
  ];
  for (const [prefix, key] of pathParam) if (op.path.includes(prefix) && params[key]) input.path!.id = params[key];
  for (const p of op.parameters.filter((p) => p.in === 'query'))
    if (url[p.name] !== undefined && !['after', 'cursor'].includes(p.name)) {
      const schema = resolveSchema(p.schema);
      input.query![p.name] =
        schema.type === 'integer' || schema.type === 'number'
          ? Number(url[p.name])
          : schema.type === 'boolean'
            ? url[p.name] === 'true'
            : url[p.name];
    }
  // The final contract uses category, not a separate flag/product/settings API.
  if (op.body) {
    input.body = initialValue(op.body) ?? {};
    if (isRecord(input.body)) {
      if (binding.category && op.path.endsWith('/configuration/definitions')) input.body.category = binding.category;
      if (binding.section && op.path.endsWith('/operations/policies/preview')) input.body = { section: binding.section };
      if (binding.approvalAction && op.path.endsWith('/security/approvals')) input.body = { action: binding.approvalAction };
    }
  }
  return input;
}

interface Selection {
  op: Operation;
  record: ServerRecord;
  resource: string;
  input?: FormRequest;
}
function maintenanceControl(op: Operation): boolean {
  return op.method === 'GET' || /\/configuration\/|\/security\/approvals|\/operations\/(health|restores)(\/|$)/.test(op.path);
}
export function carryServerValues(op: Operation, base: FormRequest, selection?: Selection): FormRequest {
  const input = structuredClone(base);
  if (!selection) return input;
  const row = isRecord(selection.record.draft)
    ? selection.record.draft
    : isRecord(selection.record.ticket)
      ? selection.record.ticket
      : selection.record;
  const parts = op.path.split('/');
  const targetResource = parts[parts.indexOf('{id}') - 1];
  const singular = targetResource?.replace(/ies$/, 'y').replace(/s$/, '');
  const ref = row[`${singular}Id`];
  const parentPath = selection.input?.path?.id;
  // Evidence rows carry their own ID; the parent ticket or case stays in the path.
  if (
    selection.resource === 'evidence' &&
    typeof row.id === 'string' &&
    op.parameters.some((p) => p.in === 'query' && p.name === 'evidenceId')
  )
    input.query = { ...input.query, evidenceId: row.id };
  if (op.parameters.some((p) => p.in === 'path' && p.name === 'id')) {
    if (typeof ref === 'string') input.path = { id: ref };
    else if (targetResource === selection.resource && typeof row.id === 'string') input.path = { id: row.id };
    else if (selection.op.path.includes(`${targetResource}/{id}/`) && parentPath) input.path = { id: parentPath };
  }
  if (isRecord(input.body)) {
    const original = resolveSchema(op.body!);
    const alternatives = original.oneOf ?? original.anyOf;
    const body = alternatives
      ? resolveSchema(
          alternatives.find((schema) =>
            Object.entries(schema.properties ?? {}).some(
              ([k, s]) => (s.const !== undefined && s.const === row[k]) || (s.enum && s.enum.includes(row[k])),
            ),
          ) ?? alternatives[0],
        )
      : original;
    const properties = body.properties ?? {};
    // Carry only server concurrency/preview evidence. Never copy consent or an old reason.
    for (const k of [
      'revision',
      'fingerprint',
      'impactFingerprint',
      'previewId',
      'backupId',
      'targetReference',
      'targetId',
      'recoveryDays',
      'eligibleRecords',
    ]) {
      if (properties[k] && row[k] !== undefined && (k !== 'revision' || input.path?.id === row.id || !op.path.includes('{id}')))
        input.body[k] = row[k];
    }
    if (properties.previewId && row.previewId === undefined && selection.op.path.endsWith('/preview') && typeof row.id === 'string')
      input.body.previewId = row.id;
    if (properties.impactFingerprint && isRecord(row.impact) && typeof row.impact.fingerprint === 'string')
      input.body.impactFingerprint = row.impact.fingerprint;
    if (op.path.endsWith('/security/approvals') && selection.op.path.includes('/configuration/')) {
      input.body.action = selection.op.path.endsWith('/readiness')
        ? 'MAINTENANCE_REOPEN'
        : selection.op.path.endsWith('/kill-release-preview')
          ? 'CONFIG_KILL_RELEASE'
          : 'CONFIG_PUBLICATION';
      input.body.targetId = row.id ?? selection.input?.path?.id;
      const preview = selection.record;
      input.body.fingerprint = isRecord(preview.impact) ? preview.impact.fingerprint : preview.fingerprint;
    }
  }
  return input;
}
export function shouldPoll(value: unknown, depth = 0): boolean {
  if (depth > 8) return false;
  if (Array.isArray(value)) return value.some((v) => shouldPoll(v, depth + 1));
  if (!isRecord(value)) return false;
  if (
    ['QUEUED', 'PENDING', 'PROCESSING', 'RUNNING', 'WAITING', 'REQUESTED', 'SCHEDULED', 'created', 'retry', 'active'].includes(
      String(value.state ?? value.status ?? ''),
    )
  )
    return true;
  return Object.entries(value).some(([key, v]) => ['items', 'job', 'deliveries', 'requests'].includes(key) && shouldPoll(v, depth + 1));
}

export function LiveScreen() {
  const { meta, params } = usePage();
  const { t, lang } = useI18n();
  const role = useRole();
  const binding = SCREEN_BINDINGS[meta.path];
  const ops = screenOperations(binding);
  const [dialog, setDialog] = useState<{ op: Operation; selection?: Selection } | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const reads = ops.reads.filter((op) => can(role, op.capability));
  const actions = ops.actions.filter((op) => can(role, op.capability));
  const primary = reads[0];
  const open = (op: Operation, selected?: Selection) => {
    setSelection(null);
    setDialog({ op, selection: selected });
  };
  const emailScreen = meta.path === '/communications/deliveries';
  return (
    <Frame>
      {binding.notice ? <Box tone="info">{t(binding.notice)}</Box> : null}
      {['plans', 'subscriptions', 'billing'].includes(meta.mod) ? (
        <Box tone="warning">
          {t('Commercial monetization and automatic charging remain off. Amounts and adjustments are calculated by the server.')}
        </Box>
      ) : null}
      {meta.mod === 'analytics' ? (
        <Box tone="info">
          {t('Suppressed values remain unavailable. Cohort thresholds, periods, coverage and freshness come from the server.')}
        </Box>
      ) : null}
      <PCard title="Actions">
        <div className="row wrap" style={{ gap: 8 }}>
          {reads.slice(emailScreen ? reads.length : 1).map((op) => (
            <Button key={op.id} size="sm" onClick={() => open(op)}>
              {operationLabel(op, lang)}
            </Button>
          ))}
          {actions
            .filter((op) => !emailScreen || !op.path.includes('system-emails'))
            .map((op) => (
              <ActBtn
                key={op.id}
                label={operationLabel(op, lang)}
                perm={op.capability}
                maintenanceExempt={maintenanceControl(op)}
                onClick={() => open(op)}
              />
            ))}
          {!reads.length && !actions.length ? <span className="sub">{t('No approved action is available on this page.')}</span> : null}
        </div>
      </PCard>
      {meta.path === '/privacy/policies' ? <PersonalRetentionPolicyCard /> : null}
      {emailScreen ? (
        <>
          <SystemEmailLogs />
          <ReadPanel op={operationFor('GET', 'communications/{id}/targets')} binding={binding} params={params} onSelect={setSelection} />
        </>
      ) : primary ? (
        <ReadPanel key={`${meta.path}:${primary.id}`} op={primary} binding={binding} params={params} onSelect={setSelection} />
      ) : null}
      {selection ? (
        <Dialog open wide title={t('Details')} onClose={() => setSelection(null)}>
          <ServerResult data={selection.record} />
          {selection.record.downloadEligible === false ? (
            <Box tone="warning">
              {t('This evidence is not available for download yet or anymore. A pending or unavailable scan is not a malware finding.')}
            </Box>
          ) : null}
          <div className="row wrap" style={{ gap: 8 }}>
            {[...reads, ...actions].map((op) => (
              <ActBtn
                key={op.id}
                label={operationLabel(op, lang)}
                perm={op.capability}
                maintenanceExempt={maintenanceControl(op)}
                disabled={evidenceBlocked(op, selection.record)}
                onClick={() => open(op, selection)}
              />
            ))}
          </div>
        </Dialog>
      ) : null}
      {dialog ? (
        <OperationDialog
          key={dialog.op.id}
          op={dialog.op}
          binding={binding}
          params={params}
          selection={dialog.selection}
          onClose={() => setDialog(null)}
          onNext={(op, selected) => setDialog({ op, selection: selected })}
          related={[...reads, ...actions]}
        />
      ) : null}
    </Frame>
  );
}

export function ReadPanel({
  op,
  binding,
  params,
  onSelect,
}: {
  op: Operation;
  binding: ScreenBinding;
  params: Record<string, string>;
  onSelect: (selection: Selection) => void;
}) {
  const { t, lang } = useI18n();
  const { q: url, set: setUrl } = useUrlQuery();
  const defaults = useMemo(() => routeInput(op, params, binding, url), [op, params, binding, url]);
  const [draft, setDraft] = useState<FormRequest>(defaults);
  const [applied, setApplied] = useState<FormRequest | null>(() => (requestIssues(op, defaults).length ? null : defaults));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const pager = useCursor(JSON.stringify(applied));
  const cursorName = op.parameters.find((p) => p.in === 'query' && ['cursor', 'after'].includes(p.name))?.name;
  const input = applied
    ? {
        ...applied,
        query: {
          ...applied.query,
          ...(cursorName && pager.cursor ? { [cursorName]: pager.cursor } : {}),
          ...(op.parameters.some((p) => p.in === 'query' && p.name === 'limit') ? { limit: pager.size } : {}),
        },
      }
    : {};
  const query = useAdminQuery(['contract', op.id, input], (signal) => submitOperation(op, input, { signal }), {
    enabled: !!applied,
    retry: false,
    refetchInterval: (q) =>
      !q.state.error && /jobs|backups|restores|reports|approvals|deletion-requests/.test(op.path) && shouldPoll(q.state.data)
        ? 5000
        : false,
  });
  const apply = () => {
    const issues = requestIssues(op, draft);
    setErrors(Object.fromEntries(issues.map((e) => [e.path, e.code])));
    if (issues.length) return;
    const clean = { ...draft, query: { ...draft.query } };
    if (cursorName) delete clean.query[cursorName];
    setApplied(clean);
    pager.reset();
    const values = Object.fromEntries(
      op.parameters
        .filter((p) => p.in === 'query')
        .map((p) => [p.name, ['after', 'cursor'].includes(p.name) || clean.query[p.name] == null ? null : String(clean.query[p.name])]),
    );
    setUrl(values, { replace: true });
  };
  return (
    <div className="col" style={{ gap: 16 }}>
      <PCard
        title={operationLabel(op, lang)}
        actions={
          <Button size="sm" icon="refresh" disabled={!applied} onClick={() => void query.refetch()}>
            {t('Refresh')}
          </Button>
        }
      >
        <form
          className="col"
          style={{ gap: 12 }}
          onSubmit={(e) => {
            e.preventDefault();
            apply();
          }}
        >
          {op.parameters.some((p) => p.in === 'path') ? (
            <ContractFields
              schema={parameterSchema(op, 'path')}
              value={draft.path}
              onChange={(v) => setDraft((d) => ({ ...d, path: v as Record<string, unknown> }))}
              path="path"
              errors={errors}
            />
          ) : null}
          {op.parameters.some((p) => p.in === 'query') ? (
            <ContractFields
              schema={parameterSchema(op, 'query')}
              value={draft.query}
              onChange={(v) => setDraft((d) => ({ ...d, query: v as Record<string, unknown> }))}
              path="query"
              errors={errors}
            />
          ) : null}
          <Button type="submit" size="sm" variant="primary">
            {t('Apply')}
          </Button>
        </form>
      </PCard>
      {applied ? (
        <PageState q={query}>
          {(data) => (
            <>
              <ServerResult
                data={isRecord(data) && Array.isArray(data.items) ? data.items : data}
                onSelect={(record, collection) =>
                  onSelect({ op, record, resource: collection && collection !== 'items' ? collection : resultResource(op), input })
                }
              />
              {isRecord(data) && cursorName ? (
                <PCard>
                  <Pager
                    shown={Array.isArray(data.items) ? data.items.length : 0}
                    pager={pager}
                    nextCursor={
                      typeof data.nextCursor === 'string' ? data.nextCursor : typeof data.nextAfter === 'string' ? data.nextAfter : null
                    }
                    total={null}
                  />
                </PCard>
              ) : null}
              {isRecord(data) &&
              Array.isArray(data.items) &&
              Object.keys(data).some((k) => !['items', 'nextCursor', 'nextAfter'].includes(k)) ? (
                <PCard>
                  <ServerResult
                    data={Object.fromEntries(Object.entries(data).filter(([k]) => !['items', 'nextCursor', 'nextAfter'].includes(k)))}
                  />
                </PCard>
              ) : null}
            </>
          )}
        </PageState>
      ) : (
        <Box tone="info">{t('Choose the exact target and filters, then apply to load server data.')}</Box>
      )}
    </div>
  );
}

export function OperationDialog({
  op,
  binding,
  params,
  selection,
  onClose,
  onNext,
  related = [],
}: {
  op: Operation;
  binding: ScreenBinding;
  params: Record<string, string>;
  selection?: Selection;
  onClose: () => void;
  onNext?: (op: Operation, selection: Selection) => void;
  related?: Operation[];
}) {
  const { t, lang } = useI18n();
  const auth = useAuth();
  const { meta } = usePage();
  const qc = useQueryClient();
  const [input, setInput] = useState(() => carryServerValues(op, routeInput(op, params, binding), selection));
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  useRateLimitReset(failure, setFailure);
  const [result, setResult] = useState<unknown>(undefined);
  const [completed, setCompleted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState('');
  const isRead = op.method === 'GET';
  const block = useMutationBlock({
    perm: op.capability,
    maintenanceExempt: maintenanceControl(op),
  });
  const selfApproval = /\/approve$/.test(op.path) && selection?.record.requesterAdminId === auth.session?.id;
  const unsupportedRecovery = sharedDeletionRecovery(op, selection?.record);
  const target = String(input.path?.id ?? (isRecord(input.body) ? (input.body.targetId ?? input.body.targetAdminId ?? '') : ''));
  const dangerous = /delete|\/execute$|\/apply$|\/reopen$|\/refund$|\/write-off$|\/send$|\/kill$/.test(op.path);
  const errors = Object.fromEntries((failure?.details ?? []).map((d) => [d.path, d.code]));
  const intent = intentFingerprint(op.id, target, input);
  const cursorName = op.parameters.find((p) => p.in === 'query' && ['cursor', 'after'].includes(p.name))?.name;
  const [previous, setPrevious] = useState<Array<string | undefined>>([]);
  const polling = useAdminQuery(['contract', 'dialog-status', op.id, input], (signal) => submitOperation(op, input, { signal }), {
    enabled: completed && isRead && /job-controls|backups|restores|reports|approvals|deletion-requests/.test(op.path) && shouldPoll(result),
    retry: false,
    refetchInterval: (q) => (!q.state.error && shouldPoll(q.state.data) ? 5000 : false),
  });
  const displayedResult = polling.data ?? result;
  const page = async (next?: string, back = false) => {
    if (!cursorName) return;
    const query = { ...input.query };
    if (next) query[cursorName] = next;
    else delete query[cursorName];
    const request = { ...input, query };
    setBusy(true);
    setFailure(null);
    try {
      const data = await submitOperation(op, request);
      setPrevious((stack) => (back ? stack.slice(0, -1) : [...stack, input.query?.[cursorName] as string | undefined]));
      setInput(request);
      setResult(data);
    } catch (e) {
      setFailure(asFailure(e));
      auth.report(e);
    } finally {
      setBusy(false);
    }
  };
  const submit = async () => {
    if (unsupportedRecovery) return;
    setFailure(null);
    const issues = requestIssues(op, input);
    if (issues.length) {
      setFailure(new ApiFailure({ kind: 'validation', details: issues }));
      return;
    }
    if (dangerous && target && confirmed !== target) return;
    setBusy(true);
    try {
      const out = await submitOperation(op, input, { idempotencyKey: idempotencyKeyFor(intent) });
      setResult(out);
      setCompleted(true);
      releaseIdempotencyKey(intent);
      if (!isRead) await qc.invalidateQueries({ predicate: (q) => !q.queryKey.includes('provisional') });
    } catch (e) {
      const f = asFailure(e);
      setFailure(f);
      if (['validation', 'forbidden', 'conflict', 'not_found'].includes(f.kind)) releaseIdempotencyKey(intent);
      auth.report(f);
    } finally {
      setBusy(false);
    }
  };
  const safeResult = result && isRecord(result) && result.blob instanceof Blob ? (result as unknown as Download) : null;
  const download = async () => {
    setBusy(true);
    setFailure(null);
    try {
      const fresh = await submitOperation(op, input);
      if (isRecord(fresh) && fresh.blob instanceof Blob) saveDownload(fresh as unknown as Download);
      else if (
        isRecord(fresh) &&
        fresh.state === 'READY' &&
        typeof fresh.content === 'string' &&
        typeof fresh.expiresAt === 'string' &&
        Date.parse(fresh.expiresAt) > Date.now()
      )
        saveDownload({
          blob: new Blob([fresh.content], { type: fresh.format === 'CSV' ? 'text/csv' : 'application/json' }),
          filename: `admin-report.${fresh.format === 'CSV' ? 'csv' : 'json'}`,
        });
      else throw new ApiFailure({ kind: 'not_found' });
    } catch (e) {
      setFailure(asFailure(e));
      auth.report(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open
      wide
      busy={busy}
      title={operationLabel(op, lang)}
      onClose={onClose}
      footer={
        completed ? (
          <Button onClick={onClose}>{t('Close')}</Button>
        ) : (
          <>
            <Button disabled={busy} onClick={onClose}>
              {t('Cancel')}
            </Button>
            <Button
              variant={dangerous ? 'danger' : 'primary'}
              loading={busy}
              disabled={
                busy ||
                !!block ||
                selfApproval ||
                unsupportedRecovery ||
                (dangerous && !!target && confirmed !== target) ||
                failure?.kind === 'rate_limited'
              }
              title={block}
              onClick={() => void submit()}
            >
              {t(isRead ? 'Load server result' : 'Confirm')}
            </Button>
          </>
        )
      }
    >
      {!isRead ? (
        <Box tone="warning">
          {t('Recent MFA and current revisions are enforced by the server. Review the exact target and impact before confirming.')}
        </Box>
      ) : null}
      {selfApproval ? <Box tone="danger">{t('You created this request. A different operator must review it.')}</Box> : null}
      {unsupportedRecovery ? (
        <Box tone="warning">{t('Admin recovery is available only for Personal account deletion requests.')}</Box>
      ) : null}
      {failure ? (
        <FailureBlock
          error={failure}
          meta={meta}
          onRetry={
            failure.kind === 'conflict'
              ? () => {
                  void qc.invalidateQueries({ queryKey: ['contract'] });
                  onClose();
                }
              : undefined
          }
        />
      ) : null}
      {polling.isError ? <FailureBlock error={polling.error} meta={meta} onRetry={() => void polling.refetch()} /> : null}
      {!completed ? (
        <div className="col" style={{ gap: 12 }}>
          {op.parameters.some((p) => p.in === 'path') ? (
            <ContractFields
              schema={parameterSchema(op, 'path')}
              value={input.path}
              onChange={(v) => {
                setInput((old) => ({ ...old, path: v as Record<string, unknown> }));
                setFailure(null);
              }}
              path="path"
              errors={errors}
            />
          ) : null}
          {op.parameters.some((p) => p.in === 'query') ? (
            <ContractFields
              schema={parameterSchema(op, 'query')}
              value={input.query}
              onChange={(v) => {
                setInput((old) => ({ ...old, query: v as Record<string, unknown> }));
                setFailure(null);
              }}
              path="query"
              errors={errors}
            />
          ) : null}
          {op.body ? (
            <ContractFields
              schema={op.body}
              value={input.body}
              onChange={(body) => {
                setInput((old) => ({ ...old, body }));
                setFailure(null);
              }}
              path="body"
              errors={errors}
            />
          ) : null}
          {dangerous && target ? (
            <Fld label="Type the exact target ID to confirm">
              <Inp ltr value={confirmed} onValue={setConfirmed} />
              <Ltr>{target}</Ltr>
            </Fld>
          ) : null}
        </div>
      ) : (
        <>
          <Box tone="info">
            {t(isRecord(result) && typeof result.queuedDeliveryId === 'string' ? 'Queued, not completed' : 'Server result')}
          </Box>
          {safeResult ? (
            <Button icon="download" loading={busy} disabled={busy} onClick={() => void download()}>
              {t('Download (audited)')}
            </Button>
          ) : (
            <OutcomeView op={op} data={displayedResult} />
          )}
          {isRead && cursorName && isRecord(displayedResult) ? (
            <div className="row wrap" style={{ gap: 8 }}>
              <Button disabled={busy || !previous.length} onClick={() => void page(previous.at(-1), true)}>
                {t('Previous')}
              </Button>
              <Button
                disabled={busy || typeof (displayedResult.nextCursor ?? displayedResult.nextAfter) !== 'string'}
                onClick={() => void page(String(displayedResult.nextCursor ?? displayedResult.nextAfter))}
              >
                {t('Next')}
              </Button>
            </div>
          ) : null}
          {isRecord(displayedResult) && displayedResult.state === 'READY' && typeof displayedResult.content === 'string' ? (
            <Button icon="download" loading={busy} disabled={busy} onClick={() => void download()}>
              {t('Download report')}
            </Button>
          ) : null}
          {isRecord(displayedResult) && onNext ? (
            <PCard title="Next steps">
              <div className="row wrap" style={{ gap: 8 }}>
                {related
                  .filter((next) => next.id !== op.id)
                  .map((next) => (
                    <ActBtn
                      key={next.id}
                      label={operationLabel(next, lang)}
                      perm={next.capability}
                      disabled={sharedDeletionRecovery(next, displayedResult)}
                      title={
                        sharedDeletionRecovery(next, displayedResult)
                          ? t('Admin recovery is available only for Personal account deletion requests.')
                          : undefined
                      }
                      maintenanceExempt={maintenanceControl(next)}
                      onClick={() => onNext(next, { op, record: displayedResult, resource: resultResource(op), input })}
                    />
                  ))}
              </div>
            </PCard>
          ) : null}
          {isRecord(displayedResult) && shouldPoll(displayedResult) ? (
            <Box tone="info">
              {t('The request is durable. Refresh its status in the owning module; queued or approved does not mean execution completed.')}
            </Box>
          ) : null}
        </>
      )}
    </Dialog>
  );
}

function OutcomeView({ op, data }: { op: Operation; data: unknown }) {
  const { t } = useI18n();
  if (op.id === 'platformAdminP7_post_analytics_query')
    return <AnalyticsSnapshot data={data as ResponseOf<'platformAdminP7_post_analytics_query'>} />;
  if (op.id === 'platformAdminP7_post_analytics_compare') {
    const comparison = data as ResponseOf<'platformAdminP7_post_analytics_compare'>;
    return (
      <div className="grid g2">
        <PCard title={t('Current')}>
          <AnalyticsSnapshot data={comparison.current} />
        </PCard>
        <PCard title={t('Previous')}>
          <AnalyticsSnapshot data={comparison.previous} />
        </PCard>
      </div>
    );
  }
  return (
    <ServerResult
      data={
        isRecord(data) && op.path.includes('/analytics/reports/')
          ? Object.fromEntries(Object.entries(data).filter(([key]) => key !== 'content'))
          : data
      }
    />
  );
}
