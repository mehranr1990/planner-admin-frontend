import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import en from './en.json';
import fa from './fa.json';
import { interpolate, translate } from './catalog';
import { EXTRA_FA } from './extra';

/** Literal message keys used in source: t('…'), tf('…'), and label/title props passed to translating components. */
function literalKeys(): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) {
        if (!p.includes(join('api', 'mock'))) walk(p);
      } else if (/\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.endsWith('.d.ts')) {
        const s = readFileSync(p, 'utf8');
        for (const m of s.matchAll(/\bt[f]?\(\s*'((?:[^'\\]|\\.)+)'/g)) out.push([m[1].replace(/\\'/g, "'"), p]);
        for (const m of s.matchAll(/\b(?:label|title|confirm|done|lead|emptyTitle|emptyText|desc|help|ph)=["']([^"'{}]+)["']/g)) out.push([m[1], p]);
        // Object-prop labels (table columns `l`, route `purpose`/`title`, dialog `title`/`confirm`/`lead`, placeholders).
        for (const m of s.matchAll(/\b(?:l|label|title|purpose|confirm|lead|ph)\s*:\s*(?:'((?:[^'\\]|\\.)+)'|"((?:[^"\\]|\\.)+)")/g)) out.push([(m[1] ?? m[2]).replace(/\\'/g, "'"), p]);
      }
    }
  };
  walk(join(process.cwd(), 'src'));
  return out;
}

describe('i18n catalog', () => {
  it('English and Persian catalogs have the same keys', () => {
    expect(Object.keys(fa).sort()).toEqual(Object.keys(en).sort());
  });

  it('every literal key used in source exists in the catalog or extra strings', () => {
    const known = new Set([...Object.keys(en), ...Object.keys(EXTRA_FA)]);
    const missing = [...new Set(literalKeys().filter(([k]) => !known.has(k) && /[a-z]/.test(k) && !/^[a-z]+\.[a-z_.]+$/.test(k)).map(([k, p]) => `${k}  (${p.split(/[\\/]src[\\/]/)[1]})`))];
    expect(missing).toEqual([]);
  });

  it('extra strings all have Persian translations', () => {
    for (const [k, v] of Object.entries(EXTRA_FA)) {
      expect(v, k).toBeTruthy();
      expect((k.match(/\{\w+\}/g) ?? []).sort(), k).toEqual((v.match(/\{\w+\}/g) ?? []).sort());
    }
  });

  it('translates and interpolates without concatenation', () => {
    const d = { ...(fa as Record<string, string>), ...EXTRA_FA };
    expect(translate(d, 'Refresh')).not.toBe('Refresh');
    expect(translate(null, 'Refresh')).toBe('Refresh');
    expect(interpolate(translate(d, 'Showing {from}–{to} of {total}'), { from: '۱', to: '۲۵', total: '۹۹' })).toBe('نمایش ۱ تا ۲۵ از ۹۹');
  });
});
