import { readFileSync, writeFileSync } from 'node:fs';
import { integrationData } from './integration-data.mjs';

const { catalog, bindings, routes, operationScreens } = integrationData();
const roles = JSON.parse(readFileSync('src/lib/role-permissions.json', 'utf8'));
const status = JSON.parse(readFileSync('docs/coverage-status.json', 'utf8'));
const modules = Array.from({ length: 22 }, (_, i) => String(i + 1).padStart(2, '0'));
const moduleLabels = [
  'Authentication and RBAC',
  'Dashboard',
  'Users',
  'Workspaces',
  'Memberships',
  'Security',
  'Audit Logs',
  'Privacy and Retention',
  'System Health',
  'Jobs',
  'Storage',
  'Backup and Restore',
  'Email and Push Communications',
  'Support Tickets',
  'Moderation',
  'Plans and Entitlements',
  'Subscriptions',
  'Billing and Financial Operations',
  'Feature Flags',
  'Product Configuration',
  'Platform Settings and Maintenance',
  'Product Analytics',
];
let matrix = `# Platform Admin API integration matrix\n\nGenerated with \`node scripts/integration-matrix.mjs\`. Backend revision: \`${catalog.revision}\`.\n\n${catalog.operations.length} distinct Admin operations; 22 modules; ${routes.filter((r) => r.mod !== 'system').length} application routes and three system pages.\nAll rows are implemented and contract-connected. Local verification means generated schema/permission/transport and unit/component checks; it does not establish provisioned backend behavior. Live evidence is recorded separately in [admin-final-operation-matrix.md](admin-final-operation-matrix.md) and the historical [platform-admin-live-api-matrix.md](platform-admin-live-api-matrix.md).\n\n## Module mapping\n\n| Module | Distinct operations (shared operations included) | Status |\n|---|---:|---|\n`;
for (const number of modules)
  matrix += `| ${number} ${moduleLabels[Number(number) - 1]} | ${catalog.operations.filter((op) => op.modules.includes(number)).length} | Contract-connected; Live verification pending |\n`;
matrix +=
  '\n## All operations\n\n| Operation ID | Method / path | Capability | Eligible roles | Existing screens | Local status | Live status |\n|---|---|---|---|---|---|---|\n';
for (const op of catalog.operations) {
  matrix += `| \`${op.id}\` | ${op.method} \`${op.path}\` | ${op.capability ? `\`${op.capability}\`` : 'Auth state machine'} | ${Object.entries(
    roles,
  )
    .filter(([, caps]) => !op.capability || caps.includes(op.capability))
    .map(([role]) => role)
    .join(
      ', ',
    )} | ${[...operationScreens.get(op.id)].map((path) => `\`${path}\``).join(', ')} | Implemented; contract-connected; shared local checks | Not Live-verified |\n`;
}
matrix += '\n## Intentionally unsupported prototype controls\n\n| Screen / controls | Exact contract boundary |\n|---|---|\n';
const limits = [
  ['/account/profile', 'Admin self-profile edits and operator name/email are absent; only local display preferences are editable.'],
  [
    '/account/security',
    'No enrolled-at, remaining recovery-code count or code-regeneration operation. Enrollment secrets are presented once in memory.',
  ],
  ['/admin-operators', 'Directory/provisioning is outside the Admin HTTP contract; restricted operator CLI only.'],
  [
    '/auth/recovery',
    'No unauthenticated recovery/reset endpoint; authorized P2 operators review independent evidence and obtain distinct approval.',
  ],
  ['/dashboard', 'No unsupported invitation inbox rate, invented historical growth or Company-child breakdown.'],
  [
    '/users and /workspaces',
    'No list totals or arbitrary sort. Missing historical login/verification evidence is UNKNOWN, independent of active sessions.',
  ],
  [
    '/workspaces/[workspaceRef]/transfer',
    'Initiation only; no forced acceptance, status or cancellation endpoint. Membership ID is successor access ID.',
  ],
  ['/memberships and /memberships/invitations', 'Lists remain explicitly scoped; no cross-Workspace private relationship directory.'],
  [
    '/users/[userId] related records',
    'Owned Workspaces reuses scoped user memberships with role OWNER. Unsupported per-user support/moderation/subscription/privacy shortcut filters remain unavailable; exact owning-module record/customer authority is required.',
  ],
  ['/audit/[eventId]', 'No event-by-ID operation; inspect immutable rows from authorized category search.'],
  ['/security/alerts', 'Policy reads and reviewed SECURITY_POLICY approvals replace independent prototype rule CRUD.'],
  [
    '/operations/health',
    'No synthetic historical latency/errors, manual incident lifecycle or fabricated readiness. Incidents and internal notes use the existing contracts.',
  ],
  [
    '/operations/jobs/[jobId]',
    'Queue job ID and durable control ID are distinct. No arbitrary names, arguments or general get-job endpoint.',
  ],
  ['/operations/backups/restore', 'HTTP request plus second approval is not a physical restore or off-host verification.'],
  [
    '/communications',
    'SMTP_ACCEPTED and SINK_ACCEPTED are not inbox delivery. Only returned retryActions are enabled; no body/token/secret replay.',
  ],
  [
    '/subscriptions and /billing',
    'Customer-scoped histories replace prototype global directories. No monetization activation, automatic charging, FX or frontend ledger.',
  ],
  [
    '/settings/maintenance',
    'NORMAL/READ_ONLY/FULL authoritative states; SCHEDULED_NOTICE is presentation. No ETA/progress-based reopening.',
  ],
  [
    '/analytics',
    'Policy-configured cohorts, null suppression, observed freshness and coverage only; no historical MRR or invented events.',
  ],
];
for (const [screen, reason] of limits) matrix += `| \`${screen}\` | ${reason} |\n`;
for (const [screen, binding] of Object.entries(bindings))
  if (!binding.reads.length && !binding.actions.length) matrix += `| \`${screen}\` | ${binding.notice} |\n`;
matrix +=
  '\n## Deployment-dependent and Live verification\n\nThe local backend at localhost:3000 was unreachable. No authorized test credentials were supplied. No real Admin login/MFA, per-role allow/deny, revision conflict or mutation has been Live-verified. Do not interpret local fetch doubles as backend evidence.\n\nProvisioning remains external: backend/worker/PostgreSQL, published migrations, Admin identities and MFA, trusted origins, keys, retention catalog and private storage. Live SMTP/Push/inbound/scanner, trusted bounce evidence, actual inbox receipt, off-host backup and physical restore remain operator checks. No deployment or server configuration change was performed.\n';
const path = 'docs/platform-admin-api-integration-matrix.md';
if (process.argv.includes('--check')) {
  if (readFileSync(path, 'utf8') !== matrix) throw new Error('Integration matrix is stale');
} else writeFileSync(path, matrix);
status.contractCommit = catalog.revision;
status.contractOps = catalog.operations.length;
for (const route of routes) {
  const current = status.routes[route.path] ?? {};
  const binding = bindings[route.path];
  status.routes[route.path] = {
    ...current,
    mock: route.path !== '/auth/recovery',
    localComponent: true,
    contract: route.av === 'impl' || route.av === 'partial',
    live: false,
    pending:
      binding?.notice ??
      (route.path === '/auth/recovery'
        ? 'Intentionally unsupported unauthenticated recovery; authorized operators use the P2 independent approval workflow.'
        : route.path === '/admin-operators'
          ? 'Restricted CLI provisioning only; no operator directory or HTTP provisioning contract.'
          : undefined) ??
      (route.mod === 'system'
        ? ''
        : 'Contract-connected; provisioned backend Live verification pending. Optional prototype limits are recorded in the API matrix.'),
  };
}
if (!process.argv.includes('--check')) writeFileSync('docs/coverage-status.json', `${JSON.stringify(status, null, 2)}\n`);
console.log(
  `Integration matrix ${process.argv.includes('--check') ? 'verified' : 'generated'}: ${catalog.operations.length}/${catalog.operations.length} operations, 22/22 modules, ${routes.length} routes accounted for.`,
);
