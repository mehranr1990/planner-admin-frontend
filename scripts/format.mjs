import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// No repository formatter existed at the previous checkpoint. Preserve legacy layout;
// format integration additions with the already provisioned pinned formatter.
const candidates = ['node_modules/prettier/index.mjs', '../planner-backend/node_modules/prettier/index.mjs'];
const modulePath = candidates.find((candidate) => existsSync(candidate));
if (!modulePath) throw new Error('Provision the existing Prettier formatter before running the formatting gate.');
const prettier = await import(pathToFileURL(resolve(modulePath)).href);
const files = [
  'src/api/contracts.ts',
  'src/api/request.ts',
  'src/api/screens.ts',
  'src/components/admin/contract-fields.tsx',
  'src/components/admin/contract-result.tsx',
  'src/i18n/contract-labels.ts',
  'src/i18n/integration-copy.ts',
  'src/shell/live-status.tsx',
  'src/views/live-screen.tsx',
  'src/views/system-email-logs.tsx',
  'src/lib/permissions.ts',
  'tests/published-integration.test.tsx',
  ...readdirSync('scripts')
    .filter((name) => /^(integration-|format|acceptance|mock-isolation)/.test(name) && name.endsWith('.mjs'))
    .map((name) => `scripts/${name}`),
];
const check = process.argv.includes('--check');
const failures = [];
for (const file of files) {
  const before = readFileSync(file, 'utf8');
  const after = await prettier.format(before, { filepath: file, printWidth: 140, singleQuote: true, trailingComma: 'all' });
  if (before !== after) {
    if (check) failures.push(file);
    else writeFileSync(file, after);
  }
}
let checked = 0;
for (const folder of ['src', 'app', 'tests', 'scripts']) {
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !/\.(ts|tsx|mjs)$/.test(entry.name)) continue;
    const file = resolve(entry.parentPath, entry.name);
    const text = readFileSync(file, 'utf8');
    checked++;
    if (/^(<<<<<<< |=======\r?$|>>>>>>> )/m.test(text) || /[^\r\n\t ]+[\t ]+\r?$/m.test(text)) failures.push(file);
  }
}
if (failures.length) throw new Error(`Formatting violations: ${failures.join(', ')}`);
console.log(
  `Formatting ${check ? 'verified' : 'applied'}: ${files.length} integration files (Prettier ${prettier.version}); ${checked} source files checked for whitespace/conflict markers. Legacy source layout preserved.`,
);
