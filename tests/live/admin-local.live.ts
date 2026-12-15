/**
 * Opt-in local live runner (never part of `npm test` or `npm run quality`).
 * Drives the actual frontend adapters (liveTransport, requestJson) against an isolated LOCAL backend backed by a
 * disposable database, using synthetic local admins only. The config refuses any non-loopback API origin.
 *
 * Credentials never live in Git: ADMIN_LIVE_ACCOUNTS points to a JSON file outside the repository
 * ([{ role, email, password }]); ADMIN_LIVE_TOTP_SECRETS points to a writable file outside the repository
 * that keeps enrolment secrets. Output is sanitized evidence only (no cookies, passwords, secrets or tokens).
 *
 *   ADMIN_LIVE_API_ORIGIN=http://127.0.0.1:3010 ADMIN_LIVE_ACCOUNTS=... ADMIN_LIVE_TOTP_SECRETS=... npm run test:live:local
 */
import { createHmac, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { liveTransport } from '@/api/live';
import { requestJson, readMaintenance } from '@/api/request';
import { ApiFailure } from '@/api/errors';
import { initialValues, patchBody } from '@/views/engagement-catalogs';
import type { ModerationReason, SupportCategory } from '@/api/types';

const ACCOUNTS = process.env.ADMIN_LIVE_ACCOUNTS!;
const SECRETS = process.env.ADMIN_LIVE_TOTP_SECRETS!;
const ORIGIN = process.env.ADMIN_LIVE_BROWSER_ORIGIN ?? 'http://127.0.0.1:3011';
const EVIDENCE = process.env.ADMIN_LIVE_EVIDENCE ?? '.verification/admin-local-live-evidence.json';
if (!ACCOUNTS || !SECRETS) throw new Error('ADMIN_LIVE_ACCOUNTS and ADMIN_LIVE_TOTP_SECRETS must point to files outside the repository.');
type Role = 'SUPER_ADMIN' | 'SUPPORT' | 'SECURITY_REVIEWER' | 'BILLING_MANAGER';
const accounts: Array<{ role: Role; email: string; password: string }> = JSON.parse(readFileSync(ACCOUNTS, 'utf8'));
const secrets: Record<string, string> = (() => {
  try {
    return JSON.parse(readFileSync(SECRETS, 'utf8'));
  } catch {
    return {};
  }
})();

/* ---- memory-only cookie jar per role; browser-like Origin ---- */
const jars = new Map<Role, Map<string, string>>();
let active: Role = 'SUPER_ADMIN';
const realFetch = globalThis.fetch;
globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const req = new Request(input, init);
  const headers = new Headers(req.headers);
  headers.set('Origin', ORIGIN);
  const jar = jars.get(active) ?? new Map();
  jars.set(active, jar);
  if (jar.size) headers.set('Cookie', [...jar].map(([k, v]) => `${k}=${v}`).join('; '));
  const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await req.text();
  const res = await realFetch(req.url, { method: req.method, headers, body, redirect: 'manual', signal: req.signal });
  for (const c of res.headers.getSetCookie()) {
    const [pair] = c.split(';');
    const i = pair.indexOf('=');
    const k = pair.slice(0, i).trim();
    const v = pair.slice(i + 1);
    if (!v || /max-age=0|expires=thu, 01 jan 1970/i.test(c)) jar.delete(k);
    else jar.set(k, v);
  }
  return res;
};

/* ---- RFC 6238 TOTP (SHA-1, 6 digits, 30 s) ---- */
function base32(s: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const ch of s.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(ch).toString(2).padStart(5, '0');
  return Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
}
function totp(secret: string, offset = 0): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + offset));
  const h = createHmac('sha1', base32(secret)).update(counter).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ---- evidence ---- */
const evidence: Array<Record<string, unknown>> = [];
async function step<T>(role: Role, operation: string, expect: string, run: () => Promise<T>, describeOk?: (v: T) => Record<string, unknown>) {
  active = role;
  await sleep(600); // pace well under 2 requests/second
  try {
    const v = await run();
    evidence.push({ role, operation, expected: expect, outcome: 'OK', ...(describeOk ? describeOk(v) : {}) });
    return v;
  } catch (e) {
    const f = e instanceof ApiFailure ? e : null;
    evidence.push({ role, operation, expected: expect, outcome: f ? `${f.status ?? ''} ${f.kind}${f.code ? ` ${f.code}` : ''}`.trim() : String(e).slice(0, 160) });
    throw e;
  }
}
async function expectFailure(role: Role, operation: string, kind: ApiFailure['kind'], run: () => Promise<unknown>, code?: string) {
  let failure: ApiFailure | null = null;
  await step(role, operation, `${kind}${code ? ` ${code}` : ''}`, run).catch((e) => {
    failure = e as ApiFailure;
  });
  expect(failure, operation).toBeInstanceOf(ApiFailure);
  expect(failure!.kind, operation).toBe(kind);
  if (code) expect(failure!.code, operation).toBe(code);
}

const lastStep = new Map<string, number>();
/** Honors Retry-After on provider throttling; never bypasses it. */
async function honoring<T>(fn: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      if (!(e instanceof ApiFailure) || e.kind !== 'rate_limited' || attempt >= 4) throw e;
      evidence.push({ role: active, operation: 'auth throttled', expected: 'honor Retry-After', outcome: `429 retryAfter=${e.retryAfter ?? 30}s` });
      await sleep(((e.retryAfter ?? 30) + 1) * 1000);
    }
  }
}
async function signIn(role: Role): Promise<void> {
  const a = accounts.find((x) => x.role === role)!;
  active = role;
  jars.set(role, new Map());
  const r = await honoring(() => liveTransport.auth.signIn(a.email, a.password));
  if (!secrets[a.email]) {
    const enrolment = await liveTransport.auth.enableTwoFactor(a.password);
    secrets[a.email] = new URL(enrolment.totpURI).searchParams.get('secret')!;
    writeFileSync(SECRETS, JSON.stringify(secrets));
    lastStep.set(a.email, Math.floor(Date.now() / 30000));
    await liveTransport.auth.verifyTotp(totp(secrets[a.email]));
    evidence.push({ role, operation: 'auth.signIn+enableTwoFactor+verifyTotp', expected: 'enrolled', outcome: 'OK', twoFactorRedirect: r.twoFactorRedirect });
    // Enrollment requires a new sign-in.
    await liveTransport.auth.signOut().catch(() => undefined);
    jars.set(role, new Map());
    return signIn(role);
  } else {
    expect(r.twoFactorRedirect).toBe(true);
    // Never replay a code inside the same 30 s step.
    while (Math.floor(Date.now() / 30000) === lastStep.get(a.email)) await sleep(1000);
    lastStep.set(a.email, Math.floor(Date.now() / 30000));
    await honoring(() => liveTransport.auth.verifyTotp(totp(secrets[a.email])));
    evidence.push({ role, operation: 'auth.signIn+verifyTotp', expected: 'full session', outcome: 'OK' });
  }
  const s = await liveTransport.auth.session();
  expect(s.role).toBe(role);
}

const reason = '[SYNC] Local synthetic catalog verification';
const tag = randomUUID().slice(0, 8);
const state: { queueId?: string; category?: SupportCategory; reason?: ModerationReason } = {};

afterAll(() => {
  writeFileSync(EVIDENCE, `${JSON.stringify({ backend: process.env.NEXT_PUBLIC_ADMIN_API_ORIGIN, runAt: new Date().toISOString(), steps: evidence }, null, 1)}\n`);
});

describe('local live: Admin', () => {
  it('SUPER_ADMIN: retention catalog (Personal read-only, Team/Company unchanged) and P4 gate observation', async () => {
    await signIn('SUPER_ADMIN');
    await step('SUPER_ADMIN', 'platformAdminManagement_get_users (P1 control read)', 'allowed', () => requestJson('platformAdminManagement_get_users', { query: { limit: 1 } }), (v) => ({ items: v.items.length }));
    // G-1: the Personal policy is readable through Admin and contains only fixed policy metadata.
    const personal = await step('SUPER_ADMIN', 'platformAdminManagement_get_workspaces_retention_policies (context=PERSONAL)', 'Personal policy', () => liveTransport.workspaces.retentionPolicies('PERSONAL'), (v) => ({
      items: v.items.length,
      personal: v.items.filter((x) => 'accountDeletionGraceDays' in x).map((x) => ({ graceDays: (x as { accountDeletionGraceDays: number }).accountDeletionGraceDays, backupMaxDays: (x as { backupExpiryMaximumDays: number }).backupExpiryMaximumDays })),
    }));
    expect(personal.items).toHaveLength(1);
    expect(personal.items[0]).toMatchObject({ applicableContexts: ['PERSONAL'], accountDeletionGraceDays: 7, backupExpiryMaximumDays: 30 });
    // Team/Company may be gated by the Shared kernel locally; a successful read must never include the Personal policy.
    for (const context of ['TEAM', 'COMPANY'] as const) {
      const r = await step('SUPER_ADMIN', `workspaces.retentionPolicies(${context}) adapter`, 'no Personal variant', () => liveTransport.workspaces.retentionPolicies(context), (v) => ({ items: v.items.length, personalLeaked: v.items.some((x) => (x.applicableContexts as string[]).includes('PERSONAL')) })).catch(() => null);
      if (r) expect(r.items.some((x) => (x.applicableContexts as string[]).includes('PERSONAL'))).toBe(false);
    }
    // Observation only: in this isolated environment the P4 engagement controller is gated before permission checks.
    await step('SUPER_ADMIN', 'platformAdminP4_get_support_categories (gate observation)', 'observe', () => liveTransport.catalogs.supportCategories({ limit: 1 })).catch(() => undefined);
  });

  it('G-1 boundary: roles without admin.workspaces.create cannot read the Personal policy', async () => {
    for (const role of ['SUPPORT', 'SECURITY_REVIEWER', 'BILLING_MANAGER'] as const) {
      await signIn(role);
      await expectFailure(role, 'platformAdminManagement_get_workspaces_retention_policies (context=PERSONAL)', 'forbidden', () => liveTransport.workspaces.retentionPolicies('PERSONAL'));
    }
  });

  it('public maintenance status parses through the shared reader', async () => {
    const m = await readMaintenance();
    evidence.push({ role: 'ANONYMOUS', operation: 'GET /api/v1/platform/maintenance', expected: 'available', outcome: 'OK', available: m.available });
    expect(m.available).toBe(true);
  });

  it('SUPER_ADMIN: support categories create/list/edit/stale/archive/restore/duplicate/validation/pagination', async () => {
    await signIn('SUPER_ADMIN');
    await step('SUPER_ADMIN', 'platformAdminManagement_get_users (diagnostic P1 read)', 'allowed', () => requestJson('platformAdminManagement_get_users', { query: { limit: 1 } }), (v) => ({ items: v.items.length })).catch(() => undefined);
    await step('SUPER_ADMIN', 'platformAdminP4_get_support_notices (diagnostic P4 read)', 'allowed', () => requestJson('platformAdminP4_get_support_notices', { query: { limit: 1 } } as never), () => ({})).catch(() => undefined);
    const queues = await step('SUPER_ADMIN', 'platformAdminP4_get_support_queues', 'list', () => liveTransport.catalogs.supportQueues(), (v) => ({ queues: v.items.length }));
    state.queueId = queues.items[0]?.id;
    expect(state.queueId).toBeTruthy();
    const key = `sync.c04.${tag}`;
    const created = await step('SUPER_ADMIN', 'platformAdminP4_post_support_categories', 'create', () =>
      liveTransport.catalogs.createSupportCategory(
        { key, queueId: state.queueId!, name: '[SYNC] Category', description: null, translations: [{ locale: 'fa', name: '[SYNC] دسته', description: null }], enabled: true, position: 900, reason },
        { idempotencyKey: randomUUID() },
      ), (v) => ({ revision: v.revision, archivedAt: v.archivedAt, translations: v.translations.length }));
    expect(created.key).toBe(key);
    expect(created.archivedAt).toBeNull();
    const list = await step('SUPER_ADMIN', 'platformAdminP4_get_support_categories', 'contains created', () => liveTransport.catalogs.supportCategories({ limit: 100, queueId: state.queueId }), (v) => ({ items: v.items.length }));
    expect(list.items.some((x) => x.id === created.id)).toBe(true);

    const edited = await step('SUPER_ADMIN', 'platformAdminP4_patch_support_categories__id', 'full-state edit', () =>
      liveTransport.catalogs.updateSupportCategory(
        created.id,
        patchBody('support', { ...initialValues(created), name: '[SYNC] Category edited', enabled: 'false' }, created, reason) as never,
        { idempotencyKey: randomUUID() },
      ), (v) => ({ revision: v.revision, enabled: v.enabled, translationsKept: v.translations.length }));
    expect(edited.revision).toBe(created.revision + 1);
    expect(edited.enabled).toBe(false);
    expect(edited.translations).toEqual(created.translations);

    await expectFailure('SUPER_ADMIN', 'platformAdminP4_patch_support_categories__id (stale revision)', 'conflict', () =>
      liveTransport.catalogs.updateSupportCategory(created.id, patchBody('support', initialValues(created), created, reason) as never, { idempotencyKey: randomUUID() }));

    const archived = await step('SUPER_ADMIN', 'platformAdminP4_patch_support_categories__id (archive)', 'archivedAt set', () =>
      liveTransport.catalogs.updateSupportCategory(edited.id, patchBody('support', initialValues(edited), edited, reason, true) as never, { idempotencyKey: randomUUID() }), (v) => ({ archived: v.archivedAt !== null }));
    expect(archived.archivedAt).not.toBeNull();
    const restored = await step('SUPER_ADMIN', 'platformAdminP4_patch_support_categories__id (restore)', 'archivedAt cleared', () =>
      liveTransport.catalogs.updateSupportCategory(archived.id, patchBody('support', initialValues(archived), archived, reason, false) as never, { idempotencyKey: randomUUID() }), (v) => ({ archived: v.archivedAt !== null }));
    expect(restored.archivedAt).toBeNull();
    state.category = restored;

    await expectFailure('SUPER_ADMIN', 'platformAdminP4_post_support_categories (duplicate key)', 'conflict', () =>
      liveTransport.catalogs.createSupportCategory({ key, queueId: state.queueId!, name: 'dup', description: null, translations: [], enabled: true, position: 0, reason }, { idempotencyKey: randomUUID() }));
    await expectFailure('SUPER_ADMIN', 'platformAdminP4_post_support_categories (invalid key, server-side)', 'validation', () =>
      liveTransport.catalogs.createSupportCategory({ key: 'Bad Key', queueId: state.queueId!, name: 'x', description: null, translations: [], enabled: true, position: 0, reason }, { idempotencyKey: randomUUID() }));

    const first = await step('SUPER_ADMIN', 'platformAdminP4_get_support_categories (limit 1)', 'cursor', () => liveTransport.catalogs.supportCategories({ limit: 1 }), (v) => ({ items: v.items.length, hasNext: v.nextCursor !== null }));
    if (first.nextCursor) {
      const second = await step('SUPER_ADMIN', 'platformAdminP4_get_support_categories (after cursor)', 'next page', () => liveTransport.catalogs.supportCategories({ limit: 1, after: first.nextCursor! }), (v) => ({ items: v.items.length }));
      expect(second.items[0]?.id).not.toBe(first.items[0].id);
    }
  });

  it('SUPER_ADMIN: moderation reasons create/filter/narrow targets; changed ticket/case/retention reads validate', async () => {
    active = 'SUPER_ADMIN';
    const created = await step('SUPER_ADMIN', 'platformAdminP4_post_moderation_reasons', 'create', () =>
      liveTransport.catalogs.createModerationReason(
        { key: `sync.c05.${tag}`, name: '[SYNC] Reason', description: null, translations: [{ locale: 'en', name: '[SYNC] Reason', description: null }], enabled: true, position: 900, targetKinds: ['ACCOUNT', 'MESSAGE'], reason },
        { idempotencyKey: randomUUID() },
      ), (v) => ({ targetKinds: v.targetKinds }));
    const byMessage = await step('SUPER_ADMIN', 'platformAdminP4_get_moderation_reasons (kind=MESSAGE)', 'includes', () => liveTransport.catalogs.moderationReasons({ limit: 100, kind: 'MESSAGE' }));
    expect(byMessage.items.some((x) => x.id === created.id)).toBe(true);
    const byTask = await step('SUPER_ADMIN', 'platformAdminP4_get_moderation_reasons (kind=TASK)', 'excludes', () => liveTransport.catalogs.moderationReasons({ limit: 100, kind: 'TASK' }));
    expect(byTask.items.some((x) => x.id === created.id)).toBe(false);
    const narrowed = await step('SUPER_ADMIN', 'platformAdminP4_patch_moderation_reasons__id', 'narrow unused target', () =>
      liveTransport.catalogs.updateModerationReason(created.id, patchBody('moderation', { ...initialValues(created), targetKinds: 'ACCOUNT' }, created, reason) as never, { idempotencyKey: randomUUID() }), (v) => ({ targetKinds: v.targetKinds, revision: v.revision }));
    expect(narrowed.targetKinds).toEqual(['ACCOUNT']);
    state.reason = narrowed;

    const tickets = await step('SUPER_ADMIN', 'platformAdminP4_get_support_tickets', 'schema incl. categoryId', () => requestJson('platformAdminP4_get_support_tickets', { query: { limit: 25 } }), (v) => ({ items: v.items.length, legacy: v.items.filter((x) => x.categoryId === null).length }));
    if (tickets.items[0])
      await step('SUPER_ADMIN', 'platformAdminP4_get_support_tickets__id', 'schema incl. evidence status', () => requestJson('platformAdminP4_get_support_tickets__id', { path: { id: tickets.items[0].id } }), (v) => ({ evidence: v.evidence.map((x) => `${x.status}/${x.downloadEligible}`) }));
    const report = await step('SUPER_ADMIN', 'platformAdminP4_post_moderation_reports', 'legacy category, reasonId null', () =>
      requestJson('platformAdminP4_post_moderation_reports', { body: { category: '[SYNC] legacy text', description: '[SYNC] Synthetic local report with no real violation.', reason } }, { idempotencyKey: randomUUID() }), (v) => ({ reasonId: v.reasonId, category: v.category }));
    expect(report.reasonId).toBeNull();
    const detail = await step('SUPER_ADMIN', 'platformAdminP4_get_moderation_cases__id', 'reasonId null, evidence []', () => requestJson('platformAdminP4_get_moderation_cases__id', { path: { id: report.id } }), (v) => ({ reasonId: v.reasonId, evidence: v.evidence.length }));
    expect(detail.reasonId).toBeNull();
    await step('SUPER_ADMIN', 'platformAdminP4_get_moderation_cases', 'schema incl. reasonId', () => requestJson('platformAdminP4_get_moderation_cases', { query: { limit: 25 } }), (v) => ({ items: v.items.length }));
  });

  it('SUPPORT: reads categories, cannot configure them, cannot read moderation reasons', async () => {
    await signIn('SUPPORT');
    await step('SUPPORT', 'platformAdminP4_get_support_categories', 'allowed', () => liveTransport.catalogs.supportCategories({ limit: 5 }), (v) => ({ items: v.items.length }));
    await expectFailure('SUPPORT', 'platformAdminP4_post_support_categories', 'forbidden', () =>
      liveTransport.catalogs.createSupportCategory({ key: `sync.denied.${tag}`, queueId: state.queueId!, name: 'x', description: null, translations: [], enabled: true, position: 0, reason }, { idempotencyKey: randomUUID() }));
    await expectFailure('SUPPORT', 'platformAdminP4_patch_support_categories__id', 'forbidden', () =>
      liveTransport.catalogs.updateSupportCategory(state.category!.id, patchBody('support', initialValues(state.category!), state.category!, reason) as never, { idempotencyKey: randomUUID() }));
    await expectFailure('SUPPORT', 'platformAdminP4_get_moderation_reasons', 'forbidden', () => liveTransport.catalogs.moderationReasons({ limit: 5 }));
  });

  it('SECURITY_REVIEWER: manages moderation reasons, has no support catalog access', async () => {
    await signIn('SECURITY_REVIEWER');
    const list = await step('SECURITY_REVIEWER', 'platformAdminP4_get_moderation_reasons', 'allowed', () => liveTransport.catalogs.moderationReasons({ limit: 100 }));
    const current = list.items.find((x) => x.id === state.reason!.id)!;
    await step('SECURITY_REVIEWER', 'platformAdminP4_patch_moderation_reasons__id (archive)', 'allowed', () =>
      liveTransport.catalogs.updateModerationReason(current.id, patchBody('moderation', initialValues(current), current, reason, true) as never, { idempotencyKey: randomUUID() }), (v) => ({ archived: v.archivedAt !== null }));
    await step('SECURITY_REVIEWER', 'platformAdminP4_post_moderation_reasons', 'allowed', () =>
      liveTransport.catalogs.createModerationReason({ key: `sync.c05.sr.${tag}`, name: '[SYNC] Reviewer reason', description: null, translations: [], enabled: false, position: 901, targetKinds: ['BEHAVIOR'], reason }, { idempotencyKey: randomUUID() }));
    await expectFailure('SECURITY_REVIEWER', 'platformAdminP4_get_support_categories', 'forbidden', () => liveTransport.catalogs.supportCategories({ limit: 5 }));
  });

  it('BILLING_MANAGER: denied both catalogs', async () => {
    await signIn('BILLING_MANAGER');
    await expectFailure('BILLING_MANAGER', 'platformAdminP4_get_support_categories', 'forbidden', () => liveTransport.catalogs.supportCategories({ limit: 5 }));
    await expectFailure('BILLING_MANAGER', 'platformAdminP4_get_moderation_reasons', 'forbidden', () => liveTransport.catalogs.moderationReasons({ limit: 5 }));
  });
});
