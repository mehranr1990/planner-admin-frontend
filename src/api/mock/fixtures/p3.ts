/** MOCK MODE ONLY — System Health, Jobs, Storage, Backup fixtures (P3 has no contract). */
import { OPERATOR_NAMES as OPS, mockDb } from '../db';
import { Rng, ago, ahead } from '../rng';
import { register } from './index';

const r = new Rng(41);
const GB = 1073741824;

const services = [
  ['API', 'operational', '42 ms', '99.98%'], ['Database (primary)', 'operational', '6 ms', '100%'], ['Job queue', 'degraded', '1.8 s lag', '99.2%'], ['Object storage', 'operational', '88 ms', '99.99%'],
  ['Email provider', 'degraded', 'p95 2.8 s', '98.7%'], ['Push provider', 'not configured', '—', '—'], ['Cache', 'operational', '1 ms', '100%'], ['Backup target', 'operational', '—', '100%'],
].map((x) => ({ id: x[0], name: x[0], st: x[1], lat: x[2], av: x[3], checked: ago(1) }));

const incidents = [
  ['INC-0193', 'high', 'monitoring', 'Email delivery delays', ['Email provider', 'Job queue'], OPS[2], ago(160), null, true],
  ['INC-0192', 'medium', 'resolved', 'Storage upload errors in EU region', ['Object storage'], OPS[4], ago(60 * 24 * 3), ago(60 * 24 * 3 - 74), true],
  ['INC-0190', 'critical', 'resolved', 'API outage during database failover', ['API', 'Database (primary)'], OPS[3], ago(60 * 24 * 12), ago(60 * 24 * 12 - 38), true],
  ['INC-0188', 'low', 'closed', 'Slow admin dashboard queries', ['API'], OPS[1], ago(60 * 24 * 20), ago(60 * 24 * 19), false],
].map((x) => ({ id: x[0] as string, sev: x[1] as string, st: x[2] as string, t: x[3] as string, comp: x[4] as string[], own: x[5] as string, s: x[6] as string, e: x[7] as string | null, vis: x[8] as boolean }));

const opPolicies = [
  ['API 5xx rate', '> 1% for 5 min', 'critical', 'every 10 min', 'Email + in-app', null, 'active'],
  ['Email p95 latency', '> 2 s for 10 min', 'high', 'every 30 min', 'In-app', null, 'active'],
  ['Queue lag', '> 60 s', 'medium', 'every 30 min', 'In-app', ahead(80), 'silenced'],
  ['Disk free (storage node)', '< 15%', 'critical', 'every 15 min', 'Email + in-app', null, 'active'],
  ['Backup age', '> 26 h', 'high', 'hourly', 'Email', null, 'draft'],
].map((x, i) => ({ id: `pol_${i}`, n: x[0] as string, th: x[1] as string, sev: x[2] as string, rep: x[3] as string, ch: x[4] as string, sil: x[5] as string | null, st: x[6] as string }));

const TYPES = ['invoice.reminder', 'privacy.export.build', 'email.dispatch', 'storage.orphan.scan', 'backup.nightly', 'analytics.rollup.hourly', 'subscription.expiry.check'];
const QUEUES = ['billing', 'privacy', 'mail', 'storage', 'ops', 'analytics', 'billing'];
const RISK = ['money', 'privacy', 'low', 'deletion', 'ops', 'low', 'money'];
const jobs = Array.from({ length: 14 }, (_, i) => {
  const st = ['failed', 'running', 'queued', 'succeeded', 'scheduled', 'retrying', 'succeeded'][i % 7];
  return {
    id: `job_${77120 + i}`, type: TYPES[i % 7], q: QUEUES[i % 7], st, att: st === 'failed' ? 3 : st === 'retrying' ? 2 : 1,
    next: st === 'scheduled' || st === 'retrying' ? ahead(r.int(5, 300)) : null, age: r.int(1, 400), created: ago(r.int(1, 400)),
    err: st === 'failed' || st === 'retrying' ? r.pick(['SMTP 421: temporary rate limit', 'Timeout after 30s calling storage', 'Invoice INV-2026-01184 locked by another job']) : null,
    allow: i % 7 !== 4, risk: RISK[i % 7], req: r.hid('req', 12), durations: [r.int(800, 30000), r.int(800, 30000), r.int(800, 30000)],
  };
});

const schedules = [
  ['backup.nightly', 'Every day at 02:30', 'Asia/Tehran', ahead(60 * 14), true, 'Not during full maintenance', 'v3', true],
  ['analytics.rollup.hourly', 'Every hour at :05', 'UTC', ahead(25), true, 'Max 1 concurrent', 'v2', true],
  ['invoice.reminder', 'Every day at 09:00', 'Asia/Tehran', ahead(60 * 21), true, 'Business days only', 'v5', true],
  ['storage.orphan.scan', 'Sundays at 03:00', 'Asia/Tehran', ahead(60 * 24 * 5), false, 'Scan only, no deletion', 'v1', true],
  ['db.vacuum', 'Daily 04:00', 'UTC', ahead(60 * 20), true, 'Infrastructure-managed', 'v1', false],
].map((x) => ({ id: x[0] as string, k: x[0] as string, c: x[1] as string, tz: x[2] as string, nx: x[3] as string, on: x[4] as boolean, con: x[5] as string, v: x[6] as string, al: x[7] as boolean, next5: Array.from({ length: 5 }, (_, i) => ahead(60 * 14 + i * 1440)) }));

const BK_KIND = ['nightly', 'nightly', 'weekly', 'nightly', 'manual', 'nightly', 'nightly', 'weekly', 'nightly', 'monthly'];
const BK_C = ['Full DB', 'Full DB', 'DB + files', 'Full DB', 'Full DB', 'Full DB', 'Full DB', 'DB + files', 'Full DB', 'DB + files + config'];
const backups = Array.from({ length: 10 }, (_, i) => ({
  id: `bkp_${BK_KIND[i]}_${1123 - i}`, kind: BK_C[i], kindKey: BK_C[i].includes('files') ? 'files' : 'db', st: i === 3 ? 'failed' : 'completed', at: ago(60 * (5 + i * 24)),
  size: r.int(38, 46) * GB * (i % 5 === 2 ? 9 : 1), loc: i % 3 === 2 ? 'Off-host (secondary DC)' : 'On-host', enc: 'AES-256', ck: i === 3 ? 'not run' : i === 6 ? 'pending' : 'valid',
  checksum: `sha256:${r.hid('', 4).slice(1)}…${r.hid('', 4).slice(1)}`, ret: i % 5 === 2 ? '90 days' : '14 days', drill: i === 2 ? 'passed' : i === 7 ? 'failed' : 'not run', expires: ahead(60 * 24 * 11),
}));

const PV = (vs: Array<[string, string, string, number, string?]>) => vs.map(([v, state, actor, mins, note]) => ({ v, state, actor, at: ago(mins), note }));

register(
  {
    'health.overview': () => ({
      incident: incidents.find((x) => !['resolved', 'closed'].includes(x.st)) ?? null,
      services,
      hours: Array.from({ length: 48 }, (_, h) => String(h % 24).padStart(2, '0')),
      error: r.series(48, 0.3, 0, 0.3).map((v, i) => (i === 30 || i === 31 ? null : v + 0.1)),
      apiP95: r.series(48, 180, 1, 60),
      emailP95: r.series(48, 1500, 20, 600),
      throughput: r.series(48, 4200, 0, 1800),
    }),
    'health.incidents': () => incidents,
    'health.incident': (p) => {
      const x = incidents.find((y) => y.id === p.id);
      return x ? { ...x, campaign: 'CMP-771' } : null;
    },
    'health.alerts': () => ({ policies: opPolicies, fired: 14, deduped: 61, silenced: 3 }),
    'jobs.list': () => ({ jobs, running: 12, queued: 348, failed24h: 9, oldest: '6m 40s' }),
    'jobs.job': (p) => jobs.find((x) => x.id === p.id) ?? null,
    'jobs.schedules': () => schedules,
    'jobs.retention': () => ({
      versions: PV([['v3', 'draft', 'You', 10], ['v2', 'published', OPS[4], 60 * 24 * 60, 'current'], ['v1', 'superseded', OPS[4], 60 * 24 * 200]]),
      rows: [['All types', 'Succeeded', 'Low', '30 days', 1240330, '3.1 GB'], ['All types', 'Failed', 'Low', '90 days', 8820, '180 MB'], ['privacy.*', 'Any', 'High', '1 year', 4410, '22 MB'], ['invoice.*', 'Any', 'Money', '2 years', 60218, '410 MB']].map((x, i) => ({ id: String(i), ty: x[0], rs: x[1], se: x[2], k: x[3], c: x[4], v: x[5] })),
    }),
    'storage.overview': () => ({
      totalTb: 4.82, capacityPct: 60.3, orphans: 18204, temps: 932,
      months: Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - (11 - i), 15)).toISOString()),
      trend: [3.1, 3.2, 3.35, 3.5, 3.6, 3.8, 3.95, 4.1, 4.3, 4.5, 4.66, 4.82],
      byType: [['Images', 1820, '1.82 TB'], ['PDF documents', 1310, '1.31 TB'], ['Office files', 840, '840 GB'], ['Video', 520, '520 GB'], ['Other', 330, '330 GB']],
      top: mockDb().workspaces.slice(0, 8).map((w, i) => ({ id: w.id, title: w.profile?.title ?? w.id, type: w.type, parentScopeId: w.parentScopeId, used: (40 - i * 4) * GB })),
    }),
    'storage.quotas': () => ({
      versions: PV([['v7', 'draft', 'You', 15], ['v6', 'published', OPS[3], 60 * 24 * 30, 'current'], ['v5', 'superseded', OPS[3], 60 * 24 * 120]]),
      rows: [['Global per Personal Workspace', '10 GB', '80%', '7 days', 'Block new uploads'], ['Global per Team', '200 GB', '85%', '14 days', 'Block new uploads'], ['Global per Company', '2 TB', '85%', '14 days', 'Block new uploads'], ['Override · Nordlicht GmbH', '4 TB', '90%', '30 days', 'Block new uploads']].map((x, i) => ({ id: String(i), s: x[0], q: x[1], w: x[2], g: x[3], b: x[4] })),
    }),
    'storage.cleanup': () => ({
      scan: 'SCN-0412', finished: ago(300),
      rows: [['Orphan attachments', 16820, '388 GB', 'ok'], ['Abandoned temp uploads (> 24h)', 932, '21 GB', 'ok'], ['Export files past expiry', 452, '3.4 GB', 'ok'], ['Referenced by restore point', 210, '4.1 GB', 'prot']].map((x, i) => ({ id: String(i), ty: x[0], c: x[1], s: x[2], p: x[3] })),
      history: [{ t: 'CLN-0098 · 12,410 files · 290 GB removed', tone: 'ok', at: ago(60 * 24 * 30) }, { t: 'CLN-0097 · partially completed (2 batches failed, retried)', tone: 'warn', at: ago(60 * 24 * 60) }],
    }),
    'storage.file': (p) =>
      p.file && p.reason
        ? { id: String(p.file), owner: mockDb().workspaces[0], type: 'application/pdf', size: 482113, uploaded: ago(60 * 24 * 9), log: [{ t: 'Authorization checked', actor: OPS[5], at: ago(0), ref: 'AUD-771204' }, { t: 'Viewed', actor: OPS[3], at: ago(60 * 24 * 2), ref: 'AUD-760233' }] }
        : null,
    'backups.list': () => ({ backups, lastOk: ago(300), drill: 'passed', drillAt: ago(60 * 24 * 12), offhost: 3, failures30d: 1 }),
    'backups.backup': (p) => backups.find((x) => x.id === p.id) ?? null,
    'backups.schedules': () => ({
      versions: PV([['v4', 'draft', 'You', 25], ['v3', 'published', OPS[3], 60 * 24 * 50, 'current'], ['v2', 'superseded', OPS[3], 60 * 24 * 160]]),
      rows: [['Nightly', 'Every day 02:30', 'DB', '14 days', 'On-host only'], ['Weekly', 'Sunday 03:00', 'DB + files', '90 days', 'Off-host: secondary DC'], ['Monthly', '1st day 03:30', 'DB + files + config', '1 year', 'Off-host: secondary DC'], ['Third-party cloud copy', '—', '—', '—', 'Not configured']].map((x, i) => ({ id: String(i), tier: x[0], sc: x[1], cov: x[2], ret: x[3], off: x[4] })),
      oldest: ago(60 * 24 * 365),
    }),
    'backups.restore': () => ({ maintenance: 'MW-118 · Full', id: 'RST-014', backup: 'bkp_weekly_1121', by: OPS[4], at: ago(48), approval: 'APR-2291', backups: backups.filter((b) => b.st !== 'failed').map((b) => b.id) }),
  },
  {
    'health.check': 'queued', 'health.repair': 'queued', 'jobs.retry': 'queued', 'jobs.retention.publish': 'confirmed', 'storage.quotas.publish': 'confirmed',
    'storage.cleanup.scan': 'queued', 'storage.cleanup.launch': 'pending_approval', 'backups.manual': 'queued', 'backups.testRestore': 'scheduled', 'backups.validate': 'queued',
    'backups.policy.publish': 'pending_approval', 'backups.restore.request': 'pending_approval', 'backups.restore.approve': 'pending_approval',
  },
  {
    'health.incident.declare': (_t, i) => {
      incidents.unshift({ id: `INC-0${194 + incidents.length}`, sev: String(i.severity ?? 'high'), st: 'investigating', t: String(i.title ?? 'Incident'), comp: (i.components as string[]) ?? [], own: OPS[5], s: new Date().toISOString(), e: null, vis: !!i.visible });
    },
    'health.incident.ack': (id) => {
      const x = incidents.find((y) => y.id === id);
      if (x && x.st === 'investigating') x.st = 'monitoring';
    },
    'jobs.cancel': (id) => {
      const x = jobs.find((y) => y.id === id);
      if (x) x.st = 'canceled';
    },
    'health.alerts.silence': (id) => {
      const x = opPolicies.find((y) => y.id === id);
      if (x) Object.assign(x, { st: 'silenced', sil: ahead(60) });
    },
    'health.alerts.activate': (id) => {
      const x = opPolicies.find((y) => y.id === id);
      if (x) x.st = 'active';
    },
  },
);
