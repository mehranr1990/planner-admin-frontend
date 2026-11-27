#!/usr/bin/env node
// Appends {english: persian} pairs (JSON file arg) into src/i18n/extra.ts, skipping existing keys.
import { readFileSync, writeFileSync } from 'node:fs';
const add = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const file = 'src/i18n/extra.ts';
let s = readFileSync(file, 'utf8');
const en = JSON.parse(readFileSync('src/i18n/en.json', 'utf8'));
const lines = Object.entries(add)
  .filter(([k]) => !s.includes(`${JSON.stringify(k)}:`) && !s.includes(`'${k.replace(/'/g, "\'")}':`) && !(k in en))
  .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`);
s = s.replace(/\n};\s*$/, `\n${lines.join('\n')}\n};\n`);
writeFileSync(file, s);
console.log(`added ${lines.length}`);
