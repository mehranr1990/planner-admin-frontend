'use client';

import { useState, type ReactNode } from 'react';
import { useI18n } from '@/core/prefs';
import { contractLabel } from '@/i18n/contract-labels';
import { Button } from '@/components/og';
import { Box, Kv, Ltr, PCard, Tag, Time } from './primitives';
import { DTable } from './table';
import { Dialog } from './overlay';
import type { ResponseOf } from '@/api/contracts';
import { formatDayLabel } from '@/lib/format';
import { LineChart } from './charts';
import { Kpis } from './primitives';

export type ServerRecord = Record<string, unknown>;
export const isRecord = (value: unknown): value is ServerRecord => !!value && typeof value === 'object' && !Array.isArray(value);

/** Exact decimal rendering. Intl only sees an integer BigInt, never a monetary Number. */
export function formatMinorUnits(amount: string, currency: string, lang: 'en' | 'fa'): string {
  if (!/^-?\d+$/.test(amount) || !/^[A-Z]{3}$/.test(currency)) return amount;
  const locale = lang === 'fa' ? 'fa-IR' : 'en-GB';
  const digits = new Intl.NumberFormat(locale, { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  const negative = amount.startsWith('-');
  const absolute = amount.replace(/^-/, '').padStart(digits + 1, '0');
  const whole = digits ? absolute.slice(0, -digits) : absolute;
  const fraction = digits ? absolute.slice(-digits) : '';
  const numeric = new Intl.NumberFormat(locale).format(BigInt(whole));
  const decimal = new Intl.NumberFormat(locale).formatToParts(1.1).find((p) => p.type === 'decimal')?.value ?? '.';
  const localDigits = [...fraction].map((d) => new Intl.NumberFormat(locale, { useGrouping: false }).format(Number(d))).join('');
  return `${currency} ${negative ? '−' : ''}${numeric}${digits ? `${decimal}${localDigits}` : ''}`;
}
const MONEY =
  /^(amount|subtotal|total|tax|fee|discount|collected|outstanding|receivables|mrr|arr|netCash|invoiceCharges|credit|refunds|writeOffMaximum)$/;

export function ServerValue({ value, name = '', currency }: { value: unknown; name?: string; currency?: string }) {
  const { t, n, lang } = useI18n();
  // A null catalog reference is a record filed with legacy free text, not missing data.
  if (value === null && (name === 'categoryId' || name === 'reasonId')) return <Tag label="Legacy text only" />;
  if (value === null || value === undefined) return <Tag label="UNKNOWN" tone="warn" />;
  if (typeof value === 'boolean') return <Tag label={value ? 'Yes' : 'No'} />;
  if (typeof value === 'number') return <Ltr>{n(value)}</Ltr>;
  if (typeof value === 'string') {
    if (value === 'UNKNOWN') return <Tag label="UNKNOWN" tone="warn" />;
    if (currency && MONEY.test(name) && /^-?\d+$/.test(value)) return <Ltr>{formatMinorUnits(value, currency, lang)}</Ltr>;
    if (/^\d{4}-\d\d-\d\dT/.test(value) && Number.isFinite(Date.parse(value))) return <Time iso={value} />;
    if (/^[A-Z][A-Z_]+$/.test(value))
      return (
        <Tag
          raw
          label={contractLabel(value, lang)}
          tone={
            // Evidence that is pending or unavailable is not a malware verdict; it is only not downloadable.
            value === 'UNKNOWN' ||
            value === 'PARTIAL' ||
            value === 'SUPPRESSED' ||
            value === 'SCAN_PENDING' ||
            value === 'PROCESSING' ||
            value === 'UNAVAILABLE'
              ? 'warn'
              : value === 'FAILED' || value === 'DENIED'
                ? 'dng'
                : ''
          }
        />
      );
    return (
      <span
        dir={/id$|fingerprint|digest|currency|key$/i.test(name) ? 'ltr' : 'auto'}
        style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}
      >
        {value || t('No value')}
      </span>
    );
  }
  return <ServerResult data={value} name={name} currency={currency} />;
}

export function ServerResult({
  data,
  name = '',
  currency: inherited,
  onSelect,
  depth = 0,
}: {
  data: unknown;
  name?: string;
  currency?: string;
  onSelect?: (record: ServerRecord, collection?: string) => void;
  depth?: number;
}) {
  const { t, lang } = useI18n();
  const [selected, setSelected] = useState<ServerRecord | null>(null);
  const title = contractLabel(name || 'details', lang);
  if (depth > 25) return <span className="sub">{t('Unavailable')}</span>;
  if (Array.isArray(data)) {
    const rows = data.map((item, i) => ({
      ...(isRecord(item) ? item : { value: item }),
      id: isRecord(item) && typeof item.id === 'string' ? item.id : `row-${i}`,
      __value: item,
    }));
    const keys = [...new Set(data.flatMap((item) => (isRecord(item) ? Object.keys(item) : ['value'])))]
      .filter((k) => data.some((item) => !isRecord(item) || item[k] === null || typeof item[k] !== 'object'))
      .slice(0, 7);
    return (
      <>
        <DTable<{ id: string; __value: unknown }>
          title={title}
          rows={rows}
          nopager
          cols={keys.map((k) => ({
            k,
            l: contractLabel(k, lang),
            r: (row) => (
              <ServerValue
                value={
                  isRecord(row.__value)
                    ? row.__value.suppressed === true && typeof row.__value[k] === 'number'
                      ? null
                      : row.__value[k]
                    : row.__value
                }
                name={k}
                currency={isRecord(row.__value) && typeof row.__value.currency === 'string' ? row.__value.currency : inherited}
              />
            ),
          }))}
          actions={(row) => (
            <Button
              size="sm"
              onClick={() => {
                const record = isRecord(row.__value) ? row.__value : { value: row.__value };
                if (onSelect) onSelect(record, name);
                else setSelected(record);
              }}
            >
              {t('Open')}
            </Button>
          )}
        />
        {selected ? (
          <Dialog open wide title={title} onClose={() => setSelected(null)}>
            <ServerResult data={selected} depth={depth + 1} />
          </Dialog>
        ) : null}
      </>
    );
  }
  if (!isRecord(data)) return <ServerValue value={data} name={name} currency={inherited} />;
  if (data.available === false || data.suppressed === true)
    return (
      <div className="col" style={{ gap: 12 }}>
        <Box tone="warning">{t(data.suppressed === true ? 'Suppressed by the server privacy policy' : 'Unavailable')}</Box>
        {data.reason ? <span dir="auto">{String(data.reason)}</span> : null}
        {Object.entries(data)
          .filter(([k]) => !['available', 'reason', 'suppressed'].includes(k))
          .map(([k, v]) => (
            <PCard key={k} title={contractLabel(k, lang)}>
              <ServerResult data={data.suppressed === true ? null : v} name={k} onSelect={onSelect} depth={depth + 1} />
            </PCard>
          ))}
      </div>
    );
  const currency = typeof data.currency === 'string' ? data.currency : inherited;
  const scalar: Array<[string, ReactNode]> = Object.entries(data)
    .filter(([, v]) => !isRecord(v) && !Array.isArray(v))
    .map(([k, v]) => [contractLabel(k, lang), <ServerValue key={k} value={v} name={k} currency={currency} />]);
  const nested = Object.entries(data).filter(([, v]) => isRecord(v) || Array.isArray(v));
  return (
    <div className="col" style={{ gap: 14 }}>
      {data.internal === true ? <Box tone="warning">{t('Internal note (operators only)')}</Box> : null}
      {scalar.length ? <Kv pairs={scalar} /> : null}
      {nested.map(([key, value]) => (
        <PCard key={key} title={contractLabel(key, lang)}>
          {isRecord(value) && value.internal === true ? <Box tone="warning">{t('Internal note (operators only)')}</Box> : null}
          <ServerResult data={value} name={key} currency={currency} onSelect={onSelect} depth={depth + 1} />
        </PCard>
      ))}
    </div>
  );
}

/** Existing Ocean Glass metric cards/charts fed only by the validated P7 query. */
export function AnalyticsSnapshot({ data }: { data: ResponseOf<'platformAdminP7_post_analytics_query'> }) {
  const { lang, t, fmt, n } = useI18n();
  const labels = data.trends.map((point) => {
    const date = new Date(point.date.includes('T') ? point.date : `${point.date}T12:00:00Z`);
    return Number.isFinite(date.getTime()) ? formatDayLabel(fmt, date) : point.date;
  });
  return (
    <div className="col" style={{ gap: 16 }}>
      <PCard title="Data freshness">
        <Kv
          pairs={[
            ['From', <Time key="from" iso={data.from} />],
            ['To (exclusive)', <Time key="to" iso={data.to} />],
            ['Refreshed at', <Time key="fresh" iso={data.refreshedAt} />],
            [
              'Last aggregated at',
              data.lastAggregatedAt ? <Time key="aggregate" iso={data.lastAggregatedAt} /> : <Tag key="unknown" label="UNKNOWN" />,
            ],
            [
              'Coverage from',
              data.coverageFrom ? <Time key="coverage" iso={data.coverageFrom} /> : <Tag key="coverageUnknown" label="UNKNOWN" />,
            ],
            ['Minimum cohort', n(data.minimumCohort)],
          ]}
        />
        {data.warnings.map((warning) => (
          <Box key={warning} tone="warning">
            {contractLabel(warning, lang)}
          </Box>
        ))}
      </PCard>
      <Kpis
        items={data.metrics.map((metric) => ({
          icon: 'chart',
          label: contractLabel(metric.key, lang),
          value: metric.value === null || metric.suppressed ? undefined : n(metric.value, 3),
          na: metric.suppressed ? 'Suppressed by the server privacy policy' : metric.value === null ? 'Unavailable' : undefined,
          def: metric.denominator === null ? undefined : `${t('Denominator')}: ${n(metric.denominator)}`,
        }))}
      />
      {data.trends.length ? (
        <PCard title="Activity trends" sub={t('Daily periods are UTC; missing or suppressed points are gaps.')}>
          <LineChart
            labels={labels}
            series={[
              { name: 'Active users', data: data.trends.map((point) => (point.suppressed ? null : point.activeUsers)) },
              { name: 'Events', data: data.trends.map((point) => (point.suppressed ? null : point.events)) },
            ]}
            label="Activity trends"
          />
        </PCard>
      ) : null}
      <ServerResult data={{ features: data.features, definitions: data.definitions }} />
    </div>
  );
}
