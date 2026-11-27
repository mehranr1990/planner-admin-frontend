/** MOCK MODE ONLY — Plans, Subscriptions, Billing fixtures (P5 has no contract; monetization off). */
import { OPERATOR_NAMES as OPS, mockDb } from '../db';
import { Rng, ago, ahead } from '../rng';
import { register } from './index';

const r = new Rng(91);
const PV = (vs: Array<[string, string, string, number, string?]>) => vs.map(([v, state, actor, mins, note]) => ({ v, state, actor, at: ago(mins), note }));
const wsLite = (i: number) => {
  const shared = mockDb().workspaces.filter((w) => w.type !== 'PERSONAL');
  const w = shared[i % shared.length];
  return { id: w.id, title: w.profile?.title ?? w.id, type: w.type, parentScopeId: w.parentScopeId };
};
const months = (k: number) => Array.from({ length: k }, (_, i) => new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - (k - 1 - i), 15)).toISOString());

const plans = [
  ['pln_starter', 'Starter', 'published', 'Public', ['Personal'], 'v4', 2, 84120],
  ['pln_team', 'Team Pro', 'published', 'Public', ['Team'], 'v3', 4, 5210],
  ['pln_company', 'Company Plus', 'published', 'Targeted', ['Company'], 'v2', 3, 412],
  ['pln_edu', 'Education', 'published', 'Private', ['Team', 'Company'], 'v1', 1, 38],
  ['pln_team_v4', 'Team Pro (next)', 'draft', 'Admin-only', ['Team'], 'v4 draft', 4, null],
  ['pln_legacy', 'Legacy Team 2024', 'archived', 'Private', ['Team'], 'v7', 2, 61],
].map((x) => ({ id: x[0] as string, name: x[1] as string, st: x[2] as string, vis: x[3] as string, sc: x[4] as string[], scKey: (x[4] as string[]).join(','), v: x[5] as string, prices: x[6] as number, subs: x[7] as number | null }));

const features = [
  ['tasks.unlimited', 'Tasks', 'Unlimited tasks', null, 'available'], ['storage.capacity', 'Storage', 'Storage capacity', 'GB', 'available'], ['members.seats', 'Workspaces', 'Member seats', 'seats', 'available'],
  ['calendar.sync', 'Calendar', 'Calendar sync', null, 'available'], ['reports.advanced', 'Reports', 'Advanced reports', null, 'available'], ['automation.rules', 'Automation', 'Automation rules', 'rules / month', 'dev'],
  ['gantt.view', 'Views', 'Gantt view', null, 'dev'], ['audit.export', 'Admin', 'Workspace audit export', null, 'available'],
].map((x) => ({ id: x[0] as string, key: x[0] as string, mod: x[1] as string, name: x[2] as string, unit: x[3] as string | null, st: x[4] as string }));

const addons = [
  ['add_storage100', 'Storage +100 GB', ['Team', 'Company'], 'available', 312], ['add_seats10', 'Seats +10', ['Team', 'Company'], 'available', 128],
  ['add_reports', 'Advanced reports', ['Team'], 'available', 44], ['add_priority', 'Priority support', ['Company'], 'draft', 0],
].map((x) => ({ id: x[0] as string, name: x[1] as string, sc: x[2] as string[], st: x[3] as string, cust: x[4] as number }));

const prices = [['EUR', 12, 'Monthly', 'Recurring', null, true], ['EUR', 120, 'Yearly', 'Recurring', null, true], ['USD', 13, 'Monthly', 'Recurring', null, true], ['IRR', 4900000, 'Monthly', 'Recurring', null, true], ['EUR', 900, '18 months (custom)', 'Negotiated', 'Nordlicht GmbH', true], ['EUR', 10, 'Monthly', 'Recurring', null, false]].map((x, i) => ({
  id: `prc_${i}`, cur: x[0] as string, amt: x[1] as number, per: x[2] as string, ty: x[3] as string, ov: x[4] as string | null, on: x[5] as boolean,
}));

const CUR = ['EUR', 'USD', 'IRR'];
const subs = Array.from({ length: 14 }, (_, i) => {
  const ws = wsLite(i);
  return {
    id: `sub_${ws.id.slice(0, 8)}`, ws, plan: ws.type === 'COMPANY' ? 'Company Plus' : 'Team Pro', planId: ws.type === 'COMPANY' ? 'pln_company' : 'pln_team', v: ws.type === 'COMPANY' ? 'v2' : 'v3',
    st: ['active', 'active', 'scheduled', 'paused', 'active', 'canceled', 'expired', 'active'][i % 8], start: ago(60 * 24 * (40 + i * 9)), end: ahead(60 * 24 * (30 + i * 11)),
    ren: ['Manual', 'None', 'Manual', 'Manual'][i % 4], src: i % 3 === 1 ? 'Complimentary' : 'Paid · external', srcKey: i % 3 === 1 ? 'comp' : 'ext', addons: i % 4, cur: CUR[i % 3], price: CUR[i % 3] === 'IRR' ? 4900000 : 12,
  };
});

const invoices = Array.from({ length: 24 }, (_, i) => {
  const c = CUR[i % 3];
  const amt = c === 'IRR' ? r.int(40, 900) * 100000 : Math.round((r.int(9, 480) * 10 - 0.01 * r.int(0, 1)) * 100) / 100;
  const status = ['draft', 'issued', 'paid', 'paid', 'voided', 'issued', 'paid'][i % 7];
  return {
    id: `INV-2026-${String(1180 + i).padStart(5, '0')}`, ws: wsLite(i), cur: c, amount: amt, balance: status === 'paid' || status === 'voided' ? 0 : amt, status,
    created: ago(r.int(600, 60 * 24 * 90)), issued: status === 'draft' ? null : ago(r.int(500, 60 * 24 * 80)), due: status === 'draft' ? null : ahead(r.int(60, 60 * 24 * 30)), ver: i === 2 ? 2 : 1,
  };
});

const payments = invoices
  .filter((v, i) => v.status === 'paid' || i % 5 === 1)
  .map((v, i) => ({
    id: `pay_${String(i).padStart(3, '0')}${v.id.slice(-3)}`, inv: v.id, method: r.pick(['Bank transfer', 'Manual (cash)', 'External provider', 'Crypto (manual)']), ref: `TRX-${r.int(100000, 999999)}`,
    amount: v.amount, cur: v.cur, evidence: r.pick(['verified', 'pending', 'verified', 'missing']), status: v.status === 'paid' ? 'confirmed' : 'pending', by: v.status === 'paid' ? OPS[3] : null, at: ago(r.int(300, 60 * 24 * 60)),
  }));

register(
  {
    'plans.catalog': () => plans,
    'plans.features': () => features,
    'plans.plan': (p) => ({
      plan: plans.find((x) => x.id === p.id) ?? null,
      features: features.slice(0, 5),
      assoc: Array.from({ length: 6 }, (_, i) => ({ ...wsLite(i), id: wsLite(i).id, src: i % 3 === 1 ? 'Complimentary' : 'Paid · external', sub: subs[i].id })),
      versions: PV([['v4', 'draft', 'You', 60], ['v3', 'published', OPS[3], 60 * 24 * 60, 'existing + new'], ['v2', 'superseded', OPS[3], 60 * 24 * 200], ['v1', 'superseded', OPS[0], 60 * 24 * 400]]),
      prices,
      priceHistory: [{ t: 'EUR monthly 10.00 → 12.00 (new purchases)', actor: OPS[3], at: ago(60 * 24 * 60) }, { t: 'IRR monthly added', actor: OPS[3], at: ago(60 * 24 * 90) }],
    }),
    'plans.addons': () => addons,
    'plans.addon': (p) => ({
      addon: addons.find((x) => x.id === p.id) ?? null,
      grants: Array.from({ length: 5 }, (_, i) => ({ ...wsLite(i), q: i + 1, src: i % 2 ? 'Complimentary' : 'Paid · external', overlap: i === 2 })),
      versions: PV([['v2', 'published', OPS[3], 60 * 24 * 30, 'current'], ['v1', 'superseded', OPS[3], 60 * 24 * 180]]),
    }),
    'plans.eligibility': () => ({
      rules: [['Company Plus', 'Targeted', 'Company · ≥ 50 members', 412], ['Education', 'Private', 'Workspaces with verified .edu domain', 38], ['Team Pro (next)', 'Admin-only', 'Operators only', 0], ['Starter', 'Public', 'All Personal', 121044]].map((x, i) => ({ id: String(i), p: x[0] as string, v: x[1] as string, r: x[2] as string, c: x[3] as number })),
      preview: plans.slice(0, 4).map((p, i) => ({ id: p.id, p: p.name, e: i !== 0, vis: i === 1 || i === 2 })),
    }),
    'subs.list': () => subs,
    'subs.sub': (p) => ({
      sub: subs.find((x) => x.id === p.id) ?? null,
      invoices: invoices.slice(0, 3),
      credit: { amount: 4.2, cur: 'EUR' },
      history: [
        ['Granted · paid externally', 'ok', false, OPS[3], 60 * 24 * 120], ['Payment recorded TRX-482110 (bank transfer)', 'ok', true, OPS[3], 60 * 24 * 119], ['Paused · freeze expiry clock (14 days)', 'warn', false, OPS[2], 60 * 24 * 60],
        ['Resumed · end date moved +14 days', 'info', false, OPS[2], 60 * 24 * 46], ['Price changed for renewal (notice sent 30 days ahead)', '', false, 'system', 60 * 24 * 20], ['Internal: customer requested invoice in company name', '', true, OPS[0], 60 * 24 * 10],
      ].map((x) => ({ t: x[0] as string, tone: x[1] as string, internal: x[2] as boolean, actor: x[3] as string, at: ago(x[4] as number) })),
      overrides: [{ id: 'ovr_1', d: 'Storage', v: '+50 GB', life: 'Until end of term', why: 'Migration from legacy plan' }, { id: 'ovr_2', d: 'Seats', v: '+5', life: 'Until 2027-01-31', why: 'Onboarding period' }, { id: 'ovr_3', d: 'Storage', v: 'Cap 300 GB', life: 'Never expires', why: 'Infrastructure fairness' }],
    }),
    'subs.grant': () => ({ plans: plans.filter((x) => x.st === 'published'), target: wsLite(1) }),
    'subs.policies': () => ({ versions: PV([['v3', 'draft', 'You', 22], ['v2', 'published', OPS[3], 60 * 24 * 45, 'current'], ['v1', 'superseded', OPS[3], 60 * 24 * 300]]) }),
    'billing.overview': () => ({
      perCurrency: CUR.map((c, i) => ({ cur: c, receivables: [4820, 5302, 2024400000][i], paid30: [18240, 20064, 7660800000][i], pending: c === 'IRR' ? 6 : 3, refunds30: [120, 132, 50400000][i] })),
      credits: [['EUR', 412.5], ['USD', 88], ['IRR', 9200000]],
      approvals: { payments: 9, corrections: 1, writeoffs: 0 },
      gifts30: 38,
    }),
    'billing.invoices': () => invoices,
    'billing.invoice': (p) => {
      const v = invoices.find((x) => x.id === p.id) ?? null;
      return {
        invoice: v,
        payments: payments.filter((x) => x.inv === p.id),
        adjustments: v && v.ver > 1 ? [{ t: 'Adjustment ADJ-0091 linked to v2', amount: v.cur === 'IRR' ? -4200000 : -12, cur: v.cur }] : [],
        versions: v ? (v.ver > 1 ? [{ v: 'v2', state: 'published', actor: OPS[3], at: v.issued ?? v.created, note: 'current · ADJ-0091' }, { v: 'v1', state: 'superseded', actor: OPS[3], at: v.created, note: 'original, immutable' }] : [{ v: 'v1', state: v.status === 'draft' ? 'draft' : 'published', actor: OPS[3], at: v.created }]) : [],
      };
    },
    'billing.payments': () => payments,
    'billing.payment': (p) => ({ payment: payments.find((x) => x.id === p.id) ?? null, sub: subs[0].id, evidenceFile: 'bank-receipt.pdf · 88 KB' }),
    'billing.refunds': () => [['RFD-0041', 'pay · TRX-551202', 40, 'EUR', 'confirmed', OPS[2]], ['RFD-0040', 'pay · TRX-551177', 2400000, 'IRR', 'pending approval', null], ['RFD-0038', 'pay · TRX-540012', 13, 'USD', 'rejected', OPS[3]]].map((x) => ({ id: x[0] as string, o: x[1] as string, a: x[2] as number, cur: x[3] as string, s: x[4] as string, ap: x[5] as string | null })),
    'billing.credits': () => ({
      balances: Array.from({ length: 6 }, (_, i) => ({ ...wsLite(i), id: wsLite(i).id, c: CUR[i % 3], b: [4.2, 13, 1800000, 0, 22.5, 6][i] })),
      movements: [['ADJ-0091', 'Proration (plan change)', 7.2, 'EUR', 'INV-2026-01182'], ['ADJ-0090', 'Overpayment', 13, 'USD', 'pay · TRX-540019'], ['ADJ-0088', 'Applied to invoice', -6, 'EUR', 'INV-2026-01190'], ['ADJ-0085', 'Write-off (bounded)', -1800000, 'IRR', 'INV-2026-01177']].map((x) => ({ id: x[0] as string, s: x[1] as string, a: x[2] as number, c: x[3] as string, ref: x[4] as string })),
    }),
    'billing.promotions': () => [['NOWRUZ1406', 'Public', 'pct', 20, null, 'Team Pro · yearly', 412, 1000, 'scheduled'], ['EDU-PARTNER', 'Private', 'pct', 50, null, 'Education', 38, null, 'active'], ['WELCOME10', 'Public', 'fix', 10, 'EUR', 'Any paid plan · first invoice', 1204, null, 'active'], ['BF2025', 'Public', 'pct', 30, null, 'All', 2210, 3000, 'expired']].map((x, i) => ({
      id: String(i), c: x[0] as string, v: x[1] as string, kind: x[2] as string, val: x[3] as number, cur: x[4] as string | null, el: x[5] as string, u: x[6] as number, max: x[7] as number | null, s: x[8] as string,
    })),
    'billing.prices': () => ({
      history: [['Team Pro · monthly', 'EUR', 10, 12, ago(60 * 24 * 60)], ['Team Pro · monthly', 'IRR', 3900000, 4900000, ago(60 * 24 * 30)], ['Company Plus · monthly', 'EUR', 39, 39, ago(60 * 24 * 200)]].map((x, i) => ({ id: String(i), p: x[0] as string, c: x[1] as string, o: x[2] as number, nw: x[3] as number, at: x[4] as string })),
      negotiated: [{ ...wsLite(0), id: 'n1', ws: wsLite(0), a: 900, c: 'EUR', term: '18 months' }, { ...wsLite(4), id: 'n2', ws: wsLite(4), a: 30, c: 'EUR', term: 'Monthly' }],
      notices: [{ t: 'Team Pro EUR monthly renewals 10.00 → 12.00', notified: ago(60 * 24 * 10), effective: ahead(60 * 24 * 20), subs: 1840 }],
    }),
    'billing.reports': (p) => {
      const c = String(p.cur ?? 'EUR');
      const f = c === 'IRR' ? 44500 : c === 'USD' ? 1.1 : 1;
      return {
        cur: c, mrr: Math.round(18240 * f), arr: Math.round(218880 * f), conversion: 3.1, churn: 1.8, gifts: 38,
        months: months(12), mrrSeries: r.series(12, 9000, 800, 600).map((v) => Math.round(v * f)),
        byPlan: [['Team Pro', 9800], ['Company Plus', 6200], ['Storage +100 GB', 1400], ['Seats +10', 840]],
        payments: r.series(12, 14000, 600, 3000).map((v) => Math.round(v * f)), refunds: r.series(12, 200, 0, 200).map((v) => Math.round(v * f)),
      };
    },
    'billing.settings': () => ({ categories: [['Bank transfer (manual)', true], ['Cash (manual)', true], ['Crypto (manual record)', false], ['Online card provider', null]] }),
  },
  {
    'plans.publish': 'pending_approval', 'subs.grant': 'pending_approval', 'subs.change': 'confirmed', 'billing.invoice.correct': 'pending_approval', 'billing.writeoff': 'pending_approval',
    'billing.renewalPrice': 'pending_approval', 'billing.refund.record': 'pending_approval', 'billing.export': 'queued', 'subs.policy.publish': 'confirmed',
  },
  {
    'plans.archive': (id) => {
      const x = plans.find((y) => y.id === id);
      if (x) x.st = 'archived';
    },
    'subs.pause': (id) => {
      const x = subs.find((y) => y.id === id);
      if (x) x.st = 'paused';
    },
    'subs.resume': (id) => {
      const x = subs.find((y) => y.id === id);
      if (x) x.st = 'active';
    },
    'billing.payment.confirm': (id) => {
      const x = payments.find((y) => y.id === id);
      if (x) Object.assign(x, { status: 'confirmed', by: OPS[5] });
    },
    'billing.payment.deny': (id) => {
      const x = payments.find((y) => y.id === id);
      if (x) Object.assign(x, { status: 'rejected', by: OPS[5] });
    },
  },
);
