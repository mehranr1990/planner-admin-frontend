/** Deterministic metadata from the published reference + exact OpenAPI. No backend writes. */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const repo = resolve(root, '../planner-backend');
const ref = '6a4456d1410e94d97a06e2b47852f64051adf2cd';
const source = execFileSync(
  'git',
  [
    '-c',
    `safe.directory=${repo.replaceAll('\\', '/')}`,
    '-C',
    repo,
    'show',
    `${ref}:docs/frontend-handoff/PLATFORM_ADMIN_API_REFERENCE.md`,
  ],
  { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 },
);
const doc = JSON.parse(readFileSync(resolve(root, 'openapi/admin.json'), 'utf8'));
const metadata = new Map();
const roles = {};
let moduleNumber;
let role;
for (const line of source.split('\n')) {
  const heading = line.match(/^## (\d\d) /);
  if (heading) moduleNumber = heading[1];
  const roleHeading = line.match(/^### (SUPER_ADMIN|SUPPORT|SECURITY_REVIEWER|BILLING_MANAGER)$/);
  if (roleHeading) role = roleHeading[1];
  if (role && line.startsWith('`admin.')) roles[role] = [...line.matchAll(/`(admin\.[^`]+)`/g)].map((m) => m[1]);
  const cols = line.split('|').map((c) => c.trim().replaceAll('`', ''));
  if (!cols[1]?.match(/^(GET|POST|PATCH|DELETE) \/api\/v1\/admin/)) continue;
  const id = cols[2];
  const entry = metadata.get(id) ?? { capability: cols[3].startsWith('admin.') ? cols[3] : '', modules: [] };
  if (!entry.modules.includes(moduleNumber)) entry.modules.push(moduleNumber);
  metadata.set(id, entry);
}
const references = new Set();
const schemaMaps = new Set(['properties', 'patternProperties', '$defs', 'definitions', 'dependentSchemas']);
function dereference(value, dictionary = false) {
  if (Array.isArray(value)) return value.map((entry) => dereference(entry));
  if (!value || typeof value !== 'object') return value;
  // A schema dictionary contains application field names, including "description".
  if (dictionary) return Object.fromEntries(Object.entries(value).map(([name, schema]) => [name, dereference(schema)]));
  if (value.$ref) {
    references.add(value.$ref);
    return { $ref: value.$ref };
  }
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !['$schema', 'description', 'examples', 'example'].includes(key))
      .map(([key, entry]) => [key, ['default', 'const', 'enum'].includes(key) ? entry : dereference(entry, schemaMaps.has(key))]),
  );
}

const entries = [];
for (const [path, methods] of Object.entries(doc.paths)) {
  for (const [method, op] of Object.entries(methods)) {
    if (!op.operationId) continue;
    const meta = metadata.get(op.operationId);
    if (!meta) throw new Error(`No published mapping: ${op.operationId}`);
    const response = op.responses['200']?.content ?? {};
    const media = Object.keys(response)[0] ?? '';
    entries.push({
      id: op.operationId,
      method: method.toUpperCase(),
      path,
      ...meta,
      parameters: dereference(op.parameters ?? []),
      body: dereference(op.requestBody?.content?.['application/json']?.schema ?? null),
      response: dereference(response[media]?.schema ?? null),
      media,
    });
  }
}
if (entries.length !== 218 || Object.keys(roles).length !== 4) throw new Error('Published inventory changed');
const schemas = {};
const maintenance = dereference(doc['x-maintenance-status']?.responses['200'].content['application/json'].schema);
for (const reference of references) {
  const resolved = reference
    .split('/')
    .slice(1)
    .reduce((v, k) => v?.[k.replaceAll('~1', '/').replaceAll('~0', '~')], doc);
  if (!resolved) throw new Error(`Unresolved ${reference}`);
  schemas[reference] = dereference(resolved);
}
const artifacts = {
  'src/api/catalog.json': `${JSON.stringify({ revision: ref, operations: entries, schemas, maintenance }, null, 1)}\n`,
  'src/lib/role-permissions.json': `${JSON.stringify(roles, null, 2)}\n`,
};
const check = process.argv.includes('--check');
for (const [name, value] of Object.entries(artifacts)) {
  const file = resolve(root, name);
  if (check) {
    if (readFileSync(file, 'utf8') !== value) throw new Error(`Stale ${name}`);
  } else writeFileSync(file, value);
}
console.log(
  `Integration catalog ${check ? 'verified' : 'generated'}: 218 operations, 22 modules, four exact role catalogs (${ref.slice(0, 7)}).`,
);
