'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { interpolate, loadPersian, persianLoaded, translate, type Dictionary, type MessageKey } from '@/i18n/catalog';
import {
  formatBytes,
  formatDate,
  formatMoney,
  formatNumber,
  formatPercent,
  formatRelative,
  type DateMode,
  type FormatContext,
} from '@/lib/format';
import { applyToDocument, effectiveCalendar, readPrefs, writePrefs, type Prefs } from '@/lib/prefs';

/** Accepts catalog keys (checked by tests) and runtime strings from data/enums. */
export type TKey = MessageKey | (string & {});

export interface I18n {
  lang: Prefs['lang'];
  dir: 'ltr' | 'rtl';
  t: (s: TKey) => string;
  /** Translate a template, then fill {placeholders}. */
  tf: (s: TKey, vars: Record<string, string | number>) => string;
  fmt: FormatContext;
  n: (v: number | null | undefined, digits?: number) => string;
  pct: (v: number | null | undefined, digits?: number) => string;
  money: (amount: number, currency: string) => string;
  bytes: (b: number) => string;
  date: (iso: string | null | undefined, mode?: DateMode) => string;
  rel: (iso: string) => string;
}

interface PrefsValue {
  prefs: Prefs;
  setPrefs: (p: Partial<Prefs>) => void;
  ready: boolean;
  i18n: I18n;
}

const Ctx = createContext<PrefsValue | null>(null);

export function makeI18n(prefs: Prefs, dict: Dictionary | null): I18n {
  const fmt: FormatContext = { lang: prefs.lang, tz: prefs.tz, calendar: effectiveCalendar(prefs) };
  const d = prefs.lang === 'fa' ? dict : null;
  const t = (s: string) => translate(d, s);
  return {
    lang: prefs.lang,
    dir: prefs.lang === 'fa' ? 'rtl' : 'ltr',
    t,
    tf: (s, vars) => interpolate(t(s), vars),
    fmt,
    n: (v, digits) => formatNumber(fmt, v, digits),
    pct: (v, digits) => formatPercent(fmt, v, digits),
    money: (a, c) => formatMoney(fmt, a, c),
    bytes: (b) => formatBytes(fmt, b),
    date: (iso, mode) => formatDate(fmt, iso, mode),
    rel: (iso) => formatRelative(fmt, iso),
  };
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setState] = useState<Prefs>(() => readPrefs());
  const [dict, setDict] = useState<Dictionary | null>(() => persianLoaded());
  const needsFa = prefs.lang === 'fa' && !dict;

  useEffect(() => {
    applyToDocument(prefs);
  }, [prefs]);

  useEffect(() => {
    if (!needsFa) return;
    let alive = true;
    loadPersian().then((d) => alive && setDict(d));
    return () => {
      alive = false;
    };
  }, [needsFa]);

  const setPrefs = useCallback((p: Partial<Prefs>) => {
    setState((cur) => {
      const nextPrefs = { ...cur, ...p };
      writePrefs(nextPrefs);
      return nextPrefs;
    });
  }, []);

  const value = useMemo<PrefsValue>(
    () => ({ prefs, setPrefs, ready: !needsFa, i18n: makeI18n(prefs, dict) }),
    [prefs, setPrefs, needsFa, dict],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePrefs(): PrefsValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePrefs outside PrefsProvider');
  return v;
}

export function useI18n(): I18n {
  return usePrefs().i18n;
}
