/** MOCK MODE ONLY — Communications, Support, Moderation fixtures (P4 has no contract). */
import { OPERATOR_NAMES as OPS, mockDb } from '../db';
import { Rng, ago, ahead } from '../rng';
import { register } from './index';

const r = new Rng(71);
const U = (i: number) => {
  const u = mockDb().users[i % mockDb().users.length];
  return { id: u.id, name: u.name, email: u.email, status: u.status };
};
const days = (k: number) => Array.from({ length: k }, (_, i) => new Date(Date.now() - (k - 1 - i) * 86400e3).toISOString().slice(0, 10));
const PV = (vs: Array<[string, string, string, number, string?]>) => vs.map(([v, state, actor, mins, note]) => ({ v, state, actor, at: ago(mins), note }));

const campaigns = [
  ['CMP-771', 'Security notice: new sign-in alerts', 'Global', 'Email + In-app', 'sending', 128406, ago(40)],
  ['CMP-770', 'Planner 5.2 release notes', 'Segment: active Teams', 'In-app', 'scheduled', 8217, ahead(60 * 30)],
  ['CMP-768', 'Invoice reminder batch', 'System', 'Email', 'completed', 412, ago(60 * 24)],
  ['CMP-765', 'Workspace suspension notice', 'Direct', 'Email + In-app', 'completed', 1, ago(60 * 50)],
  ['CMP-762', 'Nowruz greeting (draft)', 'Segment: fa-IR users', 'Email', 'pending approval', 88120, ahead(60 * 24 * 90)],
].map((x) => ({ id: x[0] as string, t: x[1] as string, cat: x[2] as string, ch: x[3] as string, st: x[4] as string, n: x[5] as number, at: x[6] as string }));

const templates = [
  ['security.new_signin', 'v6', 'published', 'Email + In-app', ['en', 'fa'], 'user.first_name, signin.time, signin.device'],
  ['workspace.invitation', 'v9', 'published', 'Email', ['en', 'fa'], 'inviter.name, workspace.name, invite.expires_at'],
  ['billing.invoice_issued', 'v3', 'draft', 'Email', ['en'], 'invoice.number, invoice.total, invoice.due_at'],
  ['account.suspended', 'v4', 'published', 'Email + In-app', ['en', 'fa'], 'suspension.reason, suspension.expires_at'],
  ['maintenance.scheduled', 'v2', 'published', 'In-app', ['en', 'fa'], 'window.start, window.end'],
  ['support.reply', 'v5', 'published', 'Email', ['en', 'fa'], 'ticket.number, reply.excerpt'],
].map((x, i) => ({ id: `tpl_${i}`, key: x[0] as string, v: x[1] as string, st: x[2] as string, ch: x[3] as string, chKey: (x[3] as string).includes('Email') ? 'email' : 'inapp', loc: x[4] as string[], locKey: (x[4] as string[]).join(','), vars: x[5] as string }));

const deliveries = Array.from({ length: 14 }, (_, i) => {
  const st = ['delivered', 'sent', 'queued', 'failed', 'suppressed', 'retrying', 'delivered'][i % 7];
  return {
    id: `dlv_${55100 + i}`, r: U(i * 2).email.replace(/^(.).*(@.*)$/, '$1•••$2'), camp: campaigns[i % 5].id, ch: i % 3 ? 'Email' : 'In-app', chKey: i % 3 ? 'email' : 'inapp', state: st,
    att: [1, 1, 0, 3, 0, 2, 1][i % 7], why: ['', '', '', 'Mailbox does not exist (550)', 'User opted out of this category', 'Provider timeout', ''][i % 7], at: ago(i * 7 + 2),
  };
});

const CATS = ['Account', 'Billing', 'Workspaces', 'Notifications', 'Data & privacy', 'Bug'];
const SUBJ = ['Cannot invite new member to Team', 'Calendar sync stopped after update', 'Request invoice in company name', 'Account locked after password reset', 'How do I move tasks between Workspaces?', 'Duplicate charge on bank transfer', 'Persian date shows wrong month', 'Need data export for audit', 'Push notifications not arriving', 'Owner left the company — need handover'];
const TST = ['New', 'Open', 'Waiting for user', 'Waiting for support', 'Resolved', 'Closed', 'Reopened'];
const tickets = SUBJ.map((s, i) => ({
  id: `TCK-${4810 + i}`, subject: s, user: U(i * 3), ws: i % 3 ? mockDb().workspaces[i % 20].profile?.title ?? null : null, wsId: i % 3 ? mockDb().workspaces[i % 20].id : null,
  status: TST[i % 7], prio: r.pick(['Low', 'Normal', 'Normal', 'High', 'Urgent']), cat: CATS[i % 6], assignee: i % 4 ? OPS[i % 3] : null, sla: [190, 95, -42, 300, 60, 0, 30][i % 7], created: ago(60 * (i * 5 + 3)),
}));

const MSTAT = ['New', 'Triaged', 'Investigating', 'Action taken', 'Dismissed', 'Appealed', 'Closed', 'New', 'Investigating', 'Appealed'];
const MTYPE = ['Spam invitations', 'Abusive comment', 'Impersonation', 'Shared harmful file', 'Spam invitations', 'Abusive comment', 'Other', 'Phishing link in task', 'Harassment in chat', 'Impersonation'];
const cases = Array.from({ length: 10 }, (_, i) => ({
  id: `MOD-${1190 - i}`, st: MSTAT[i], prio: ['high', 'medium', 'high', 'low', 'low', 'medium', 'low', 'medium', 'high', 'high'][i], type: MTYPE[i], rep: U(i + 7), tgt: U(i * 3 + 2), at: ago(60 * (i * 13 + 2)), rv: i % 3 ? OPS[(i % 2) + 1] : null,
}));
const appeals = [...cases.filter((m) => m.st === 'Appealed'), ...cases.slice(3, 5)].map((m, i) => ({
  ...m, id: m.id, orig: OPS[i + 1], dl: ahead(60 * 24 * (3 + i * 2)), sec: i === 0 ? null : OPS[i + 2], ex: i === 1 ? 'The link was posted by a compromised account; I already reset my password.' : 'I did not know the content was not allowed.',
}));

register(
  {
    'comms.overview': () => ({ throttlingIncident: 'INC-0193', accepted: 412880, delivered: 398102, failed: 2140, suppressed: 11204, campaigns, queued: 6204, oldest: '2m 10s', throughput: 1800 }),
    'comms.compose': () => ({ variables: [['window.start', ahead(60 * 30).slice(0, 16).replace('T', ' ')], ['window.end', ahead(60 * 32).slice(0, 16).replace('T', ' ')]], nextCampaign: 'CMP-770', templates: templates.filter((x) => x.st === 'published'), counts: { global: 117932, segment: 8217, direct: 3, system: 412 }, excluded: 412 }),
    'comms.templates': () => templates,
    'comms.template': (p) => ({ tpl: templates.find((x) => x.id === p.id) ?? null, versions: PV([['v5', 'draft', 'You', 15], ['v4', 'published', OPS[0], 60 * 24 * 30, 'current'], ['v3', 'superseded', OPS[0], 60 * 24 * 120]]) }),
    'comms.deliveries': () => deliveries,
    'comms.preferences': () => ({
      versions: PV([['v4', 'draft', 'You', 12], ['v3', 'published', OPS[0], 60 * 24 * 21, 'current'], ['v2', 'superseded', OPS[0], 60 * 24 * 140]]),
      rows: [['Product updates', true, true, 31.2], ['Task reminders', true, true, 8.4], ['Weekly digest', true, false, 22.9], ['Billing notices', true, true, 1.1], ['Tips & onboarding', false, true, 44.0]].map((x, i) => ({ id: String(i), c: x[0] as string, e: x[1] as boolean, a: x[2] as boolean, o: x[3] as number })),
    }),
    'comms.campaign': (p) => {
      const c = campaigns.find((x) => x.id === p.id);
      return c ? { ...c, template: 'security.new_signin v6', trail: [{ t: 'Submitted', actor: OPS[0] }, { t: 'Approved (second operator, MFA)', tone: 'ok', actor: OPS[3], ref: 'APR-2286' }] } : null;
    },
    'support.queue': () => ({ tickets, kpi: { new: 12, waiting: 31, breached: 2, resolved7d: 214 } }),
    'support.operators': () => OPS,
    'support.ticket': (p) => {
      const t = tickets.find((x) => x.id === p.id);
      return t ? { ...t, timeline: [{ t: 'Created by customer', at: t.created }, { t: `Assigned to ${OPS[0]}`, at: ago(310) }, { t: 'Status → Waiting for user', tone: 'warn', at: ago(300) }, { t: 'Customer replied → Waiting for support', tone: 'info', at: ago(120) }], thread: [
        { who: t.user.name, kind: 'customer', at: t.created, text: 'After the last update I cannot invite anyone to our Team. The button is grey. We need to add two people today.', file: 'screenshot-invite.png · 220 KB' },
        { who: OPS[0], kind: 'public', at: ago(300), text: 'Thanks for the screenshot. Your Team has reached its seat capacity (10 of 10). An owner can free a seat or upgrade. I have shared the steps by email.' },
        { who: OPS[1], kind: 'internal', at: ago(240), text: 'Checked metadata only: 10/10 seats, owner is the requester. No bug. Never shown to the customer.' },
        { who: t.user.name, kind: 'customer', at: ago(120), text: 'Understood. Can you confirm whether removing an inactive member frees the seat right away?' },
      ] } : null;
    },
    'support.queues': () => ({
      versions: PV([['v6', 'draft', 'You', 8], ['v5', 'published', OPS[2], 60 * 24 * 14, 'current'], ['v4', 'superseded', OPS[2], 60 * 24 * 70]]),
      sim: { first: ahead(60 * 24 * 2), resolution: ahead(60 * 24 * 3) },
      rows: [['Account', OPS[0], 'Normal', '4 h', '2 business days', '1 h before'], ['Billing', OPS[2], 'High', '2 h', '1 business day', '30 min before'], ['Workspaces', OPS[1], 'Normal', '4 h', '3 business days', '1 h before'], ['Data & privacy', OPS[2], 'High', '8 h', '30 days', '2 days before'], ['Bug', 'Unassigned', 'Normal', '8 h', '5 business days', '1 day before']].map((x, i) => ({ id: String(i), q: x[0], a: x[1], p: x[2], f: x[3], rs: x[4], e: x[5] })),
    }),
    'support.reports': () => ({
      created: 1204, median: '42 min', overdue: 2, csat: 91.4,
      byCat: [['Account', 330], ['Workspaces', 280], ['Billing', 210], ['Notifications', 160], ['Bug', 140], ['Data & privacy', 84]],
      byState: [['Resolved', 840], ['Waiting for user', 140], ['Waiting for support', 31], ['Open', 120], ['New', 12]],
      labels: days(30), series: r.series(30, 45, 0, 20),
      ops: OPS.slice(0, 3).map((o, i) => ({ id: String(i), o, a: [48, 39, 22][i], r: [210, 188, 96][i], f: [38, 44, 51][i] })),
    }),
    'moderation.queue': () => cases,
    'moderation.case': (p) => {
      const c = cases.find((x) => x.id === p.id);
      return c ? { ...c, detail: {
        description: 'This user keeps inviting our whole company to a fake “prize” Team with a phishing link in the task description.',
        itemRef: 'task:tsk_4Kp9mZ2q', itemScope: mockDb().workspaces[5].profile?.title ?? '',
        item: { title: 'Claim your team prize!!!', before: 'Click', url: 'hxxp://prize-claim.example/login', after: 'and sign in with your Planner password to receive 12 months free.', viewRef: 'AUD-771390' },
        evidence: 'invite-screenshot.png · 310 KB',
        history: [{ t: 'Triaged → high priority', tone: 'warn', actor: OPS[2], at: ago(180) }, { t: 'Reported item viewed', tone: 'info', actor: OPS[2], ref: 'AUD-771122', at: ago(150) }, { t: 'Internal note', note: 'Same link reported in MOD-1186. Likely spam campaign.', int: true, at: ago(120) }],
        related: ['MOD-1186'],
      } } : null;
    },
    'moderation.appeals': () => appeals,
    'moderation.policies': () => ({
      versions: PV([['v3', 'draft', 'You', 18], ['v2', 'published', OPS[2], 60 * 24 * 33, 'current'], ['v1', 'superseded', OPS[2], 60 * 24 * 200]]),
      rows: [['Spam invitations', 'Warn, restrict, suspend', '14 days', '1 year'], ['Abusive content', 'Warn, restrict, suspend', '14 days', '1 year'], ['Impersonation', 'Restrict, suspend', '30 days', '2 years'], ['Phishing / malware', 'Restrict, suspend', '30 days', '2 years'], ['Other', 'Warn, dismiss', '14 days', '1 year']].map((x, i) => ({ id: String(i), c: x[0], a: x[1], d: x[2], r: x[3] })),
    }),
  },
  { 'comms.send': 'confirmed', 'comms.broadcast': 'pending_approval', 'comms.schedule': 'scheduled', 'comms.preferences.publish': 'confirmed', 'comms.template.publish': 'confirmed', 'comms.export': 'queued', 'comms.delivery.retry': 'queued', 'support.export': 'queued' },
  {
    'support.assign': (id, i) => {
      const x = tickets.find((y) => y.id === id);
      if (x) Object.assign(x, { assignee: String(i.assignee ?? OPS[5]), prio: String(i.priority ?? x.prio), status: String(i.status ?? x.status) });
    },
    'support.status': (id, i) => {
      const x = tickets.find((y) => y.id === id);
      if (x && i.status) x.status = String(i.status);
    },
    'moderation.claim': (id) => {
      const x = cases.find((y) => y.id === id);
      if (x) Object.assign(x, { rv: OPS[5], st: x.st === 'New' ? 'Triaged' : x.st });
    },
    'moderation.decide': (id) => {
      const x = cases.find((y) => y.id === id);
      if (x) x.st = 'Action taken';
    },
    'comms.campaign.cancel': (id) => {
      const x = campaigns.find((y) => y.id === id);
      if (x) x.st = 'canceled';
    },
    'moderation.appeal.assign': (id, i) => {
      const x = appeals.find((y) => y.id === id);
      if (x) x.sec = String(i.reviewer);
    },
  },
);
