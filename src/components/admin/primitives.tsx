'use client';
/**
 * Admin display primitives — React ports of the prototype builders in
 * prototype-src/core.js (card, kpi, tag/st, idc, person, kv, tl, diff, steps,
 * chkl, bar, dt/rel). Same class names and inline geometry as the approved
 * prototype; only Ocean Glass tokens are used.
 */
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { Avatar, Icon, cx } from '@/components/og';
import { useI18n, type TKey } from '@/core/prefs';
import { utcTitle, type DateMode } from '@/lib/format';
import { useToast } from './overlay';

export type TagTone = '' | 'ok' | 'warn' | 'dng' | 'info' | 'ai';

/** Wraps numbers, IDs, URLs, money in an LTR island (RTL safety). */
export function Ltr({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span dir="ltr" className={className}>
      {children}
    </span>
  );
}

export function Tag({ label, tone = '', dot, raw, title, style }: { label: ReactNode; tone?: TagTone; dot?: boolean; raw?: boolean; title?: string; style?: CSSProperties }) {
  const { t } = useI18n();
  return (
    <span className={cx('tag', tone)} title={title} style={style}>
      {dot ? <span className="dot" /> : null}
      {typeof label === 'string' && !raw ? t(label) : label}
    </span>
  );
}

/** Status → tone (copied from the prototype TONE table). */
export const TONE: Record<string, TagTone> = {
  active: 'ok', verified: 'ok', healthy: 'ok', operational: 'ok', published: 'ok', paid: 'ok', completed: 'ok', succeeded: 'ok', resolved: 'ok', approved: 'ok', sent: 'ok', delivered: 'ok', passed: 'ok', enabled: 'ok', accepted: 'ok', confirmed: 'ok', valid: 'ok', on: 'ok', closed: '', 'action taken': 'ok', overturned: 'info', upheld: '',
  suspended: 'dng', failed: 'dng', critical: 'dng', denied: 'dng', rejected: 'dng', voided: '', blocked: 'dng', down: 'dng', outage: 'dng', high: 'dng', overdue: 'dng', 'kill switch': 'dng', bounced: 'dng', expired: '', revoked: '', canceled: '', cancelled: '', dismissed: '', archived: '', superseded: '', inactive: '', off: '', disabled: '', draft: '', left: '', erased: '', declined: '',
  pending: 'warn', 'pending approval': 'warn', degraded: 'warn', waiting: 'warn', 'waiting for user': 'warn', 'waiting for support': 'warn', investigating: 'warn', processing: 'info', queued: 'info', running: 'info', scheduled: 'info', issued: 'info', open: 'info', new: 'info', triaged: 'info', reopened: 'warn', appealed: 'warn', medium: 'warn', low: '', retrying: 'warn', partial: 'warn', paused: 'warn', unverified: 'warn', 'in review': 'warn', unavailable: '', monitoring: 'info', acknowledged: 'info', suppressed: '', 'not run': '',
};

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** API enums like SUSPENDED / PENDING_ACCEPTANCE → "Suspended" / "Pending acceptance". */
export const humanize = (s: string) => cap(s.toLowerCase().replace(/_/g, ' '));

/** Status tag with dot; tone from TONE. Accepts API enums or display words. */
export function St({ s }: { s: string }) {
  const label = /^[A-Z_]+$/.test(s) ? humanize(s) : cap(s);
  return <Tag label={label} tone={TONE[label.toLowerCase()] ?? ''} dot />;
}

export function IdCopy({ id, href }: { id: string; href?: string }) {
  const { t, tf } = useI18n();
  const toast = useToast();
  const copy = () => {
    try {
      void navigator.clipboard?.writeText(id);
    } catch {
      /* clipboard unavailable */
    }
    toast(
      <>
        {t('Copied')} <Ltr>{id}</Ltr>
      </>,
    );
    void tf;
  };
  return (
    <span className="idc">
      {href ? <Link href={href}>{id}</Link> : id}
      <button className="copy" type="button" onClick={copy} aria-label={t('Copy ID')} title={t('Copy ID')}>
        <Icon name="copy" size="sm" />
      </button>
    </span>
  );
}

export function Person({ name, sub, href }: { name: string; sub?: string; href?: string }) {
  return (
    <span className="row" style={{ gap: 10 }}>
      <Avatar name={name} />
      <span className="col" style={{ minWidth: 0 }}>
        <b style={{ fontWeight: 600, fontSize: 13 }}>
          {href ? (
            <Link href={href} style={{ color: 'inherit' }}>
              {name}
            </Link>
          ) : (
            name
          )}
        </b>
        {sub ? (
          <span className="sub" dir="ltr" style={{ textAlign: 'start' }}>
            {sub}
          </span>
        ) : null}
      </span>
    </span>
  );
}

/** Prototype `card()` — supports flush tables and a pager footer. */
export function PCard({
  title,
  sub,
  actions,
  children,
  foot,
  flush,
  pad,
  className,
  style,
  id,
}: {
  title?: TKey;
  sub?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  foot?: ReactNode;
  flush?: boolean;
  pad?: number;
  className?: string;
  style?: CSSProperties;
  id?: string;
}) {
  const { t } = useI18n();
  return (
    <section className={cx('card col', className)} style={{ padding: flush ? 0 : pad ?? 18, gap: flush ? 0 : 12, ...style }} id={id}>
      {title || actions ? (
        <div className="row sb wrap" style={{ gap: 8, ...(flush ? { padding: '16px 18px 12px' } : null) }}>
          <div className="col">
            {title ? (
              <b className="h2" style={{ fontSize: 15 }}>
                {t(title)}
              </b>
            ) : null}
            {sub ? <span className="sub">{sub}</span> : null}
          </div>
          {actions ? (
            <div className="row wrap" style={{ gap: 6 }}>
              {actions}
            </div>
          ) : null}
        </div>
      ) : null}
      {children}
      {foot ? <div className="pager">{foot}</div> : null}
    </section>
  );
}

export interface KpiProps {
  label: TKey;
  value?: ReactNode;
  icon?: string;
  delta?: string;
  trend?: 'up' | 'down' | 'flat' | 'warn';
  /** Unavailable: true → "Source not connected", or a reason. Never rendered as zero. */
  na?: boolean | TKey;
  def?: TKey;
  href?: string;
}
/** MetricCard (spec §1.3): definition, explicit Unavailable state. */
export function Kpi({ label, value, icon, delta, trend, na, def, href }: KpiProps) {
  const { t } = useI18n();
  const tone = trend === 'down' ? 'dng' : trend === 'flat' ? '' : trend === 'warn' ? 'warn' : 'ok';
  const unavailable = na || value == null;
  const inner = (
    <>
      {icon ? (
        <span className="ib">
          <Icon name={icon} />
        </span>
      ) : null}
      <div className="col" style={{ minWidth: 0 }}>
        <span className="v num">{unavailable ? t('Unavailable') : value}</span>
        <span className="sub">{t(label)}</span>
        {unavailable ? (
          <span className="tag" style={{ alignSelf: 'flex-start', marginTop: 4 }}>
            <Icon name="info" size="sm" />
            {t(typeof na === 'string' ? na : 'Source not connected')}
          </span>
        ) : delta ? (
          <span className={cx('tag', tone)} style={{ alignSelf: 'flex-start', marginTop: 4 }} dir="ltr">
            {delta}
          </span>
        ) : null}
        {def ? <span className="def">{t(def)}</span> : null}
      </div>
    </>
  );
  const cls = cx('card kpi', unavailable && 'na');
  return href ? (
    <Link href={href} className={cls} style={{ color: 'inherit', textDecoration: 'none' }}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

export function Kpis({ items }: { items: KpiProps[] }) {
  return (
    <div className="grid g4">
      {items.map((k, i) => (
        <Kpi key={i} {...k} />
      ))}
    </div>
  );
}

export function Eyebrow({ children }: { children: TKey }) {
  const { t } = useI18n();
  return <span className="eyebrow">{t(children)}</span>;
}

export function Empty({ icon, title, desc, action }: { icon?: string; title: TKey; desc?: TKey; action?: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="empty">
      <Icon name={icon || 'inbox'} size="lg" className="mut" />
      <b>{t(title)}</b>
      {desc ? (
        <span className="sub" style={{ maxWidth: 440 }}>
          {t(desc)}
        </span>
      ) : null}
      {action || null}
    </div>
  );
}

export function Skel({ h = 16, w = '100%' }: { h?: number; w?: number | string }) {
  return <div className="skel" aria-hidden style={{ height: h, width: typeof w === 'number' ? `${w}px` : w }} />;
}

export function Kv({ pairs }: { pairs: Array<[TKey, ReactNode] | null | false | undefined> }) {
  const { t } = useI18n();
  return (
    <dl className="kv">
      {pairs.filter(Boolean).map((p) => {
        const [k, v] = p as [string, ReactNode];
        return [<dt key={`${k}-k`}>{t(k)}</dt>, <dd key={`${k}-v`}>{v}</dd>];
      })}
    </dl>
  );
}

export interface TimelineItem {
  t: TKey;
  m?: ReactNode;
  tone?: TagTone | 'p';
  note?: ReactNode;
  /** Internal (operators only) note — visually distinct, never sent to the user. */
  int?: boolean;
}
/** StatusTimeline — public vs internal notes. */
export function Timeline({ items }: { items: TimelineItem[] }) {
  const { t } = useI18n();
  return (
    <ol className="tl">
      {items.map((i, k) => (
        <li key={k}>
          <span className={cx('pt', i.tone)} />
          <div className="tt">{t(i.t)}</div>
          <div className="tm">{i.m}</div>
          {i.note ? (
            <div className={cx('nt', i.int && 'int')}>
              {i.int ? (
                <>
                  <b>{t('Internal note')}</b> ·{' '}
                </>
              ) : null}
              {i.note}
            </div>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

/** DiffPreview — old vs new values. */
export function DiffTable({ rows, head = ['Field', 'Current', 'Proposed'] }: { rows: Array<[TKey, ReactNode, ReactNode]>; head?: [TKey, TKey, TKey] }) {
  const { t } = useI18n();
  return (
    <div className="tw">
      <table className="diff">
        <thead>
          <tr>
            {head.map((x) => (
              <th key={x}>{t(x)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td>{t(r[0])}</td>
              <td>
                <span className="o">{r[1]}</span>
              </td>
              <td>
                <span className="n">{r[2]}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Stepper. */
export function Steps({ list, cur }: { list: TKey[]; cur: number }) {
  const { t, n } = useI18n();
  return (
    <ol className="steps" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
      {list.map((s, i) => (
        <li key={s} className={cx('s', i === cur && 'on', i < cur && 'done')} aria-current={i === cur ? 'step' : undefined}>
          <span className="n">{i < cur ? '✓' : n(i + 1)}</span>
          {t(s)}
        </li>
      ))}
    </ol>
  );
}

export type CheckState = true | 'w' | 'x' | 'pending';
export function Checklist({ items }: { items: Array<[CheckState, TKey]> }) {
  const { t } = useI18n();
  return (
    <ul className="chkl">
      {items.map(([ok, txt]) => (
        <li key={txt}>
          <Icon
            name={ok === true ? 'checkc' : ok === 'w' ? 'alert' : ok === 'x' ? 'x' : 'clock'}
            size="sm"
            className={ok === true ? 'ok-c' : ok === 'w' ? 'warn-c' : ok === 'x' ? 'dng-c' : 'mut'}
          />
          <span>{t(txt)}</span>
        </li>
      ))}
    </ul>
  );
}

export function Bar({ v, tone }: { v: number; tone?: string }) {
  return (
    <span className="bar" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} style={{ display: 'block' }}>
      <i style={{ width: `${Math.max(0, Math.min(100, v))}%`, ...(tone ? { background: `var(--${tone})` } : null) }} />
    </span>
  );
}

/** <time> with display-timezone formatting and the UTC instant as tooltip. */
export function Time({ iso, mode = 'dt' }: { iso: string | null | undefined; mode?: DateMode }) {
  const { date } = useI18n();
  if (!iso) return <>—</>;
  return (
    <time dateTime={iso} title={utcTitle(iso)}>
      {date(iso, mode)}
    </time>
  );
}

export function Rel({ iso }: { iso: string | null | undefined }) {
  const { rel } = useI18n();
  if (!iso) return <>—</>;
  return (
    <time dateTime={iso} title={utcTitle(iso)}>
      {rel(iso)}
    </time>
  );
}

export function Num({ v, d = 0 }: { v: number | null | undefined; d?: number }) {
  const { n } = useI18n();
  return <Ltr>{n(v, d)}</Ltr>;
}

export function Money({ amount, currency }: { amount: number; currency: string }) {
  const { money } = useI18n();
  return <Ltr>{money(amount, currency)}</Ltr>;
}

export function Box({ tone, children, action, icon }: { tone: 'success' | 'warning' | 'danger' | 'info'; children: ReactNode; action?: ReactNode; icon?: string }) {
  const m = { success: ['okSoft', 'ok', 'checkc'], warning: ['warnSoft', 'warn', 'alert'], danger: ['dngSoft', 'dng', 'alert'], info: ['infoSoft', 'info', 'info'] }[tone];
  return (
    <div
      className="row wrap"
      role={tone === 'danger' ? 'alert' : 'status'}
      style={{ gap: 10, padding: '12px 14px', borderRadius: 14, background: `var(--${m[0]})`, color: `var(--${m[1]})`, fontSize: 13 }}
    >
      <Icon name={icon || m[2]} size="sm" />
      <span className="f1" style={{ minWidth: 220 }}>
        {children}
      </span>
      {action || null}
    </div>
  );
}

export function T({ k }: { k: TKey }) {
  const { t } = useI18n();
  return <>{t(k)}</>;
}

export function Code({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div className="code" style={style}>
      {children}
    </div>
  );
}

export function Well({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div className="well" style={{ padding: '12px 14px', ...style }}>
      {children}
    </div>
  );
}

export function Hr() {
  return <hr className="hr" />;
}
