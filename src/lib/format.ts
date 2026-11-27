/**
 * Display formatting. API values stay canonical (UTC instants, minor-unit-free
 * decimal amounts in the document's own currency); everything here is display only.
 */
export type Lang = 'en' | 'fa';
export type Calendar = 'gregorian' | 'jalali';

export interface FormatContext {
  lang: Lang;
  /** IANA display timezone, default Asia/Tehran. */
  tz: string;
  calendar: Calendar;
}

export const DEFAULT_TZ = 'Asia/Tehran';

export function numberLocale(ctx: Pick<FormatContext, 'lang'>): string {
  return ctx.lang === 'fa' ? 'fa-IR' : 'en-GB';
}

export function dateLocale(ctx: Pick<FormatContext, 'lang' | 'calendar'>): string {
  const base = ctx.lang === 'fa' ? 'fa-IR' : 'en-GB';
  return `${base}-u-ca-${ctx.calendar === 'jalali' ? 'persian' : 'gregory'}`;
}

export function formatNumber(ctx: FormatContext, value: number | null | undefined, digits = 0): string {
  if (value == null || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat(numberLocale(ctx), {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value);
}

export function formatCompact(ctx: FormatContext, value: number): string {
  return new Intl.NumberFormat(numberLocale(ctx), { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

export function formatPercent(ctx: FormatContext, value: number | null | undefined, digits = 1): string {
  if (value == null) return '—';
  return `${formatNumber(ctx, value, digits)}%`;
}

/** Zero-decimal currencies shown without fraction digits. */
const ZERO_DECIMAL = new Set(['IRR', 'JPY', 'KRW']);

/**
 * Money in the document's own currency. Never converts, never sums across
 * currencies — callers group per currency (see `sumByCurrency`).
 */
export function formatMoney(ctx: FormatContext, amount: number, currency: string): string {
  const zero = ZERO_DECIMAL.has(currency);
  return new Intl.NumberFormat(numberLocale(ctx), {
    style: 'currency',
    currency,
    currencyDisplay: currency === 'IRR' ? 'code' : 'symbol',
    maximumFractionDigits: zero ? 0 : 2,
    minimumFractionDigits: zero ? 0 : 2,
  }).format(amount);
}

/** Groups amounts by currency. There is intentionally no cross-currency total. */
export function sumByCurrency(items: Array<{ amount: number; currency: string }>): Map<string, number> {
  const out = new Map<string, number>();
  for (const it of items) out.set(it.currency, Math.round(((out.get(it.currency) ?? 0) + it.amount) * 100) / 100);
  return out;
}

export function formatBytes(ctx: FormatContext, bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let b = bytes;
  let i = 0;
  while (b >= 1024 && i < units.length - 1) {
    b /= 1024;
    i++;
  }
  return `${formatNumber(ctx, b, b < 10 && i ? 1 : 0)} ${units[i]}`;
}

export type DateMode = 'dt' | 'd' | 't';

export function formatDate(ctx: FormatContext, iso: string | null | undefined, mode: DateMode = 'dt'): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const o: Intl.DateTimeFormatOptions =
    mode === 'd' ? { dateStyle: 'medium' } : mode === 't' ? { timeStyle: 'short' } : { dateStyle: 'medium', timeStyle: 'short' };
  return new Intl.DateTimeFormat(dateLocale(ctx), { timeZone: ctx.tz, ...o }).format(d);
}

/** Tooltip text: the canonical UTC instant. */
export function utcTitle(iso: string): string {
  return `${iso.replace('.000', '')} (UTC)`;
}

export function formatRelative(ctx: FormatContext, iso: string, now: Date = new Date()): string {
  const m = Math.round((now.getTime() - new Date(iso).getTime()) / 60000);
  const f = Math.abs(m);
  const rtf = new Intl.RelativeTimeFormat(numberLocale(ctx), { numeric: 'auto' });
  if (f < 60) return rtf.format(-m, 'minute');
  if (f < 1440) return rtf.format(-Math.round(m / 60), 'hour');
  return rtf.format(-Math.round(m / 1440), 'day');
}

/** Short day label for chart axes (time axes stay LTR even in RTL). */
export function formatDayLabel(ctx: FormatContext, d: Date): string {
  return new Intl.DateTimeFormat(dateLocale(ctx), { day: 'numeric', month: 'short', timeZone: ctx.tz }).format(d);
}

export function formatMonthLabel(ctx: FormatContext, d: Date): string {
  return new Intl.DateTimeFormat(dateLocale(ctx), { month: 'short', year: '2-digit', timeZone: ctx.tz }).format(d);
}

/** "UTC+03:30" style offset label for a timezone at a given instant. */
export function tzOffsetLabel(tz: string, at: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(at);
  const name = parts.find((p) => p.type === 'timeZoneName')?.value ?? 'GMT';
  const label = name.replace('GMT', 'UTC');
  return label === 'UTC+00:00' ? 'UTC' : label || 'UTC';
}

export function initials(name: string): string {
  return (name || '?')
    .split(/\s+/)
    .map((s) => s.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

/**
 * Converts a wall-clock value from <input type="datetime-local"> interpreted in
 * `tz` (e.g. "2026-12-08T09:00" in Asia/Tehran) to a UTC ISO instant.
 */
export function zonedLocalToUtc(local: string, tz: string): string | null {
  const m = local.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const offsetAt = (t: number) => {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
        .formatToParts(new Date(t))
        .map((x) => [x.type, x.value]),
    );
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - t;
  };
  let t = guess - offsetAt(guess);
  t = guess - offsetAt(t);
  return new Date(t).toISOString();
}

/** Inverse of zonedLocalToUtc for prefilling datetime-local inputs. */
export function utcToZonedLocal(iso: string, tz: string): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
