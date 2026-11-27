/** MOCK MODE ONLY — Feature Flags, Configuration, Settings & Maintenance (P6) and Analytics (P7) fixtures. */
import { OPERATOR_NAMES as OPS, mockDb } from '../db';
import { Rng, ago, ahead } from '../rng';
import { register } from './index';

const r = new Rng(101);
const PV = (vs: Array<[string, string, string, number, string?]>) => vs.map(([v, state, actor, mins, note]) => ({ v, state, actor, at: ago(mins), note }));
const days = (k: number, step = 1) => Array.from({ length: k }, (_, i) => new Date(Date.now() - (k - 1 - i) * step * 86400e3).toISOString().slice(0, 10));
const months = (k: number) => Array.from({ length: k }, (_, i) => new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - (k - 1 - i), 15)).toISOString());

const flags = [
  ['planner.gantt_view', 'rolling out', 25, 'v6', false, 'Team + Company · 25% bucket', OPS[0], ago(300)],
  ['planner.new_editor', 'on', 100, 'v11', false, 'Everyone', OPS[4], ago(60 * 24 * 3)],
  ['calendar.two_way_sync', 'on', 40, 'v4', true, 'Kill switch active', OPS[5], ago(35)],
  ['mobile.offline_mode', 'draft', 0, 'v1 draft', false, 'Internal Workspaces only', OPS[1], ago(60 * 24)],
  ['reports.ai_summary', 'off', 0, 'v2', false, 'Off', OPS[0], ago(60 * 24 * 20)],
].map((x) => ({ id: x[0] as string, key: x[0] as string, st: x[1] as string, stKey: (x[1] as string) === 'rolling out' ? 'rolling' : (x[1] as string), pct: x[2] as number, v: x[3] as string, kill: x[4] as boolean, killKey: x[4] ? 'y' : 'n', sum: x[5] as string, by: x[6] as string, at: x[7] as string }));

const config = [
  ['tasks.max_attachments_per_task', 'Integer', '10', '20', 3, 'Medium', 'Tasks'], ['upload.max_file_size_mb', 'Integer', '25', '50', 1, 'High', 'Storage'], ['reminders.default_lead_minutes', 'Integer', '30', '30', 0, 'Low', 'Notifications'],
  ['calendar.week_start', 'Enum', 'saturday', 'saturday', 2, 'Low', 'Locale'], ['workspace.max_child_teams', 'Integer', '20', '30', 4, 'High', 'Workspaces'], ['search.recent_items', 'Integer', '15', '15', 0, 'Low', 'Search'], ['invitations.expiry_days', 'Integer', '7', '7', 0, 'Medium', 'Workspaces'],
].map((x) => ({ id: x[0] as string, key: x[0] as string, ty: x[1] as string, def: x[2] as string, eff: x[3] as string, ov: x[4] as number, tier: x[5] as string, cat: x[6] as string }));

const changes = [
  ['CHG-410', 'tasks.max_attachments_per_task', '20 → 5', 'draft', 'You', '1,204 tasks above limit'], ['CHG-409', 'workspace.max_child_teams', '20 → 30', 'pending approval', OPS[4], '4 Companies at limit'],
  ['CHG-408', 'upload.max_file_size_mb', '25 → 50', 'scheduled', OPS[4], 'Storage +3% / month (est.)'], ['CHG-405', 'calendar.week_start', 'monday → saturday', 'published', OPS[0], 'fa-IR users'],
  ['CHG-401', 'reminders.default_lead_minutes', '15 → 30', 'rolled back', OPS[1], 'Reverted after feedback'],
].map((x) => ({ id: x[0], k: x[1], d: x[2], s: x[3], by: x[4], im: x[5] }));

const maintenanceIncidents = ['INC-0193'];
const maintenance = { mode: 'off' as 'off' | 'notice' | 'readonly' | 'full', next: 'MW-118', nextStart: ahead(60 * 30), nextEnd: ahead(60 * 32), lastUpdate: ago(6), health: 12 };

register(
  {
    'flags.list': () => flags,
    'flags.flag': (p) => ({
      flag: flags.find((x) => x.key === p.key) ?? null,
      sample: mockDb().workspaces.slice(0, 5).map((w, i) => ({ id: w.id, title: w.profile?.title ?? w.id, type: w.type, parentScopeId: w.parentScopeId, o: i % 4 === 0 ? 'OFF' : 'ON', rule: ['Default', 'Workspace type', 'Percentage bucket (17 < 25)', 'Explicit Workspaces', 'Default'][i] })),
      versions: PV([['v7', 'draft', 'You', 20], ['v6', 'published', OPS[0], 300, 'current'], ['v5', 'superseded', OPS[0], 60 * 24 * 4]]),
    }),
    'flags.evaluate': (p) => (p.flag ? { outcome: 'ON', bucket: 17, evaluated: new Date().toISOString() } : null),
    'config.list': () => config,
    'config.key': (p) => ({ target: mockDb().workspaces[0].profile?.title ?? '', cfg: config.find((x) => x.key === p.key) ?? null, versions: PV([['v6', 'draft', 'You', 12], ['v5', 'published', OPS[4], 60 * 24 * 14, 'current'], ['v4', 'superseded', OPS[4], 60 * 24 * 70]]) }),
    'config.changes': () => changes,
    'settings.categories': () => ({ maintenance: maintenance.mode, changes: [{ t: 'General v9 published — added Persian display name', tone: 'ok', actor: OPS[0], at: ago(60 * 24 * 2) }, { t: 'Maintenance MW-118 scheduled', tone: 'info', actor: OPS[4], at: ago(360) }] }),
    'settings.general': () => ({ versions: PV([['v10', 'draft', 'You', 18], ['v9', 'published', OPS[0], 60 * 24 * 2, 'current'], ['v8', 'superseded', OPS[0], 60 * 24 * 60]]) }),
    'settings.maintenance': () => ({ ...maintenance, incidents: maintenanceIncidents }),
    'settings.maintenance.window': () => [{ t: 'Scheduled', actor: OPS[4] }, { t: 'Activated (Read-only)', tone: 'warn', actor: 'MFA verified · AUD-701223' }, { t: 'Progress: 50%', actor: 'public update' }, { t: 'Health gate passed (12/12)', tone: 'ok', actor: `${OPS[3]} approved reopen` }, { t: 'Reopened', tone: 'ok', actor: '15 min after estimate' }],
    'settings.maintenance.history': () => [
      ['MW-117', 'Read-only', 'Whole platform', 60 * 24 * 14, 60 * 24 * 14 - 120, 60 * 24 * 14 - 135, 'Database minor upgrade', null],
      ['MW-116', 'Full', 'Whole platform', 60 * 24 * 12, 60 * 24 * 12 - 30, 60 * 24 * 12 - 38, 'Failover after outage', 'INC-0190'],
      ['MW-115', 'Notice', 'File uploads', 60 * 24 * 40, 60 * 24 * 40 - 60, 60 * 24 * 40 - 50, 'Storage migration', null],
    ].map((x) => ({ id: x[0] as string, m: x[1] as string, sc: x[2] as string, s: ago(x[3] as number), e: ago(x[4] as number), a: ago(x[5] as number), why: x[6] as string, inc: x[7] as string | null })),
    'settings.changes': () => [['General', 'v10', 'draft', 'You', 'Add week-start preference', null, true], ['Notification policy', 'v4', 'pending approval', OPS[0], 'Weekly digest default off', 'Waiting · APR-2292', false], ['General', 'v9', 'published', OPS[0], 'Persian display name', OPS[3], true], ['Maintenance defaults', 'v3', 'published', OPS[4], 'Default mode Read-only', 'Not required', true]].map((x, i) => ({
      id: String(i), c: x[0] as string, v: x[1] as string, s: x[2] as string, by: x[3] as string, why: x[4] as string, ap: x[5] as string | null, rb: x[6] as boolean,
    })),
    'analytics.overview': () => ({
      lastRun: ago(22), dau: 38420, wau: 71880, mau: 102310, dauMau: 37.6, w4: 41.2, conv: 3.1, adoption: 22.4,
      days: days(90), dauSeries: r.series(90, 33000, 60, 2500), wauSeries: r.series(90, 66000, 70, 1500),
      weeks: days(12, 7), personal: r.series(12, 2200, 20, 300), team: r.series(12, 260, 4, 60), company: r.series(12, 24, 0, 10),
    }),
    'analytics.activity': () => ({ lastRun: ago(22), days: days(30), cur: r.series(30, 21000, 40, 1200), prev: r.series(30, 20000, 20, 1200), actions: [['Task created', 182000], ['Task completed', 141000], ['Comment added', 64000], ['Event scheduled', 38000], ['File attached', 21000]], recurrence: [['Active 1 day / week', 31], ['2–3 days', 34], ['4–5 days', 22], ['6–7 days', 13]], screens: [['Today view', 412000], ['Board', 288000], ['Calendar', 190000], ['Workspace settings', 22000]] }),
    'analytics.retention': () => ({
      lastRun: ago(22),
      cohorts: months(8).map((m, i) => {
        const size = i === 7 ? 14 : r.int(1800, 4200);
        return { m, size, v: Array.from({ length: 8 - i }, (_, k) => (k === 0 ? 100 : Math.max(8, Math.round(100 * Math.pow(0.78, k) + r.int(-4, 4))))) };
      }),
    }),
    'analytics.funnels': () => ({ steps: [['account.signed_up', 10000], ['workspace.created', 7420], ['member.invited', 3110], ['invitation.accepted', 2240], ['task.completed', 1690]], segments: [['Team', 24.1, 4210], ['Company', 31.8, 820], ['Personal → Team upgrade', 9.6, 4970]], cur: 16.9, prev: 15.2 }),
    'analytics.features': () => ({ lastRun: ago(22), adoption: 38.2, repeat: 17.5, exposed: 2054, days: days(30), trend: r.series(30, 20, 0.6, 3), cohorts: [['Exposed (25% bucket)', 2054, '6.2', '+4%'], ['Not yet exposed', 6163, '5.9', '—']], modules: [['Tasks', 96], ['Calendar', 61], ['Boards', 48], ['Reports', 19], ['Gantt (flag)', 9]] }),
    'analytics.events': () => ({
      events: [['task.created', 'v3', 'Tasks', 'workspace_type, platform, locale', 'enabled'], ['task.completed', 'v3', 'Tasks', 'workspace_type, platform', 'enabled'], ['member.invited', 'v2', 'Workspaces', 'workspace_type, role', 'enabled'], ['subscription.started', 'v1', 'Commerce', 'plan_id, currency, source', 'enabled'], ['search.performed', 'v1', 'Search', 'result_count_bucket', 'disabled']].map((x, i) => ({ id: String(i), e: x[0], v: x[1], c: x[2], d: x[3], s: x[4] })),
      kpis: [['Activation rate', 'count(invitation.accepted) / count(workspace.created)'], ['Weekly task completion', 'count(task.completed) / WAU']].map((x, i) => ({ id: String(i), k: x[0], f: x[1] })),
    }),
    'analytics.revenue': (p) => {
      const c = String(p.cur ?? 'EUR');
      const f = c === 'IRR' ? 44500 : c === 'USD' ? 1.1 : 1;
      return { cur: c, lastRun: ago(22), mrr: Math.round(18240 * f), arr: Math.round(218880 * f), conv: 3.1, churn: 1.8, months: months(12), paid: r.series(12, 3800, 120, 200), gifts: r.series(12, 300, 5, 40), team: r.series(12, 6000, 300, 300).map((v) => Math.round(v * f)), company: r.series(12, 3000, 250, 300).map((v) => Math.round(v * f)), addons: r.series(12, 600, 60, 80).map((v) => Math.round(v * f)) };
    },
    'analytics.reports': () => [['Weekly product KPIs', 'Weekly · Mon 09:00', '3 operators', 'Aggregates only', ago(60 * 24), 'succeeded'], ['Monthly revenue (EUR)', 'Monthly · 1st 08:00', '2 operators', 'Billing aggregates', ago(60 * 24 * 23), 'succeeded'], ['Team activation funnel', 'On demand', '—', 'Aggregates only', ago(60 * 24 * 4), 'succeeded'], ['Retention cohorts', 'Weekly · Sun 07:00', '1 operator', 'Cohorts ≥ 20', ago(60 * 24 * 2), 'failed']].map((x, i) => ({
      id: `rpt_${i}`, n: x[0], f: x[1], r: x[2], sc: x[3], last: x[4], s: x[5],
    })),
  },
  {
    'flags.kill': 'confirmed', 'flags.publish': 'scheduled', 'flags.advance': 'confirmed', 'config.publish': 'pending_approval', 'settings.general.publish': 'confirmed',
    'settings.maintenance.schedule': 'scheduled', 'analytics.export': 'queued', 'analytics.report.run': 'queued', 'analytics.policy.publish': 'pending_approval',
  },
  {
    'flags.kill': (key) => {
      const x = flags.find((y) => y.key === key);
      if (x) Object.assign(x, { kill: true, killKey: 'y', sum: 'Kill switch active' });
    },
    'settings.maintenance.activate': (_t, i) => {
      maintenance.mode = (['notice', 'readonly', 'full'].includes(String(i.mode)) ? i.mode : 'readonly') as typeof maintenance.mode;
      maintenance.lastUpdate = new Date().toISOString();
    },
    'settings.maintenance.full': () => {
      maintenance.mode = 'full';
      maintenance.lastUpdate = new Date().toISOString();
    },
  },
);
