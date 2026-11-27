#!/usr/bin/env node
// Lists literal message keys used in src/ that are missing from the catalog (same rules as src/i18n/i18n.test.ts).
// Requires Node ≥ 23.6 (native TypeScript type stripping) to import extra.ts.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { INTEGRATION_FA } from '../src/i18n/integration-copy.ts';
const extraModule = {};
new Function('exports', 'require', ts.transpileModule(readFileSync('src/i18n/extra.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(extraModule, () => ({ INTEGRATION_FA }));
const { EXTRA_FA } = extraModule;

const en = JSON.parse(readFileSync('src/i18n/en.json', 'utf8'));
const known = (k) => k in en || k in EXTRA_FA;
const out = new Set();
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) {
      if (!p.includes(join('api', 'mock'))) walk(p);
    } else if (/\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.endsWith('.d.ts')) {
      const s = readFileSync(p, 'utf8');
      for (const m of s.matchAll(/\bt[f]?\(\s*'((?:[^'\\]|\\.)+)'/g)) out.add(m[1].replace(/\\'/g, "'"));
      for (const m of s.matchAll(/\b(?:label|title|confirm|done|lead|emptyTitle|emptyText|desc|help|ph)=["']([^"'{}]+)["']/g)) out.add(m[1]);
    }
  }
};
walk('src');
const missing = [...out].filter((k) => !known(k) && /[a-z]/.test(k) && !/^[a-z]+\.[a-z_.]+$/.test(k));
console.log(JSON.stringify(Object.fromEntries(missing.map((k) => [k, ''])), null, 1));
