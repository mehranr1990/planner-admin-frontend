'use client';
/**
 * FilterBar (URL-synced), DataTable (server sort/paging, selection, bulk bar,
 * row actions, stacked mobile cards, empty states) and cursor Pager — ports
 * of filterBar()/table()/dtable()/pager() in prototype-src/core.js.
 */
import { usePathname } from 'next/navigation';
import { useMemo, useState, type ReactNode } from 'react';
import { Button, Icon } from '@/components/og';
import { useUrlQuery } from '@/core/data';
import { useI18n, type TKey } from '@/core/prefs';
import { Fld, Inp, Sel, type SelOpt } from './forms';
import { Empty, PCard } from './primitives';

export interface FilterField {
  t?: 'search' | 'select' | 'date';
  k: string;
  l?: TKey;
  o?: SelOpt[];
  ph?: TKey;
  help?: TKey;
}

export const DATE_PRESETS: SelOpt[] = [
  ['all', 'Any time'],
  ['today', 'Today'],
  ['7d', 'Last 7 days'],
  ['30d', 'Last 30 days'],
  ['90d', 'Last 90 days'],
];

/** Converts a date preset to a UTC [from, until) interval. */
export function presetRange(p: string | undefined, now = new Date()): { from?: string; until?: string } {
  const days = p === 'today' ? 1 : p === '7d' ? 7 : p === '30d' ? 30 : p === '90d' ? 90 : 0;
  if (!days) return {};
  return { from: new Date(now.getTime() - days * 86400e3).toISOString(), until: now.toISOString() };
}

export function FilterBar({ fields, extra, onApplied }: { fields: FilterField[]; extra?: ReactNode; onApplied?: () => void }) {
  const { t } = useI18n();
  const { q, set } = useUrlQuery();
  const pathname = usePathname();
  const initial = useMemo(() => Object.fromEntries(fields.map((f) => [f.k, q[f.k] ?? ''])), [fields, q]);
  const [draft, setDraft] = useState<Record<string, string>>(initial);
  const initialKey = JSON.stringify(initial);
  const [seen, setSeen] = useState(initialKey);
  if (seen !== initialKey) {
    // URL changed (back/forward, reset): re-seed the draft from the URL.
    setSeen(initialKey);
    setDraft(initial);
  }
  const qs = new URLSearchParams(Object.entries(q).filter(([k, v]) => v && k !== 'cursor')).toString();
  const apply = () => {
    set({ ...draft, cursor: null });
    onApplied?.();
  };
  return (
    <>
      <form
        className="fbar"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          apply();
        }}
      >
        {fields.map((f) => {
          const v = draft[f.k] ?? '';
          const on = (val: string) => setDraft((d) => ({ ...d, [f.k]: val }));
          if (f.t === 'search')
            return (
              <Fld key={f.k} label={f.l ?? 'Search'} className="grow" help={f.help}>
                <span className="rel" style={{ display: 'block' }}>
                  <Inp type="search" ph={f.ph} value={v} onValue={on} />
                </span>
              </Fld>
            );
          if (f.t === 'date')
            return (
              <Fld key={f.k} label={f.l ?? 'Date range'}>
                <Sel opts={DATE_PRESETS} value={v || 'all'} onValue={on} />
              </Fld>
            );
          return (
            <Fld key={f.k} label={f.l ?? f.k}>
              <Sel opts={[['all', 'All'] as SelOpt].concat(f.o ?? [])} value={v || 'all'} onValue={on} />
            </Fld>
          );
        })}
        <div className="row" style={{ gap: 6 }}>
          <Button type="submit" variant="primary" size="sm" icon="filter">
            {t('Apply')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              set(Object.fromEntries(fields.map((f) => [f.k, null]).concat([['cursor', null]])));
              onApplied?.();
            }}
          >
            {t('Reset')}
          </Button>
        </div>
        {extra}
      </form>
      <div className="qs">
        <Icon name="link" size="sm" />
        <span>{t('Filters are synced to the URL')}:</span>
        <code dir="ltr" className="mono" style={{ fontSize: 11 }}>
          {pathname}
          {qs ? `?${qs}` : ''}
        </code>
      </div>
    </>
  );
}

export interface Col<R> {
  k: string;
  l: TKey;
  num?: boolean;
  /** Server-side sortable (value is the API sort key). */
  sort?: string;
  r?: (row: R, i: number) => ReactNode;
}

export interface TableProps<R extends { id: string }> {
  cols: Col<R>[];
  rows: R[];
  caption?: TKey;
  select?: { selected: Set<string>; onChange: (s: Set<string>) => void; disabled?: (r: R) => boolean };
  actions?: (r: R) => ReactNode;
  selId?: string;
  sort?: { value?: string; onSort: (key: string) => void };
  emptyIcon?: string;
  emptyTitle?: TKey;
  emptyText?: TKey;
  /** True when filters are active — empty copy explains "filters match nothing". */
  filtered?: boolean;
  onClear?: () => void;
  flush?: boolean;
}

export function Table<R extends { id: string }>({ cols, rows, caption, select, actions, selId, sort, emptyIcon, emptyTitle, emptyText, filtered, onClear, flush = true }: TableProps<R>) {
  const { t } = useI18n();
  const sel = select?.selected;
  const enabledIds = rows.filter((r) => !select?.disabled?.(r)).map((r) => r.id);
  const allOn = !!sel && enabledIds.length > 0 && enabledIds.every((id) => sel.has(id));
  const cell = (c: Col<R>, r: R, i: number) => (c.r ? c.r(r, i) : String((r as unknown as Record<string, unknown>)[c.k] ?? ''));
  return (
    <div className={`tw cards ${flush ? 'flush' : ''}`}>
      {rows.length ? (
        <>
          <table className="tbl">
            {caption ? <caption className="sr">{t(caption)}</caption> : null}
            <thead>
              <tr>
                {sel ? (
                  <th className="ck">
                    <input
                      type="checkbox"
                      className="chk"
                      aria-label={t('Select all on this page')}
                      checked={allOn}
                      onChange={(e) => {
                        const next = new Set(sel);
                        enabledIds.forEach((id) => (e.target.checked ? next.add(id) : next.delete(id)));
                        select!.onChange(next);
                      }}
                    />
                  </th>
                ) : null}
                {cols.map((c) => {
                  const active = sort && c.sort && (sort.value === c.sort || sort.value === `${c.sort}_desc`);
                  const ariaSort = !c.sort ? undefined : active ? (sort!.value?.endsWith('_desc') ? 'descending' : 'ascending') : 'none';
                  return (
                    <th
                      key={c.k}
                      className={`${c.num ? 'r' : ''} ${c.sort ? 'sortable' : ''}`}
                      aria-sort={ariaSort}
                      tabIndex={c.sort ? 0 : undefined}
                      onClick={c.sort && sort ? () => sort.onSort(c.sort!) : undefined}
                      onKeyDown={
                        c.sort && sort
                          ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                sort.onSort(c.sort!);
                              }
                            }
                          : undefined
                      }
                    >
                      {t(c.l)}
                      {c.sort ? (
                        <>
                          {' '}
                          <Icon name="sort" size="sm" />
                        </>
                      ) : null}
                    </th>
                  );
                })}
                {actions ? (
                  <th className="r">
                    <span className="sr">{t('Actions')}</span>
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} className={selId === r.id ? 'sel' : undefined}>
                  {sel ? (
                    <td className="ck">
                      <input
                        type="checkbox"
                        className="chk"
                        aria-label={t('Select row')}
                        checked={sel.has(r.id)}
                        disabled={select?.disabled?.(r)}
                        onChange={(e) => {
                          const next = new Set(sel);
                          if (e.target.checked) next.add(r.id);
                          else next.delete(r.id);
                          select!.onChange(next);
                        }}
                      />
                    </td>
                  ) : null}
                  {cols.map((c) => (
                    <td key={c.k} className={c.num ? 'r num' : undefined}>
                      {cell(c, r, i)}
                    </td>
                  ))}
                  {actions ? <td className="act">{actions(r)}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mini-cards">
            {rows.map((r, i) => (
              <div className="mc" key={r.id}>
                {cols.slice(0, 5).map((c, j) =>
                  j === 0 ? (
                    <div key={c.k}>{cell(c, r, i)}</div>
                  ) : (
                    <div className="r2" key={c.k}>
                      <span>{t(c.l)}</span>
                      <span>{cell(c, r, i)}</span>
                    </div>
                  ),
                )}
                {actions ? (
                  <div className="row wrap" style={{ gap: 6 }}>
                    {actions(r)}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </>
      ) : (
        <Empty
          icon={emptyIcon}
          title={emptyTitle ?? (filtered ? 'No results match these filters' : 'Nothing here yet')}
          desc={
            emptyText ??
            (filtered
              ? 'Try widening the date range or clearing filters. If nothing exists yet, it will appear here once created.'
              : 'No records exist for this scope yet, or the current filters match nothing. Clear filters to check which one applies.')
          }
          action={
            onClear ? (
              <Button size="sm" onClick={onClear}>
                {t('Clear filters')}
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
  );
}

/* ---------------- Cursor pager ---------------- */
export interface CursorState {
  cursor?: string;
  size: number;
  canPrev: boolean;
  next: (c: string) => void;
  prev: () => void;
  setSize: (n: number) => void;
  reset: () => void;
}

/** Cursor stack in memory; resets when `resetKey` (filters) changes. */
export function useCursor(resetKey: string, initialSize = 25): CursorState {
  const [stack, setStack] = useState<string[]>([]);
  const [size, setSizeState] = useState(initialSize);
  const [key, setKey] = useState(resetKey);
  if (key !== resetKey) {
    setKey(resetKey);
    setStack([]);
  }
  return {
    cursor: stack[stack.length - 1],
    size,
    canPrev: stack.length > 0,
    next: (c) => setStack((s) => [...s, c]),
    prev: () => setStack((s) => s.slice(0, -1)),
    setSize: (n) => {
      setSizeState(n);
      setStack([]);
    },
    reset: () => setStack([]),
  };
}

export function Pager({ shown, total, exact, pager, nextCursor }: { shown: number; total?: number | null; exact?: boolean; pager?: CursorState; nextCursor?: string | null }) {
  const { t, tf, n } = useI18n();
  return (
    <>
      <span>
        {total == null ? (
          <>
            {t('Cursor pagination')} · <span dir="ltr">{n(shown)}</span>
          </>
        ) : (
          tf('Showing {from}–{to} of {total}', { from: n(shown ? 1 : 0), to: n(shown), total: n(total) })
        )}
        {exact === false ? (
          <>
            {' '}
            <span className="tag">{t('approximate count')}</span>
          </>
        ) : null}
      </span>
      {pager ? (
        <span className="row" style={{ gap: 8 }}>
          <label className="fl" style={{ flexDirection: 'row', alignItems: 'center', minWidth: 0 }}>
            <Sel opts={['25', '50', '100']} raw label="Rows per page" value={String(pager.size)} onValue={(v) => pager.setSize(Number(v))} />
          </label>
          <Button size="sm" icon="left" disabled={!pager.canPrev} onClick={pager.prev}>
            {t('Previous')}
          </Button>
          <Button size="sm" icon="right" disabled={!nextCursor} onClick={() => nextCursor && pager.next(nextCursor)}>
            {t('Next')}
          </Button>
        </span>
      ) : null}
    </>
  );
}

/** DataTable in a card with optional filter bar, bulk bar and pager (prototype dtable()). */
export function DTable<R extends { id: string }>(
  p: TableProps<R> & {
    title?: TKey;
    sub?: ReactNode;
    tactions?: ReactNode;
    filters?: FilterField[];
    filterExtra?: ReactNode;
    bulk?: ReactNode;
    foot?: ReactNode;
    nopager?: boolean;
    total?: number | null;
    exact?: boolean;
    pager?: CursorState;
    nextCursor?: string | null;
  },
) {
  const { t, n } = useI18n();
  const selN = p.select?.selected.size ?? 0;
  return (
    <PCard
      flush
      title={p.title}
      sub={p.sub}
      actions={p.tactions}
      foot={p.nopager ? p.foot : p.foot ?? <Pager shown={p.rows.length} total={p.total} exact={p.exact} pager={p.pager} nextCursor={p.nextCursor} />}
    >
      {p.filters ? <FilterBar fields={p.filters} extra={p.filterExtra} onApplied={p.pager?.reset} /> : null}
      {p.select && selN ? (
        <div className="row wrap" style={{ gap: 8, padding: '10px 14px', background: 'var(--primarySoft)', borderBlock: '1px solid var(--primaryLine)' }}>
          <b>
            <span dir="ltr">{n(selN)}</span> {t('selected')}
          </b>
          <span className="f1" />
          {p.bulk}
          <Button size="sm" variant="ghost" onClick={() => p.select!.onChange(new Set())}>
            {t('Clear selection')}
          </Button>
        </div>
      ) : null}
      <Table {...p} />
    </PCard>
  );
}
