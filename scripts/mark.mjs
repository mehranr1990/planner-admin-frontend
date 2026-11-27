#!/usr/bin/env node
// node scripts/mark.mjs '<json {path: {mock?, pending?}}>' — merges into docs/coverage-status.json and regenerates COVERAGE.md.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const f = 'docs/coverage-status.json';
const s = JSON.parse(readFileSync(f, 'utf8'));
for (const [k, v] of Object.entries(JSON.parse(process.argv[2]))) s.routes[k] = { ...(s.routes[k] ?? {}), ...v };
writeFileSync(f, `${JSON.stringify(s, null, 2)}\n`);
process.stdout.write(execFileSync('node', ['scripts/coverage.mjs'], { encoding: 'utf8' }));
