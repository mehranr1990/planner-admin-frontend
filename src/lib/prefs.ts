import { DEFAULT_TZ, type Calendar, type Lang } from './format';

/**
 * Per-viewer display preferences (language, theme, timezone, calendar).
 * Stored in localStorage as a convenience only — never credentials or data.
 */
export interface Prefs {
  lang: Lang;
  theme: 'dark' | 'light';
  tz: string;
  /** 'auto' = Jalali for Persian, Gregorian for English. */
  calendar: 'auto' | Calendar;
}

export const PREFS_KEY = 'planner-admin.prefs.v1';
export const DEFAULT_PREFS: Prefs = { lang: 'en', theme: 'dark', tz: DEFAULT_TZ, calendar: 'auto' };

export function sanitizePrefs(raw: unknown): Prefs {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const tz = typeof o.tz === 'string' && isValidTz(o.tz) ? o.tz : DEFAULT_TZ;
  return {
    lang: o.lang === 'fa' ? 'fa' : 'en',
    theme: o.theme === 'light' ? 'light' : 'dark',
    tz,
    calendar: o.calendar === 'jalali' || o.calendar === 'gregorian' ? o.calendar : 'auto',
  };
}

export function isValidTz(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function readPrefs(): Prefs {
  try {
    const s = window.localStorage.getItem(PREFS_KEY);
    return sanitizePrefs(s ? JSON.parse(s) : null);
  } catch {
    return DEFAULT_PREFS;
  }
}

export function writePrefs(p: Prefs): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {
    /* storage unavailable: preferences last for this tab only */
  }
}

export function effectiveCalendar(p: Prefs): Calendar {
  return p.calendar === 'auto' ? (p.lang === 'fa' ? 'jalali' : 'gregorian') : p.calendar;
}

export function applyToDocument(p: Prefs): void {
  const de = document.documentElement;
  de.setAttribute('data-theme', p.theme);
  de.dir = p.lang === 'fa' ? 'rtl' : 'ltr';
  de.lang = p.lang;
}

/** Inline, synchronous: runs before first paint (see Next docs "preventing flash"). */
export const PREPAINT_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem(${JSON.stringify(PREFS_KEY)})||'{}');var d=document.documentElement;d.setAttribute('data-theme',p.theme==='light'?'light':'dark');if(p.lang==='fa'){d.dir='rtl';d.lang='fa';}}catch(e){}})();`;
