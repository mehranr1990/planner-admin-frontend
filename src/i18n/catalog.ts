import type enCatalog from './en.json';
import { EXTRA_FA } from './extra';

/**
 * Message keys are the approved English sentences from the handoff catalog
 * (`i18n/en.json`), plus implementation strings in `extra.ts`. A unit test
 * checks that every literal passed to t()/tf() in src/ exists in the catalog.
 */
export type CatalogKey = keyof typeof enCatalog;
export type ExtraKey = keyof typeof EXTRA_FA;
export type MessageKey = CatalogKey | ExtraKey;

export type Dictionary = Record<string, string>;

let faDict: Dictionary | null = null;

export async function loadPersian(): Promise<Dictionary> {
  if (!faDict) {
    const mod = await import('./fa.json');
    faDict = { ...(mod.default as Dictionary), ...EXTRA_FA };
  }
  return faDict;
}

export function persianLoaded(): Dictionary | null {
  return faDict;
}

export function translate(dict: Dictionary | null, s: string): string {
  return (dict && dict[s]) || s;
}

/** Replaces {name} placeholders after translation, never concatenating sentences. */
export function interpolate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
