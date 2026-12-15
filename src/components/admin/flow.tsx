'use client';
/**
 * ReasonDialog + SensitiveActionConfirm + AsyncActionState (spec §1.3, §3.1).
 * Port of prototype flow(). Differences required by the spec: no client-side
 * PIN/OTP (recent MFA is enforced by the server, which returns 403 when stale),
 * a stable Idempotency-Key per confirmed intent (reused on manual retry), no
 * automatic retries, and every server outcome rendered honestly.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Button, Icon } from '@/components/og';
import { asFailure, type ApiFailure } from '@/api/errors';
import { useAuth } from '@/core/auth';
import { useRateLimitReset } from '@/core/data';
import { onRealmReset } from '@/api/events';
import { useI18n, type TKey } from '@/core/prefs';
import { idempotencyKeyFor, intentFingerprint, releaseIdempotencyKey } from '@/lib/idempotency';
import { Fld, Inp, Ta } from './forms';
import { Dialog, useToast } from './overlay';
import { Box, DiffTable, GoLink, Kv, Ltr, RequestIdCode, Well } from './flow-bits';

export type FlowOutcome = { kind: 'confirmed' | 'queued' | 'pending_approval' | 'scheduled'; reference?: string; message?: ReactNode };

export interface FlowValues {
  reason: string;
  note: string;
  values: Record<string, string>;
  idempotencyKey: string;
}

export interface FlowSpec {
  title: TKey;
  lead?: TKey;
  /** Exact single target. */
  target: ReactNode;
  targetId?: string;
  current?: Array<[TKey, ReactNode]>;
  impact?: TKey[];
  diff?: Array<[TKey, ReactNode, ReactNode]>;
  /** Extra inputs (expiry, role, …) rendered between diff and reason. */
  fields?: (v: Record<string, string>, set: (k: string, val: string) => void, errors: Record<string, string>) => ReactNode;
  initial?: Record<string, string>;
  /** false → single internal, audited reason. */
  publicReason?: boolean;
  noReason?: boolean;
  internal?: boolean;
  confirmText?: string;
  /** Server enforces recent MFA (≤ 5 min) for this action. */
  mfa?: boolean;
  /** Second-operator approval required (server-side). */
  approval?: boolean;
  /** Server-sourced revision used for optimistic concurrency. */
  revision?: number | string;
  confirm?: TKey;
  danger?: boolean;
  icon?: string;
  done?: TKey;
  /** Identifies the operation for idempotency fingerprints and errors. */
  action: string;
  validate?: (v: FlowValues) => Record<string, string> | null;
  run: (v: FlowValues) => Promise<FlowOutcome | void>;
  onDone?: (o: FlowOutcome) => void;
  /** Called on 409/412 to refetch the latest server state. */
  onConflict?: () => void;
  /** Explains a 409 that may not be a stale revision (for example a duplicate key); return null for the default revision copy. */
  conflictMessage?: (f: ApiFailure) => TKey | null;
}

interface FlowApi {
  open: (spec: FlowSpec) => void;
}
const FlowCtx = createContext<FlowApi>({ open: () => undefined });

export function FlowProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ spec: FlowSpec; path: string; n: number } | null>(null);
  useEffect(() => onRealmReset(() => setState(null)), []);
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);
  // A dialog never survives navigation.
  const spec = state && state.path === pathname ? state.spec : null;
  const api = useMemo<FlowApi>(
    () => ({
      open: (s) => setState((cur) => ({ spec: s, path: pathRef.current, n: (cur?.n ?? 0) + 1 })),
    }),
    [],
  );
  return (
    <FlowCtx.Provider value={api}>
      {children}
      {spec ? <FlowDialog key={state!.n} spec={spec} onClose={() => setState(null)} /> : null}
    </FlowCtx.Provider>
  );
}

export function useFlow(): FlowApi['open'] {
  return useContext(FlowCtx).open;
}

const FIELD_LABELS: Record<string, TKey> = { reason: 'Reason', expiresAt: 'Expiry', internalNote: 'Internal note (operators only)' };

function FlowDialog({ spec, onClose }: { spec: FlowSpec; onClose: () => void }) {
  const { t, tf } = useI18n();
  const toast = useToast();
  const auth = useAuth();
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [confirm, setConfirm] = useState('');
  const [values, setValues] = useState<Record<string, string>>(spec.initial ?? {});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  useRateLimitReset(failure, setFailure);

  const input = { reason: reason.trim(), note: note.trim(), values };
  const fingerprint = intentFingerprint(spec.action, String(spec.targetId ?? spec.revision ?? ''), { ...input, revision: spec.revision });
  const idemKey = idempotencyKeyFor(fingerprint);

  const set = useCallback((k: string, v: string) => setValues((cur) => ({ ...cur, [k]: v })), []);

  const submit = async () => {
    const errs: Record<string, string> = {};
    if (!spec.noReason && !input.reason) errs.reason = t('A reason is required.');
    if (spec.confirmText && confirm.trim() !== spec.confirmText) errs.confirm = t('Confirmation text does not match the target.');
    const v: FlowValues = { ...input, idempotencyKey: idemKey };
    Object.assign(errs, spec.validate?.(v) ?? {});
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setFailure(null);
    try {
      const out = (await spec.run(v)) ?? { kind: 'confirmed' as const };
      releaseIdempotencyKey(fingerprint);
      onClose();
      const ref = out.reference ? (
        <>
          {' '}
          · <Ltr>{out.reference}</Ltr>
        </>
      ) : null;
      if (out.kind === 'pending_approval')
        toast(
          <>
            {t('Pending approval')}
            {ref} · {t('nothing changes until a second reviewer approves')}
          </>,
          'info',
        );
      else if (out.kind === 'queued')
        toast(
          <>
            {t('Queued, not completed')}
            {ref} · {t('track progress in Jobs')}
          </>,
          'info',
        );
      else if (out.kind === 'scheduled')
        toast(
          <>
            {t('Scheduled')}
            {ref}
          </>,
          'info',
        );
      else
        toast(
          out.message ?? (
            <>
              {t(spec.done ?? 'Server confirmed')}
              {out.reference ? (
                <>
                  {' '}
                  · {t('Audit')} <Ltr>{out.reference}</Ltr>
                </>
              ) : null}
            </>
          ),
        );
      spec.onDone?.(out);
    } catch (e) {
      const f = asFailure(e);
      setFailure(f);
      if (f.kind === 'unauthorized') {
        auth.report(f);
        onClose();
      }
      if (f.kind === 'validation') {
        const fe: Record<string, string> = {};
        for (const d of f.details) fe[d.path || 'form'] = d.code;
        setErrors(fe);
      }
      // Definitive rejections: the same intent must not be resent with the same key.
      if (f.kind === 'validation' || f.kind === 'forbidden' || f.kind === 'conflict' || f.kind === 'not_found') releaseIdempotencyKey(fingerprint);
    } finally {
      setBusy(false);
    }
  };

  const fieldErr = (k: string) => (errors[k] ? errors[k] : null);
  const formErrors = Object.entries(errors).filter(([k]) => !['reason', 'confirm'].includes(k));

  return (
    <Dialog
      open
      kind="modal"
      title={t(spec.title)}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button variant={spec.danger ? 'danger' : 'primary'} icon={busy ? 'refresh' : spec.icon} onClick={submit} disabled={busy || failure?.kind === 'rate_limited'} aria-busy={busy || undefined}>
            {busy ? t('Submitting… waiting for server') : t(spec.confirm ?? 'Confirm')}
          </Button>
        </>
      }
    >
      {spec.lead ? (
        <p className="t2" style={{ margin: 0, fontSize: 13 }}>
          {t(spec.lead)}
        </p>
      ) : null}
      <Well>
        <Kv pairs={[['Target', spec.target], ...(spec.current ?? [])]} />
      </Well>
      {spec.impact ? (
        <Box tone="warning">
          <b>{t('What will change')}</b>
          <ul style={{ margin: '6px 0 0', paddingInlineStart: 18 }}>
            {spec.impact.map((x) => (
              <li key={x}>{t(x)}</li>
            ))}
          </ul>
        </Box>
      ) : null}
      {spec.diff ? <DiffTable rows={spec.diff} /> : null}
      {spec.fields?.(values, set, errors)}
      {spec.noReason ? null : (
        <Fld label={spec.publicReason === false ? 'Reason (internal, audited)' : 'Public reason (visible to the affected user)'} req err={fieldErr('reason') as TKey | null}>
          <Ta required name="reason" value={reason} onValue={setReason} invalid={!!errors.reason} maxLength={500} ph="Explain what happened and what the user can do next" />
        </Fld>
      )}
      {spec.internal !== false && !spec.noReason ? (
        <Fld label="Internal note (operators only)" opt>
          <Ta name="note" rows={2} value={note} onValue={setNote} maxLength={2000} />
        </Fld>
      ) : null}
      {spec.confirmText ? (
        <Fld
          label={
            <>
              {t('Type')}{' '}
              <span dir="ltr">
                <b>{spec.confirmText}</b>
              </span>{' '}
              {t('to confirm the exact target')}
            </>
          }
          req
          err={fieldErr('confirm') as TKey | null}
        >
          <Inp mono name="confirm" value={confirm} onValue={setConfirm} invalid={!!errors.confirm} ph={spec.confirmText} />
        </Fld>
      ) : null}
      <div className="row wrap metaline" style={{ gap: 8 }}>
        <Icon name="refresh" size="sm" />
        {spec.revision != null ? (
          <span>
            {t('Preflight revision')}{' '}
            <code className="mono" dir="ltr">
              {String(spec.revision)}
            </code>{' '}
            · {t('fetched from server just now')}
          </span>
        ) : null}
        <span className="f1" />
        <span>
          {t('Idempotency key')}{' '}
          <code className="mono" dir="ltr">
            {idemKey.slice(0, 13)}
          </code>
        </span>
      </div>
      {spec.mfa ? (
        <Well style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <b className="row" style={{ gap: 8 }}>
            <Icon name="shield" size="sm" className="acc-c" />
            {t('Recent MFA required')}
          </b>
          <span className="sub">{t('The server requires an MFA verification from the last 5 minutes for this action. If yours is older, the request is rejected with 403 and nothing changes — sign in again to refresh it.')}</span>
        </Well>
      ) : null}
      {spec.approval ? (
        <Box tone="info" icon="users">
          {t('Second-operator approval required. After you submit, the action stays “Pending approval” until a different reviewer approves it. You cannot approve your own request.')}
        </Box>
      ) : null}
      {formErrors.length ? (
        <Box tone="danger">
          {t('Fix these before submitting')}: {formErrors.map(([k, c]) => `${t(FIELD_LABELS[k] ?? k)} (${c})`).join(' · ')}
        </Box>
      ) : null}
      {failure ? <FlowFailure f={failure} onConflict={spec.onConflict} conflictMessage={spec.conflictMessage} close={onClose} tf={tf} /> : null}
    </Dialog>
  );
}

function FlowFailure({
  f,
  onConflict,
  conflictMessage,
  close,
  tf,
}: {
  f: ApiFailure;
  onConflict?: () => void;
  conflictMessage?: (f: ApiFailure) => TKey | null;
  close: () => void;
  tf: (s: TKey, v: Record<string, string | number>) => string;
}) {
  const { t } = useI18n();
  switch (f.kind) {
    case 'validation':
      return (
        <Box tone="danger">
          <b>{t('Validation failed (422).')}</b> {t('Your input is kept.')}
        </Box>
      );
    case 'conflict': {
      const specific = conflictMessage?.(f);
      return (
        <Box
          tone="warning"
          action={
            onConflict ? (
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  onConflict();
                  close();
                }}
              >
                {t('Refresh & reapply')}
              </Button>
            ) : undefined
          }
        >
          {specific ? (
            <>
              <b>{t('The server rejected this change (409).')}</b> {t(specific)}
            </>
          ) : (
            <>
              <b>{t('Someone else changed this record (409 revision conflict).')}</b> {t('Your changes were not saved. Compare the current server state, then reapply.')}
            </>
          )}
        </Box>
      );
    }
    case 'forbidden':
      return (
        <Box tone="danger" action={<GoLink label="Sign in again" />}>
          <b>{t('The server rejected this action (403).')}</b> {t('Either your role lacks the capability or your MFA verification is older than 5 minutes. Nothing changed.')}
        </Box>
      );
    case 'rate_limited':
      return (
        <Box tone="warning">
          <b>{t('Too many requests (429).')}</b> {tf('Try again in {seconds}s.', { seconds: f.retryAfter ?? 30 })} {t('Nothing was submitted twice.')}
        </Box>
      );
    case 'not_connected':
      return <Box tone="warning">{t('Not connected yet — backend contract pending. No request will be sent.')}</Box>;
    case 'network':
    case 'offline':
      return (
        <Box tone="danger">
          <b>{t('The request may not have reached the server.')}</b> {t('Retrying sends the same idempotency key, so the action is applied at most once.')}
        </Box>
      );
    case 'maintenance':
      return <Box tone="warning">{t('Read-only maintenance is active. You can view data; changes are disabled here and blocked by the server.')}</Box>;
    default:
      return (
        <Box tone="danger">
          <b>{tf('Server returned {status}. Nothing was changed.', { status: f.status ?? 500 })}</b> {t('Request ID')} <RequestIdCode id={f.requestId} />
        </Box>
      );
  }
}
