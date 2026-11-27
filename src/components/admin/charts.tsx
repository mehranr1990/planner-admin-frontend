'use client';
/**
 * Charts — ports of lineChart/barChart/hbars/legend from prototype-src/core.js.
 * Palette c1–c4 + cfill only; time axes stay LTR in RTL (admin.css `.chart-wrap`).
 * Missing points render as shaded gaps, never as zero.
 */
import { Icon } from '@/components/og';
import { useI18n, type TKey } from '@/core/prefs';

export interface Series {
  name: TKey;
  data: Array<number | null>;
  c?: string;
  dash?: boolean;
}

const range = (k: number) => Array.from({ length: k }, (_, i) => i);
export const nice = (x: number) => {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(x, 1e-9))));
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= x) return m * p;
  return x;
};

export function Legend({ series }: { series: Array<Pick<Series, 'name' | 'c'>> }) {
  const { t } = useI18n();
  return (
    <div className="legend">
      {series.map((s, i) => (
        <span key={s.name}>
          <i style={{ background: `var(--${s.c || `c${i + 1}`})` }} />
          {t(s.name)}
        </span>
      ))}
    </div>
  );
}

export function LineChart({ labels, series, h = 200, label, min = 0, fmt, area = true }: { labels: string[]; series: Series[]; h?: number; label?: TKey; min?: number; fmt?: (v: number) => string; area?: boolean }) {
  const { t, fmt: fctx } = useI18n();
  const compact = (v: number) => new Intl.NumberFormat(fctx.lang === 'fa' ? 'fa-IR' : 'en-GB', { notation: 'compact', maximumFractionDigits: 1 }).format(v);
  const W = 640, pl = 44, pr = 12, pt = 12, pb = 26;
  const all = series.flatMap((s) => s.data.filter((v): v is number => v != null));
  const max = nice(Math.max(...all, 1) * 1.05);
  const X = (i: number) => pl + (i * (W - pl - pr)) / Math.max(1, labels.length - 1);
  const Y = (v: number) => pt + (h - pt - pb) * (1 - (v - min) / (max - min));
  const step = Math.ceil(labels.length / 8);
  const hasGap = series[0]?.data.some((v) => v == null);
  return (
    <div className="chart-wrap col" style={{ gap: 8 }}>
      <svg className="chart" viewBox={`0 0 ${W} ${h}`} role="img" aria-label={t(label ?? 'Chart')}>
        {range(5).map((k) => {
          const v = min + ((max - min) * k) / 4;
          return (
            <g key={k}>
              <line className="gx" x1={pl} x2={W - pr} y1={Y(v)} y2={Y(v)} />
              <text x={pl - 6} y={Y(v) + 3} textAnchor="end">
                {fmt ? fmt(v) : compact(v)}
              </text>
            </g>
          );
        })}
        {series[0]?.data.map((v, i) => (v == null ? <rect key={`g${i}`} x={X(i) - 4} y={pt} width={8} height={h - pt - pb} fill="var(--warnSoft)" /> : null))}
        {series.map((s, si) => {
          const segs: Array<Array<[number, number]>> = [];
          let cur: Array<[number, number]> = [];
          s.data.forEach((v, i) => {
            if (v == null) {
              if (cur.length) segs.push(cur);
              cur = [];
            } else cur.push([X(i), Y(v)]);
          });
          if (cur.length) segs.push(cur);
          return segs.map((sg, k) => (
            <g key={`${si}-${k}`}>
              {si === 0 && area ? <path d={`M${sg[0][0]},${Y(min)} ${sg.map((p) => `L${p.join(',')}`).join(' ')} L${sg[sg.length - 1][0]},${Y(min)}Z`} fill="var(--cfill)" /> : null}
              <path d={`M${sg.map((p) => p.join(',')).join(' L')}`} fill="none" stroke={`var(--${s.c || `c${si + 1}`})`} strokeWidth={2} strokeDasharray={s.dash ? '5 4' : undefined} strokeLinejoin="round" strokeLinecap="round" />
            </g>
          ));
        })}
        {labels.map((l, i) =>
          i % step === 0 ? (
            <text key={`x${i}`} x={X(i)} y={h - 8} textAnchor="middle">
              {l}
            </text>
          ) : null,
        )}
      </svg>
      <Legend series={series} />
      {hasGap ? (
        <span className="sub">
          <Icon name="info" size="sm" /> {t('Shaded gaps = no data collected (shown as a gap, not zero).')}
        </span>
      ) : null}
    </div>
  );
}

export function BarChart({ labels, series, h = 200, label, stack, legend }: { labels: string[]; series: Series[]; h?: number; label?: TKey; stack?: boolean; legend?: boolean }) {
  const { t, fmt: fctx } = useI18n();
  const compact = (v: number) => new Intl.NumberFormat(fctx.lang === 'fa' ? 'fa-IR' : 'en-GB', { notation: 'compact', maximumFractionDigits: 1 }).format(v);
  const W = 640, pl = 44, pr = 8, pt = 10, pb = 26, k = series.length;
  const max = nice(
    Math.max(...labels.map((_, i) => (stack ? series.reduce((a, s) => a + (s.data[i] ?? 0), 0) : Math.max(...series.map((s) => s.data[i] ?? 0)))), 1) * 1.05,
  );
  const bw = (W - pl - pr) / Math.max(labels.length, 1);
  const Y = (v: number) => pt + (h - pt - pb) * (1 - v / max);
  const step = Math.ceil(labels.length / 12);
  return (
    <div className="chart-wrap col" style={{ gap: 8 }}>
      <svg className="chart" viewBox={`0 0 ${W} ${h}`} role="img" aria-label={t(label ?? 'Chart')}>
        {range(5).map((j) => {
          const v = (max * j) / 4;
          return (
            <g key={j}>
              <line className="gx" x1={pl} x2={W - pr} y1={Y(v)} y2={Y(v)} />
              <text x={pl - 6} y={Y(v) + 3} textAnchor="end">
                {compact(v)}
              </text>
            </g>
          );
        })}
        {labels.map((l, i) => {
          let acc = 0;
          return (
            <g key={i}>
              {series.map((s, si) => {
                const v = s.data[i] ?? 0;
                const x = stack ? pl + i * bw + bw * 0.18 : pl + i * bw + bw * 0.15 + si * ((bw * 0.7) / k);
                const w = stack ? bw * 0.64 : (bw * 0.7) / k - 2;
                const y0 = Y(acc + v);
                const hgt = Y(acc) - Y(acc + v);
                if (stack) acc += v;
                return (
                  <rect key={si} x={x} y={stack ? y0 : Y(v)} width={Math.max(2, w)} height={Math.max(0, stack ? hgt : Y(0) - Y(v))} rx={3} fill={`var(--${s.c || `c${si + 1}`})`}>
                    <title>{`${l} · ${t(s.name)}: ${v}`}</title>
                  </rect>
                );
              })}
              {i % step === 0 ? (
                <text x={pl + i * bw + bw / 2} y={h - 8} textAnchor="middle">
                  {l}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      {k > 1 || legend ? <Legend series={series} /> : null}
    </div>
  );
}

/** Horizontal bars: [label, value, display?, color?]. */
export function HBars({ rows, c = 'c1' }: { rows: Array<[TKey, number, React.ReactNode?, string?]>; c?: string }) {
  const { t, n } = useI18n();
  const max = Math.max(...rows.map((r) => r[1]), 1);
  return (
    <div className="hb">
      {rows.map((r) => (
        <span key={r[0]} style={{ display: 'contents' }}>
          <span>{t(r[0])}</span>
          <span className="tr">
            <i style={{ width: `${(r[1] / max) * 100}%`, background: `var(--${r[3] || c})` }} />
          </span>
          <span className="num">{r[2] ?? <span dir="ltr">{n(r[1])}</span>}</span>
        </span>
      ))}
    </div>
  );
}

/** Retention-style heatmap. Values are percentages (null = redacted / below privacy threshold). */
export function Heatmap({ rows, cols, cell }: { rows: Array<{ label: React.ReactNode; values: Array<number | null>; size?: React.ReactNode }>; cols: React.ReactNode[]; cell?: (v: number | null) => React.ReactNode }) {
  const { n } = useI18n();
  return (
    <div className="tw" style={{ border: 0 }}>
      <table className="heat">
        <thead>
          <tr>
            <th />
            {rows.some((r) => r.size != null) ? <th /> : null}
            {cols.map((c, i) => (
              <th key={i}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={ri}>
              <th style={{ textAlign: 'start' }}>{r.label}</th>
              {r.size != null ? <td>{r.size}</td> : null}
              {r.values.map((v, i) => (
                <td key={i} className="c" style={{ background: v == null ? 'var(--surface2)' : `color-mix(in srgb, var(--c1) ${Math.round(Math.min(100, v))}%, transparent)` }}>
                  {cell ? cell(v) : v == null ? '—' : <span dir="ltr">{n(v, 0)}%</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
