import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const roots = ['.next/static', '.next/server'];
const markers = [
  'super@mock.example',
  'support@mock.example',
  'new@mock.example',
  'studio.example',
  'bkp_weekly_1121',
  'job_77120',
  'INV-2026-01182',
  'PRV-5121',
  'TCK-4811',
];
const failures = [];
let count = 0;
for (const root of roots) {
  if (!existsSync(root)) throw new Error('Run the production build before the Mock isolation gate.');
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.js')) continue;
    count++;
    const path = resolve(entry.parentPath, entry.name);
    const source = readFileSync(path, 'utf8');
    for (const marker of markers) if (source.includes(marker)) failures.push(`${path}: ${marker}`);
    if (/src[\\/]api[\\/]mock[\\/](fixtures|db|transport)/.test(source)) failures.push(`${path}: Mock module reference`);
  }
}
if (failures.length) throw new Error(`Production Mock isolation failed: ${failures.join(', ')}`);
console.log(`Production Mock isolation passed: ${count} JavaScript artifacts; no Mock account, fixture or module markers.`);
