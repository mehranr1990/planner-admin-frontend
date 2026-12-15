#!/usr/bin/env node
/**
 * Generates docs/admin-final-operation-matrix.md: one row per Admin operation in the synced catalog,
 * with each verification classification kept in its own column (historical deployed adapter, current
 * local live, local contract/component, mock browser, deployment). Historical rows are never promoted.
 *
 *   node scripts/admin-operation-matrix.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { integrationData } from './integration-data.mjs';

const { catalog, operationScreens } = integrationData();
const roles = JSON.parse(readFileSync('src/lib/role-permissions.json', 'utf8'));
const live = readFileSync('src/api/live.ts', 'utf8');

/* 2026-11-28 deployed matrix (212 operations, previous contract). */
const lines = readFileSync('docs/platform-admin-live-api-matrix.md', 'utf8').split('\n');
const hi = lines.findIndex((l) => l.startsWith('| Modules'));
const head = lines[hi].split('|').map((s) => s.trim());
const historical = new Map(
  lines
    .slice(hi + 2)
    .filter((l) => l.startsWith('|'))
    .map((l) => {
      const c = l.split('|').map((s) => s.trim());
      const r = Object.fromEntries(head.map((h, i) => [h, c[i]]));
      return [r['Operation ID'], r];
    }),
);

const ADDED = new Set([
  'platformAdminP4_get_support_categories',
  'platformAdminP4_post_support_categories',
  'platformAdminP4_patch_support_categories__id',
  'platformAdminP4_get_moderation_reasons',
  'platformAdminP4_post_moderation_reasons',
  'platformAdminP4_patch_moderation_reasons__id',
]);
const CHANGED = {
  platformAdminManagement_get_workspaces_retention_policies:
    'Response union adds the Personal policy; `context` now required (TEAM, COMPANY, PERSONAL) — G-1, Backend 6a4456d',
  platformAdminP4_get_support_tickets: '`categoryId` added',
  platformAdminP4_get_support_tickets__id: '`categoryId`; evidence `status`, `downloadEligible`',
  platformAdminP4_post_support_tickets__id_replies: 'Returned ticket: `categoryId`, evidence fields',
  platformAdminP4_post_support_tickets__id_assign: 'Returned ticket: `categoryId`, evidence fields',
  platformAdminP4_post_support_tickets__id_state: 'Returned ticket: `categoryId`, evidence fields',
  platformAdminP4_post_support_tickets__id_archive: 'Returned ticket: `categoryId`, evidence fields',
  platformAdminP4_get_moderation_cases: '`reasonId` added',
  platformAdminP4_get_moderation_cases__id: '`reasonId`; evidence `status`, `downloadEligible`',
  platformAdminP4_post_moderation_reports: 'Returned case: `reasonId` (request unchanged)',
  platformAdminP4_post_moderation_cases__id_state: 'Returned case: `reasonId`, evidence fields',
  platformAdminP4_post_moderation_cases__id_penalty: 'Returned case: `reasonId`',
};
/* Current local live evidence: real adapters → isolated local backend, disposable DB, synthetic Admins. */
const LOCAL_LIVE = {
  platformAdmin_sign_in_email: '4 roles; 429 Retry-After honoured',
  platformAdmin_two_factor_enable: '4 roles enrolled',
  platformAdmin_two_factor_verify_totp: '4 roles (enrolment + challenge)',
  platformAdmin_sign_out: 'Post-enrolment sign-out',
  platformAdminSession: 'Role confirmed for 4 roles',
  platformAdminManagement_get_users: 'SUPER_ADMIN 200',
  platformAdminManagement_get_workspaces_retention_policies:
    'Backend 6a4456d: SUPER_ADMIN context=PERSONAL 200 (grace 7, backup ≤ 30); SUPPORT, SECURITY_REVIEWER, BILLING_MANAGER 403; TEAM/COMPANY 403 from the local Shared-kernel gate',
};
const LOCAL_BLOCKED_P4 = 'Local P4 gate (restore-replay quarantine on disposable DB): generic 403 for all roles';
const MOCK_BROWSER = new Set([...ADDED, 'platformAdminManagement_get_workspaces_retention_policies']);

const rows = catalog.operations.map((op) => {
  const h = historical.get(op.id);
  const isNew = ADDED.has(op.id);
  const changed = CHANGED[op.id];
  const hist = isNew
    ? 'n/a (new operation)'
    : !h
      ? 'n/a'
      : changed && h.Classification === 'FRONTEND LIVE VERIFIED'
        ? 'FRONTEND LIVE VERIFIED (pre-change contract)'
        : h.Classification === 'NOT TESTED — PRODUCTION SAFETY'
          ? 'SAFETY EXCLUDED'
          : h.Classification === 'PARTIALLY VERIFIED'
            ? 'PARTIAL'
            : h.Classification;
  const localLive = LOCAL_LIVE[op.id] ?? (op.path.includes('/support/') || op.path.includes('/moderation/') ? LOCAL_BLOCKED_P4 : 'Not run');
  const contract = isNew || changed ? 'Yes — targeted tests' : 'Shared catalog/transport checks';
  const browser = MOCK_BROWSER.has(op.id) ? 'Yes' : '—';
  const deployment = isNew || changed ? 'PENDING DEPLOYMENT' : 'Not re-verified (contract unchanged)';
  const need = h && h.Classification !== 'FRONTEND LIVE VERIFIED' ? h.Blocker : isNew || changed ? 'Deployed verification' : '';
  return { op, isNew, changed, hist, localLive, contract, browser, deployment, need, h };
});

const tally = (key) => {
  const out = {};
  for (const r of rows) out[r[key]] = (out[r[key]] ?? 0) + 1;
  return Object.entries(out).sort((a, b) => b[1] - a[1]);
};
const localLiveCount = rows.filter((r) => LOCAL_LIVE[r.op.id]).length;
let md = `# Admin final operation matrix\n\nGenerated with \`node scripts/admin-operation-matrix.mjs\` from \`src/api/catalog.json\` (Backend \`${catalog.revision}\`), \`src/api/screens.ts\`, \`src/api/live.ts\` and the historical [2026-11-28 deployed matrix](platform-admin-live-api-matrix.md). One row per Admin operation. Each verification classification has its own column; historical rows are never promoted by newer local tests.\n\n`;
md += `## Totals\n\n| Measure | Count |\n|---|---:|\n| Current Admin operations | ${rows.length} |\n| Historical Admin operations (Backend 7f85822) | 212 |\n| Added since 7f85822 | ${rows.filter((r) => r.isNew).length} |\n| Changed since 7f85822 | ${rows.filter((r) => r.changed).length} |\n| Unchanged | ${rows.filter((r) => !r.isNew && !r.changed).length} |\n| Removed | 0 |\n| Bound to an Admin route | ${rows.filter((r) => operationScreens.get(r.op.id).size).length} |\n\n`;
md += `### Historical deployed adapter evidence (2026-11-28)\n\n| Classification | Operations |\n|---|---:|\n${tally('hist').map(([k, v]) => `| ${k} | ${v} |`).join('\n')}\n\n`;
md += `### Current local live evidence (isolated local backend)\n\n| Classification | Operations |\n|---|---:|\n| Verified through actual adapters | ${localLiveCount} |\n| Blocked by the local P4 gate | ${rows.filter((r) => r.localLive === LOCAL_BLOCKED_P4).length} |\n| Not run locally | ${rows.filter((r) => r.localLive === 'Not run').length} |\n\n`;
md += `### Local contract/component, mock browser and deployment\n\n| Classification | Operations |\n|---|---:|\n| Local contract + component (targeted tests for new/changed) | ${rows.filter((r) => r.contract.startsWith('Yes')).length} |\n| Mock browser inspected | ${rows.filter((r) => r.browser === 'Yes').length} |\n| PENDING DEPLOYMENT (new or changed) | ${rows.filter((r) => r.deployment === 'PENDING DEPLOYMENT').length} |\n\nNo operation is deployed-verified for this batch. Mock rendering, typechecks and component tests are not live evidence.\n\n`;
md += `## Operations\n\n| Operation ID | Method / path | Module | Schema change | Permission | Eligible roles | Admin route(s) | Adapter | Historical deployed (2026-11-28) | Current local live | Local contract / component | Mock browser | Deployment | Remaining live need |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n`;
for (const r of rows) {
  const eligible = r.op.capability
    ? Object.entries(roles)
        .filter(([, caps]) => caps.includes(r.op.capability))
        .map(([role]) => role)
        .join(', ')
    : 'Auth state machine';
  const routes = [...operationScreens.get(r.op.id)].map((p) => `\`${p}\``).join(', ');
  const adapter = live.includes(`'${r.op.path}'`) ? 'src/api/live.ts' : 'src/api/request.ts';
  const change = r.isNew ? 'ADDED' : r.changed ? `CHANGED — ${r.changed}` : 'Unchanged';
  md += `| \`${r.op.id}\` | ${r.op.method} \`${r.op.path}\` | ${r.op.modules.join(', ')} | ${change} | ${r.op.capability ? `\`${r.op.capability}\`` : '—'} | ${eligible} | ${routes} | ${adapter} | ${r.hist} | ${r.localLive} | ${r.contract} | ${r.browser} | ${r.deployment} | ${String(r.need ?? '').replaceAll('|', '/')} |\n`;
}
writeFileSync('docs/admin-final-operation-matrix.md', md);
console.log(`Operation matrix generated: ${rows.length} operations (${catalog.revision.slice(0, 7)}).`);
