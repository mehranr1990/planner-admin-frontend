/** MOCK MODE ONLY — Security, Audit, Privacy fixtures (P2 has no approved contract). */
import { OPERATOR_NAMES as OPS, mockDb } from '../db';
import { Rng, ago, ahead } from '../rng';
import { register } from './index';

const r = new Rng(21);
const U = (i: number) => mockDb().users[i % mockDb().users.length];
const W = (i: number) => mockDb().workspaces[i % mockDb().workspaces.length];
const days = (k: number) => Array.from({ length: k }, (_, i) => new Date(Date.now() - (k - 1 - i) * 86400e3).toISOString().slice(0, 10));

const approvals = [
  { id: 'APR-2291', act: 'Restore backup to staging', tgt: 'bkp_nightly_1123', by: OPS[4], at: ago(48), exp: ahead(192), st: 'pending', dig: 'sha256:9f2c…41ab', rv: null as string | null, self: false, stale: false },
  { id: 'APR-2290', act: 'Publish audit retention v8', tgt: 'policy/audit-retention', by: OPS[5], at: ago(130), exp: ahead(60 * 20), st: 'pending', dig: 'sha256:11e0…7c3d', rv: null, self: true, stale: false },
  { id: 'APR-2288', act: 'Global broadcast (security notice)', tgt: 'campaign CMP-771', by: OPS[0], at: ago(300), exp: ahead(60 * 5), st: 'pending', dig: 'sha256:a4b1…0e92', rv: null, self: false, stale: true },
  { id: 'APR-2281', act: 'Admin MFA recovery', tgt: 'adm_Jb3k91Qe', by: OPS[2], at: ago(60 * 26), exp: ago(60 * 2), st: 'approved', dig: 'sha256:c771…9a10', rv: OPS[3], self: false, stale: false },
  { id: 'APR-2277', act: 'Bulk suspend 64 users', tgt: 'PRV-88102', by: OPS[1], at: ago(60 * 50), exp: ago(60 * 26), st: 'denied', dig: 'sha256:5d0e…ffa2', rv: OPS[5], self: false, stale: false },
  { id: 'APR-2270', act: 'Configuration publish', tgt: 'config/tasks.max_attachments', by: OPS[4], at: ago(60 * 24 * 4), exp: ago(60 * 24 * 3), st: 'expired', dig: 'sha256:0b9a…34c1', rv: null, self: false, stale: false },
];

const rules = [
  ['Failed sign-ins per account', 'Authentication', 'high', '≥ 10 / 15 min', 'Email + in-app', 'None', true, '5 / 15 min'],
  ['Admin sign-in from new device', 'Admin', 'medium', '1 event', 'In-app', 'None', true, null],
  ['Bulk suspend above 50 users', 'Approval', 'high', '1 event', 'Email', 'None', true, null],
  ['Password reset bursts', 'Authentication', 'medium', '≥ 200 / hour', 'In-app', '02:00–04:00 maintenance', true, '500 / hour'],
  ['Session revocations spike', 'Session', 'low', '≥ 1,000 / hour', 'In-app', 'None', false, null],
].map((x, i) => ({ id: `rule_${i}`, name: x[0], type: x[1], sev: x[2], th: x[3], ch: x[4], sil: x[5], on: x[6] as boolean, min: x[7] as string | null }));

const kinds = [
  ['user.suspend', 'Account', 'high'], ['session.revoke', 'Security', 'medium'], ['workspace.metadata.update', 'Workspace', 'low'], ['invoice.version.create', 'Billing', 'high'],
  ['flag.publish', 'Configuration', 'medium'], ['privacy.export.download', 'Privacy', 'high'], ['storage.private_file.view', 'Privacy', 'high'], ['admin.signin', 'Admin', 'low'], ['ticket.reply.public', 'Support', 'low'],
];
const audit = Array.from({ length: 18 }, (_, i) => {
  const k = kinds[i % kinds.length];
  return {
    id: `evt_${920113 - i * 37}`, at: ago(i * 47 + 3), actorT: i % 5 === 3 ? 'User' : i % 7 === 6 ? 'System' : 'Admin',
    actor: i % 5 === 3 ? U(i).name : i % 7 === 6 ? 'scheduler' : OPS[i % 6], act: k[0], category: k[1], sens: k[2],
    tgt: i % 3 ? U(i * 2).id : W(i).id, tgtKind: i % 3 ? 'user' : 'workspace', outcome: i % 11 === 5 ? 'denied' : i % 13 === 7 ? 'failed' : 'succeeded',
    req: r.hid('req', 12), src: r.pick(['admin-web', 'admin-web', 'scheduler', 'planner-api']), actor_type: i % 5 === 3 ? 'user' : i % 7 === 6 ? 'system' : 'admin',
  };
});

const STAGES = ['submitted', 'in review', 'approved', 'processing', 'completed', 'failed', 'pending', 'completed'];
const prq = Array.from({ length: 12 }, (_, i) => ({
  id: `PRV-${5120 + i}`, kind: i % 3 === 1 ? 'delete' : 'export', subject: U(i * 3 + 1).id, subjectName: U(i * 3 + 1).name, subjectEmail: U(i * 3 + 1).email,
  ws: i % 4 ? W(i).profile?.title ?? null : null, stage: STAGES[i % 8], created: ago(60 * (i * 9 + 4)), due: ahead(60 * 24 * (30 - i)), retry: i % 8 === 5 ? 2 : 0, rv: i % 3 ? OPS[i % 4] : null,
}));

const exportsList = Array.from({ length: 7 }, (_, i) => ({
  id: `EXP-${880 + i}`, subject: U(i * 5).id, subjectName: U(i * 5).name, subjectEmail: U(i * 5).email, fmt: i % 2 ? 'ZIP (JSON + files)' : 'JSON',
  prog: [100, 64, 100, 12, 100, 0, 100][i], st: ['completed', 'processing', 'completed', 'processing', 'expired', 'failed', 'completed'][i], size: [331, 0, 48, 0, 902, 0, 12][i] * 1048576, exp: ahead(60 * 24 * (6 - i)),
}));

const deletions = [
  ['DEL-301', 'Account', U(3).name, 'In recovery window', 23, true],
  ['DEL-300', 'Team', 'Lumen Events', 'Blocked', null, false],
  ['DEL-298', 'Company', 'Tabriz Textiles', 'In recovery window', 4, true],
  ['DEL-291', 'Account', U(8).name, 'Purged', 0, true],
].map((x) => ({ id: x[0] as string, ty: x[1] as string, nm: x[2] as string, st: x[3] as string, d: x[4] as number | null, pre: x[5] as boolean }));

const recovery = [
  { id: 'REC-0042', op: OPS[2], opid: 'adm_Jb3k91Qe', stg: 2, at: ago(60 * 26), ev: 3 },
  { id: 'REC-0041', op: OPS[1], opid: 'adm_Qm2p77Lx', stg: 1, at: ago(60 * 70), ev: 1 },
  { id: 'REC-0037', op: OPS[4], opid: 'adm_Zx8c11Pa', stg: 4, at: ago(60 * 24 * 30), ev: 4 },
];

register(
  {
    'security.overview': () => ({
      kpis: { events: 18420, failed: 2214, lockouts: 37, highCases: 2, approvals: approvals.filter((a) => a.st === 'pending').length, recovery: 1, sessions: 96412, rateLimited: 12804 },
      labels: days(14),
      failures: { users: r.series(14, 300, 2, 90), admins: r.series(14, 6, 0, 6) },
      byType: [['Sign-in failed', 2214], ['Session revoked', 1180], ['Password reset requested', 940], ['MFA challenge failed', 212], ['Account locked', 37], ['Sensitive action approved', 19]],
      recent: [
        ['Account locked after 10 failed attempts', U(2).id, 'high', ago(14), 'auth'], ['Admin sign-in from new device', 'adm_7Hq2kZr9', 'medium', ago(52), 'auth'],
        ['Sessions revoked by operator', U(5).id, 'low', ago(90), 'session'], ['Backup restore requested', 'bkp_nightly_1123', 'high', ago(48), 'approval'], ['MFA recovery request created', 'adm_Jb3k91Qe', 'high', ago(60 * 26), 'recovery'],
      ].map((x, i) => ({ id: audit[i].id, t: x[0], tg: x[1], sev: x[2], at: x[3], type: x[4] })),
    }),
    'security.userSessions': (p) => {
      const u = mockDb().users.find((x) => x.id === p.user) ?? null;
      return {
        user: u,
        sessions: u
          ? [['Chrome 131 · Android', ago(180), ago(8), ahead(60 * 24 * 13)], ['Planner iOS 4.12', ago(60 * 24 * 6), ago(300), ahead(60 * 24 * 8)], ['Firefox 132 · Windows', ago(60 * 24 * 12), ago(60 * 24 * 2), ahead(60 * 24 * 2)]]
              .slice(0, Math.max(1, u.security.activeSessions))
              .map((x, i) => ({ id: `ses_${u.id.slice(0, 4)}${i}`, dev: x[0], c: x[1], l: x[2], e: x[3] }))
          : [],
      };
    },
    'security.approvals': () => approvals.map((a) => ({ ...a, diff: [['Target environment', '—', 'staging'], ['Maintenance link', '—', 'MW-118 (Read-only)']] })),
    'security.recovery': () => recovery.map((x) => ({ ...x, checklist: [[true, `Video call with known colleague (${OPS[4]})`], [true, 'Employee record matches name and role'], [true, 'Request came from the operator’s verified email'], ['w', 'Backup codes reported lost — confirm no recent use']], evidence: ['hr-confirmation.pdf · 212 KB', 'call-notes.txt · 4 KB', 'device-report.png · 640 KB'].slice(0, x.ev) })),
    'security.rules': () => rules,
    'audit.events': () => audit,
    'audit.event': (p) => {
      const e = audit.find((x) => x.id === p.id);
      return e ? { ...e, diff: [['status', 'active', 'suspended'], ['suspension.expires_at', '—', ahead(60 * 24 * 14)], ['suspension.public_reason', '—', 'Repeated spam invitations'], ['password_hash', '[redacted]', '[redacted]']], publicReason: 'Repeated spam invitations to unknown addresses.', internal: { note: 'Linked to moderation case MOD-1182.', related: 'APR-2277' } } : null;
    },
    'audit.retention': () => ({
      versions: [
        { v: 'v8', state: 'draft', actor: 'You', at: ago(20) },
        { v: 'v7', state: 'published', actor: OPS[0], at: ago(60 * 24 * 9), note: 'current' },
        { v: 'v6', state: 'superseded', actor: OPS[4], at: ago(60 * 24 * 41) },
        { v: 'v5', state: 'superseded', actor: OPS[0], at: ago(60 * 24 * 90) },
      ],
      effective: ahead(60 * 24 * 30),
      rows: [
      ['Security & admin', '7 years', '7 years', 1820441], ['Account & Workspace', '3 years', '2 years', 2014220], ['Billing', '10 years', '10 years', 410022], ['Privacy', '6 years', '6 years', 88120], ['Support & moderation', '2 years', '2 years', 487330],
    ].map((x, i) => ({ id: String(i), c: x[0], cur: x[1], nw: x[2], cnt: x[3] })),
    }),
    'privacy.overview': () => ({
      exportOpen: prq.filter((x) => x.kind === 'export' && !['completed', 'failed'].includes(x.stage)).length,
      deleteOpen: prq.filter((x) => x.kind === 'delete' && !['completed', 'failed'].includes(x.stage)).length,
      oldestDays: 6,
      failed: prq.filter((x) => x.stage === 'failed').length,
      byState: ['submitted', 'in review', 'approved', 'processing', 'failed'].map((s) => [s, prq.filter((x) => x.stage === s).length]),
      tombstones: 18204,
      lastCheck: ago(60 * 7),
    }),
    'privacy.requests': () => prq,
    'privacy.request': (p) => {
      const x = prq.find((y) => y.id === p.id);
      if (!x) return null;
      const del = x.kind === 'delete';
      const owned = W(1).profile?.title ?? 'Team';
      return {
        ...x,
        blocker: del ? owned : null,
        scopes: [
          ['Account profile & settings', 'User', 'Included', ''],
          ['Personal Workspace (128 tasks)', 'Personal', 'Included', ''],
          [owned, 'Team · Owner', del ? 'Blocked' : 'Included', del ? 'Ownership handover required first' : ''],
          [W(4).profile?.title ?? 'Company', 'Company · Member', 'Own contributions only', ''],
          ['Uploaded files (312 MB)', 'Files', 'Included', ''],
        ].map((s, i) => ({ id: String(i), s: s[0], ty: s[1], res: s[2], b: s[3] })),
      };
    },
    'privacy.policies': () => ({
      versions: [
        { v: 'v5', state: 'draft', actor: 'You', at: ago(30) },
        { v: 'v4', state: 'published', actor: OPS[2], at: ago(60 * 24 * 40), note: 'current' },
        { v: 'v3', state: 'superseded', actor: OPS[2], at: ago(60 * 24 * 160) },
      ],
      rows: [
      ['Deleted account', '30 days', 'Purge', 'Tombstone replayed'], ['Deleted Workspace', '30 days', 'Purge', 'Tombstone replayed'], ['Completed exports', '7 days', 'Delete file', 'Not in backups'],
      ['Closed support tickets', '2 years', 'Anonymize', 'Tombstone replayed'], ['Inactive accounts', 'Never automatic', '—', '—'],
    ].map((x, i) => ({ id: String(i), ty: x[0], rec: x[1], act: x[2], bk: x[3] })),
    }),
    'privacy.exports': () => exportsList,
    'privacy.deletions': () => deletions,
  },
  {
    'security.approvals.approve': 'confirmed',
    'security.approvals.reject': 'confirmed',
    'security.recovery.approve': 'pending_approval',
    'audit.retention.publish': 'pending_approval',
    'privacy.policy.publish': 'pending_approval',
    'privacy.requests.approve': 'queued',
    'privacy.requests.retry': 'queued',
    'privacy.requests.execute': 'queued',
    'privacy.deletions.start': 'pending_approval',
    'privacy.deletions.purge': 'queued',
    'privacy.exports.request': 'queued',
  },
  {
    'security.approvals.approve': (id) => {
      const a = approvals.find((x) => x.id === id);
      if (a) Object.assign(a, { st: 'approved', rv: OPS[5] });
    },
    'security.approvals.reject': (id) => {
      const a = approvals.find((x) => x.id === id);
      if (a) Object.assign(a, { st: 'denied', rv: OPS[5] });
    },
    'security.rules.toggle': (id) => {
      const x = rules.find((y) => y.id === id);
      if (x) x.on = !x.on;
    },
    'privacy.requests.approve': (id) => {
      const x = prq.find((y) => y.id === id);
      if (x) x.stage = 'processing';
    },
    'privacy.requests.retry': (id) => {
      const x = prq.find((y) => y.id === id);
      if (x) Object.assign(x, { stage: 'processing', retry: x.retry + 1 });
    },
    'privacy.requests.cancel': (id) => {
      const x = prq.find((y) => y.id === id);
      if (x) x.stage = 'canceled';
    },
    'privacy.deletions.recover': (id) => {
      const x = deletions.find((y) => y.id === id);
      if (x) Object.assign(x, { st: 'Recovered', d: null });
    },
  },
);
