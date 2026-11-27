'use client';
/** DetailHeader, ExportAction, VersionTimeline, SuspensionFields — ports of p1.js shared builders. */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Avatar, Button, Icon } from '@/components/og';
import { asFailure } from '@/api/errors';
import { useRole } from '@/core/auth';
import { useI18n, usePrefs, type TKey } from '@/core/prefs';
import { toCsv } from '@/lib/csv';
import { zonedLocalToUtc } from '@/lib/format';
import { can } from '@/lib/permissions';
import { Fld, Inp, RadioCards, Sel } from './forms';
import { Dialog, useToast } from './overlay';
import { Box, Checklist, IdCopy, Kv, Ltr, PCard, Time, Timeline } from './primitives';

export function DetailHeader({
  avatar,
  title,
  id,
  state,
  meta,
  actions,
  audit = true,
  extra,
}: {
  avatar?: string;
  title: ReactNode;
  id: string;
  state?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  audit?: boolean;
  extra?: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <PCard>
      <div className="row wrap" style={{ gap: 14, alignItems: 'flex-start' }}>
        {avatar ? <Avatar name={avatar} /> : null}
        <div className="col f1" style={{ minWidth: 240, gap: 6 }}>
          <div className="row wrap" style={{ gap: 8 }}>
            <b className="h2">{title}</b>
            {state}
          </div>
          <div className="metaline">
            <IdCopy id={id} />
            {meta}
            {audit ? (
              <Link href={`/audit?target=${encodeURIComponent(id)}`}>
                <Icon name="list" size="sm" /> {t('Audit trail')}
              </Link>
            ) : null}
          </div>
        </div>
        <div className="row wrap" style={{ gap: 8 }}>
          {actions}
        </div>
      </div>
      {extra}
    </PCard>
  );
}

/** Minimal RFC 4180 parser for re-escaping server CSV before saving. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** Re-serializes CSV with formula-injection protection on every cell. */
export function hardenCsv(text: string): string {
  const rows = parseCsv(text);
  if (!rows.length) return '';
  return toCsv(rows[0], rows.slice(1));
}

export function saveText(name: string, text: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob(['﻿', text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * ExportAction (spec §1.3): separate capability check, scope preview, bounded
 * size, formula-injection protection, server-generated file.
 * `run` returns CSV text (downloaded immediately) or a queued reference.
 */
export function ExportAction({
  name,
  perm,
  scope,
  cols,
  rows,
  run,
  connected = true,
  fileName,
}: {
  name: TKey;
  perm: string;
  scope?: string;
  cols?: string;
  rows?: number | null;
  run: () => Promise<string | { queued: string }>;
  connected?: boolean;
  fileName?: string;
}) {
  const { t, tf, n } = useI18n();
  const role = useRole();
  const toast = useToast();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const allowed = can(role, perm);
  const go = async () => {
    setBusy(true);
    try {
      const r = await run();
      if (typeof r === 'string') {
        saveText(fileName ?? `${name.toLowerCase().replace(/\W+/g, '-')}.csv`, hardenCsv(r));
        toast(t('Downloaded'));
      } else
        toast(
          <>
            {t('Export queued, not ready yet')} · <Ltr>{r.queued}</Ltr> · {t('you will be notified when the file is ready')}
          </>,
          'info',
        );
      setOpen(false);
    } catch (e) {
      const f = asFailure(e);
      toast(f.kind === 'forbidden' ? tf('Required capability: {perm}', { perm }) : f.kind === 'not_connected' ? t('Not connected yet — backend contract pending. No request will be sent.') : tf('Server returned {status}. Nothing was changed.', { status: f.status ?? 500 }), 'danger');
    } finally {
      setBusy(false);
    }
  };
  const why = !allowed ? tf('Required capability: {perm}', { perm }) : !connected ? t('Not connected yet — backend contract pending. No request will be sent.') : '';
  return (
    <>
      <Button icon="download" size="sm" disabled={!!why} title={why || t('Requires the separate admin.dashboard.export capability')} onClick={() => setOpen(true)}>
        {t('Download CSV')}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={`${t('Export')} ${t(name)}`}
        busy={busy}
        footer={
          <>
            <Button onClick={() => setOpen(false)} disabled={busy}>
              {t('Cancel')}
            </Button>
            <Button variant="primary" icon="download" loading={busy} onClick={go}>
              {t('Generate export')}
            </Button>
          </>
        }
      >
        <Box tone="info">{t('Exports require a separate export capability. The file is generated by the server, scoped to your current filters, and bounded in size.')}</Box>
        <Kv
          pairs={[
            ['Dataset', t(name)],
            ['Scope', <code key="s" className="mono" dir="ltr">{scope ?? pathname}</code>],
            rows != null ? ['Rows (preview)', <Ltr key="r">{n(rows)}</Ltr>] : null,
            cols ? ['Columns', <span key="c" dir="ltr">{cols}</span>] : null,
            ['Format', 'CSV (UTF-8)'],
          ]}
        />
        <Checklist
          items={[
            [true, 'Formula injection protection: cells starting with = + - @ are escaped'],
            [true, 'No secrets, private content or internal notes are included'],
          ]}
        />
      </Dialog>
    </>
  );
}

export function VersionTimeline({ versions }: { versions: Array<{ v: string; state: string; actor: string; at: string; note?: TKey }> }) {
  const { t } = useI18n();
  return (
    <Timeline
      items={versions.map((x) => ({
        t: `${t('Version')} ${x.v} · ${t(x.state)}`,
        tone: x.state === 'published' ? 'ok' : x.state === 'draft' ? 'p' : x.state === 'scheduled' ? 'info' : x.state === 'pending approval' ? 'warn' : '',
        m: (
          <>
            {x.actor} · <Time iso={x.at} />
            {x.note ? ` · ${t(x.note)}` : ''}
          </>
        ),
      }))}
    />
  );
}

/** Suspension type + expiry in the display timezone, stored as UTC. */
export function SuspensionFields({ v, set, errors }: { v: Record<string, string>; set: (k: string, val: string) => void; errors: Record<string, string> }) {
  const { tf } = useI18n();
  const { prefs } = usePrefs();
  const type = v.stype ?? 'temp';
  return (
    <>
      <Fld label="Suspension type" group>
        <RadioCards
          name="stype"
          value={type}
          onValue={(x) => set('stype', x)}
          opts={[
            ['temp', 'Temporary', 'Ends automatically at the expiry you set'],
            ['indef', 'Indefinite', 'Stays until an operator reactivates'],
          ]}
        />
      </Fld>
      {type === 'temp' ? (
        <Fld label="Expires" req err={(errors.expiresAt ? 'Expiry must be in the future' : null) as TKey | null} help={tf('{tz}. Stored as UTC.', { tz: prefs.tz }) as TKey}>
          <Inp type="datetime-local" value={v.expiresLocal ?? ''} onValue={(x) => set('expiresLocal', x)} invalid={!!errors.expiresAt} ltr />
        </Fld>
      ) : null}
    </>
  );
}

/** Validates and converts SuspensionFields values to the contract's optional `expiresAt`. */
export function suspensionExpiry(v: Record<string, string>, tz: string): { expiresAt?: string; error?: string } {
  if ((v.stype ?? 'temp') === 'indef') return {};
  const iso = v.expiresLocal ? zonedLocalToUtc(v.expiresLocal, tz) : null;
  if (!iso || new Date(iso).getTime() <= Date.now()) return { error: 'invalid' };
  return { expiresAt: iso };
}

export { Sel };
