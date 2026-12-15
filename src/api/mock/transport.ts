/**
 * MOCK MODE ONLY — never bundled into production builds (see api/index.ts).
 * Implements the same AdminTransport contract with in-memory synthetic data,
 * real state transitions, server-like permission checks (mirroring the backend
 * role policy), revision conflicts and the 5-minute recent-MFA rule.
 */
import { can, type AdminRole } from '@/lib/permissions';
import { ApiFailure } from '../errors';
import type { AdminTransport, ProvisionalOutcome } from '../transport';
import type * as T from '../types';
import { consumeForcedOutcome, mockRequestId } from './control';
import { mockDb } from './db';
import { FIXTURES, HANDLERS, OUTCOMES } from './fixtures';
import { MOCK_NOW, Rng, ahead } from './rng';

export const MOCK_ACCOUNTS: Array<{ email: string; role: AdminRole; enrolled: boolean; label: string }> = [
  { email: 'super@mock.example', role: 'SUPER_ADMIN', enrolled: true, label: 'SUPER_ADMIN' },
  { email: 'support@mock.example', role: 'SUPPORT', enrolled: true, label: 'SUPPORT' },
  { email: 'security@mock.example', role: 'SECURITY_REVIEWER', enrolled: true, label: 'SECURITY_REVIEWER' },
  { email: 'billing@mock.example', role: 'BILLING_MANAGER', enrolled: true, label: 'BILLING_MANAGER' },
  { email: 'new@mock.example', role: 'SUPER_ADMIN', enrolled: false, label: 'SUPER_ADMIN · MFA not enrolled' },
];
export const MOCK_PASSWORD_HINT = 'any password except "wrong"';

interface MockAuth {
  email: string;
  role: AdminRole;
  stage: 'password' | 'challenge' | 'full';
  mfaAt: number;
  expiresAt: string;
  adminId: string;
}

const STORE_KEY = 'planner-admin.mock-auth';
let auth: MockAuth | null = null;
const enrolled = new Set(MOCK_ACCOUNTS.filter((a) => a.enrolled).map((a) => a.email));
const backup = new Map<string, Set<string>>();

/** Tests: forget the in-memory mock session. */
export function resetMockAuth(): void {
  auth = null;
  revokedTokens.clear();
}

function loadAuth(): MockAuth | null {
  if (auth) return auth;
  try {
    const s = window.sessionStorage.getItem(STORE_KEY);
    auth = s ? (JSON.parse(s) as MockAuth) : null;
  } catch {
    auth = null;
  }
  return auth;
}
function saveAuth(a: MockAuth | null) {
  auth = a;
  try {
    if (a) window.sessionStorage.setItem(STORE_KEY, JSON.stringify(a));
    else window.sessionStorage.removeItem(STORE_KEY);
  } catch {
    /* tab-only */
  }
}

let latency = 280;
/** Tests set this to 0. */
export function setMockLatency(ms: number): void {
  latency = ms;
}
const wait = (ms = latency) => new Promise((r) => setTimeout(r, Math.min(ms, latency)));
const fail = (status: number, kind: ApiFailure['kind'], code: string, message = code) =>
  new ApiFailure({ kind, status, code, message, requestId: mockRequestId() });

/**
 * Simulated latency, then the forced "Next mock response" (if any). A read
 * aborted meanwhile (e.g. React StrictMode's dev double-mount) rejects like
 * fetch would and does not consume the forced outcome meant for the real request.
 */
async function step(forcible = true, signal?: AbortSignal): Promise<void> {
  await wait();
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  if (forcible) consumeForcedOutcome();
}

function requireFull(permission?: string, mutation = false): MockAuth {
  const a = loadAuth();
  if (!a) throw fail(401, 'unauthorized', 'UNAUTHORIZED');
  if (a.stage !== 'full') throw fail(403, 'forbidden', 'FORBIDDEN', 'MFA required');
  if (permission && !can(a.role, permission)) throw fail(403, 'forbidden', 'FORBIDDEN');
  if (mutation && Date.now() - a.mfaAt > 5 * 60 * 1000) throw fail(403, 'forbidden', 'FORBIDDEN', 'Recent MFA required');
  return a;
}

function page<X>(items: X[], q: { limit?: number; cursor?: string }) {
  const limit = Math.min(Math.max(q.limit ?? 25, 1), 100);
  const start = q.cursor ? Number(q.cursor) || 0 : 0;
  const slice = items.slice(start, start + limit);
  return { items: slice, nextCursor: start + limit < items.length ? String(start + limit) : null };
}

function inRange(iso: string, from?: string, until?: string) {
  return (!from || iso >= from) && (!until || iso < until);
}
function sortBy<X extends { createdAt: string }>(items: X[], sort?: string) {
  return [...items].sort((a, b) => (sort === 'createdAt' ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt)));
}
function checkRevision(current: number, sent: number) {
  if (current !== sent) throw fail(409, 'conflict', 'CONFLICT', 'Revision conflict');
}
function requireReason(b: { reason?: string }) {
  if (!b.reason || !b.reason.trim()) {
    throw new ApiFailure({ kind: 'validation', status: 400, code: 'VALIDATION_ERROR', message: 'Validation failed', requestId: mockRequestId(), details: [{ path: 'reason', code: 'too_small' }] });
  }
}

const db = () => mockDb();
const findUser = (id: string) => {
  const u = db().users.find((x) => x.id === id);
  if (!u) throw fail(404, 'not_found', 'NOT_FOUND');
  return u;
};
const findWs = (id: string) => {
  const w = db().workspaces.find((x) => x.id === id);
  if (!w) throw fail(404, 'not_found', 'NOT_FOUND');
  return w;
};
const touch = <X extends { revision: number; updatedAt?: string }>(x: X) => {
  x.revision++;
  if ('updatedAt' in x) x.updatedAt = new Date().toISOString();
  return x;
};
const scopeResult = (id: string, state: string, revision: number, extra: Partial<T.ScopeMutationResult> = {}): T.ScopeMutationResult => ({
  id,
  state,
  revision,
  ...extra,
});

let bulkPreviews = new Map<string, { b: T.BulkPreviewBody; targets: T.BulkPreview['targets']; expiresAt: string }>();
const rng = new Rng(99);

const rawTransport: AdminTransport = {
  mode: 'mock',

  auth: {
    async signIn(email, password) {
      await step();
      const acct = MOCK_ACCOUNTS.find((a) => a.email === email.trim().toLowerCase());
      if (!acct || password === 'wrong' || !password) throw fail(401, 'unauthorized', 'UNAUTHORIZED', 'Invalid credentials');
      const isEnrolled = enrolled.has(acct.email);
      saveAuth({
        email: acct.email,
        role: acct.role,
        stage: isEnrolled ? 'challenge' : 'password',
        mfaAt: 0,
        expiresAt: ahead(8 * 60),
        adminId: `00000000-0000-4000-a000-${String(MOCK_ACCOUNTS.indexOf(acct) + 1).padStart(12, '0')}`,
      });
      return { twoFactorRedirect: isEnrolled };
    },
    async signOut() {
      await wait(120);
      saveAuth(null);
    },
    async session() {
      // Forced outcomes target page requests, not the background session check.
      await wait(150);
      const a = loadAuth();
      if (!a || a.stage === 'challenge') throw fail(401, 'unauthorized', 'UNAUTHORIZED');
      if (a.stage === 'password') throw fail(403, 'forbidden', 'FORBIDDEN', 'MFA required');
      return { id: a.adminId, role: a.role, expiresAt: a.expiresAt };
    },
    async enableTwoFactor(password) {
      await step();
      const a = loadAuth();
      if (!a || a.stage !== 'password') throw fail(401, 'unauthorized', 'UNAUTHORIZED');
      if (!password || password === 'wrong') throw fail(401, 'unauthorized', 'UNAUTHORIZED', 'Invalid password');
      const codes = Array.from({ length: 10 }, () => `${rng.hid('', 4).slice(1).toUpperCase()}-${rng.hid('', 4).slice(1).toUpperCase()}`);
      backup.set(a.email, new Set(codes));
      return { totpURI: `otpauth://totp/Mehran%20Planner%20Admin:${encodeURIComponent(a.email)}?secret=MOCKMOCKMOCKMOCK&issuer=Mehran%20Planner%20Admin`, backupCodes: codes };
    },
    async verifyTotp(code) {
      await step();
      const a = loadAuth();
      if (!a) throw fail(401, 'unauthorized', 'UNAUTHORIZED');
      if (!/^\d{6}$/.test(code) || code === '000000') throw fail(401, 'unauthorized', 'UNAUTHORIZED', 'Invalid code');
      if (a.stage === 'password') {
        // Enrollment confirmation revokes all sessions: sign in again.
        enrolled.add(a.email);
        saveAuth(null);
        return;
      }
      saveAuth({ ...a, stage: 'full', mfaAt: Date.now() });
    },
    async verifyBackupCode(code) {
      await step();
      const a = loadAuth();
      if (!a || a.stage !== 'challenge') throw fail(401, 'unauthorized', 'UNAUTHORIZED');
      const set = backup.get(a.email);
      const c = code.trim().toUpperCase();
      if (!set || !set.has(c)) throw fail(401, 'unauthorized', 'UNAUTHORIZED', 'Invalid or used backup code');
      set.delete(c);
      saveAuth({ ...a, stage: 'full', mfaAt: Date.now() });
    },
    async listSessions() {
      await step();
      const a = requireFull('admin.session.read');
      return [
        { token: 'mock-token-current', id: 'ses_cur9Kq', createdAt: new Date(a.mfaAt || Date.now()).toISOString(), expiresAt: a.expiresAt, ipAddress: '185.12.xx.xx', userAgent: 'Chrome 131 · Windows 11' },
        { token: 'mock-token-2', id: 'ses_7Hd2p', createdAt: new Date(MOCK_NOW.getTime() - 26 * 3600e3).toISOString(), expiresAt: ahead(9 * 60), ipAddress: '91.98.xx.xx', userAgent: 'Firefox 132 · Ubuntu' },
      ].filter((s) => !revokedTokens.has(s.token));
    },
    async revokeSession(token) {
      await step();
      requireFull('admin.session.revoke');
      revokedTokens.add(token);
      if (token === 'mock-token-current') saveAuth(null);
    },
    async revokeSessions() {
      await step();
      requireFull('admin.session.revoke');
      saveAuth(null);
    },
    async revokeOtherSessions() {
      await step();
      requireFull('admin.session.revoke');
      revokedTokens.add('mock-token-2');
    },
  },

  dashboard: {
    async get(q, r) {
      await step(true, r?.signal);
      requireFull('admin.dashboard.read');
      const d = db();
      const days = q.range === 'today' ? 1 : q.range === '7d' ? 7 : q.range === '90d' ? 90 : 30;
      const until = new Date();
      const from = new Date(until.getTime() - days * 86400e3);
      const day = (i: number) => new Date(from.getTime() + i * 86400e3).toISOString().slice(0, 10);
      const count = (s: string) => d.users.filter((u) => u.status === s).length * 2675;
      return {
        range: { from: from.toISOString(), until: until.toISOString(), timezone: 'UTC', boundaries: '[from,until)' },
        users: {
          total: d.users.length * 2675,
          active: count('ACTIVE'),
          inactive: count('INACTIVE'),
          suspended: count('SUSPENDED'),
          registrations: d.registrations.slice(-days).map((c, i) => ({ day: day(i), count: c })),
        },
        workspaces: {
          personal: 121044,
          team: 10911,
          company: 731,
          growth: d.growth.slice(-days).map((c, i) => ({ day: day(i), count: c })),
          activeMemberships: 214880,
          invitations: [
            { state: 'PENDING', _count: 3412 },
            { state: 'EXPIRED', _count: 288 },
            { state: 'ACCEPTED', _count: 15530 },
          ],
        },
        securityWarnings: { available: true, deniedAdminRequests: 41 },
        operationalWarnings: { available: true, failedAdministrativeDeliveries: 3 },
        usage: { available: false, reason: 'Usage ledger not connected' },
      };
    },
    async exportCsv() {
      await step();
      requireFull('admin.dashboard.export');
      return 'day,registrations\r\n';
    },
  },

  users: {
    async list(q, r) {
      await step(true, r?.signal);
      requireFull('admin.users.read');
      let items = db().users.filter((u) => (!q.status || u.status === q.status) && inRange(u.createdAt, q.from, q.until));
      if (q.verificationStatus) items = items.filter((u) => u.registration.verificationStatus === q.verificationStatus);
      if (q.loginStatus) items = items.filter((u) => u.registration.loginStatus === q.loginStatus);
      if (q.loginHistory) items = items.filter((u) => u.registration.loginHistory === q.loginHistory);
      if (q.search) {
        const s = q.search.toLowerCase();
        items = items.filter((u) => u.name.toLowerCase().includes(s) || u.email.toLowerCase().includes(s) || u.id === q.search);
      }
      return page(sortBy(items, q.sort), q);
    },
    async get(id, r) {
      await step(true, r?.signal);
      requireFull('admin.users.read');
      return findUser(id);
    },
    async update(id, b) {
      await step();
      requireFull('admin.users.update', true);
      requireReason(b);
      const u = findUser(id);
      checkRevision(u.revision, b.revision);
      u.name = b.name;
      return touch(u);
    },
    async suspend(id, b) {
      await step();
      requireFull('admin.users.suspend', true);
      requireReason(b);
      const u = findUser(id);
      checkRevision(u.revision, b.revision);
      u.status = 'SUSPENDED';
      u.suspension = { publicReason: b.reason, expiresAt: b.expiresAt ?? null, effective: true };
      u.security.activeSessions = 0;
      return touch(u);
    },
    async reactivate(id, b) {
      await step();
      requireFull('admin.users.reactivate', true);
      requireReason(b);
      const u = findUser(id);
      checkRevision(u.revision, b.revision);
      u.status = 'ACTIVE';
      u.suspension = null;
      return touch(u);
    },
    async revokeSessions(id, b) {
      await step();
      requireFull('admin.users.sessions.revoke', true);
      requireReason(b);
      const u = findUser(id);
      checkRevision(u.revision, b.revision);
      u.security.activeSessions = 0;
      return touch(u);
    },
    async recovery(id, b) {
      await step();
      requireFull('admin.users.recovery_initiate', true);
      requireReason(b);
      const u = findUser(id);
      checkRevision(u.revision, b.revision);
      return touch(u);
    },
    async verifyEmail(id, b) {
      await step();
      requireFull('admin.users.verify_email', true);
      requireReason(b);
      const u = findUser(id);
      checkRevision(u.revision, b.revision);
      if (b.email !== u.email) throw fail(409, 'conflict', 'CONFLICT', 'Email changed');
      u.emailVerified = true;
      u.registration.verificationStatus = 'VERIFIED';
      return touch(u);
    },
    async resendVerification(id, b) {
      await step();
      requireFull('admin.users.verification.resend', true);
      requireReason(b);
      const u = findUser(id);
      checkRevision(u.revision, b.revision);
      if (u.emailVerified) throw fail(409, 'conflict', 'CONFLICT');
      return { action: 'RESEND_VERIFICATION', queuedDeliveryId: rng.uuid() };
    },
    async memberships(id, q, r) {
      await step(true, r?.signal);
      requireFull('admin.memberships.read');
      findUser(id);
      const items = db().memberships.filter((m) => m.userId === id && (!q.status || m.state === q.status) && (!q.role || m.role === q.role));
      return page(sortBy(items, q.sort), q);
    },
    async bulkPreview(b) {
      await step();
      requireFull('admin.users.bulk_manage', true);
      requireReason(b);
      if (b.userIds.length > 100) throw fail(400, 'validation', 'VALIDATION_ERROR');
      const targets = b.userIds.map((id) => {
        const u = db().users.find((x) => x.id === id);
        const eligible = !!u && (b.operation === 'suspend' ? u.status !== 'SUSPENDED' : u.status === 'SUSPENDED');
        return { id, revision: u?.revision ?? 0, eligible };
      });
      const previewId = rng.uuid();
      const expiresAt = new Date(Date.now() + 10 * 60e3).toISOString();
      bulkPreviews.set(previewId, { b, targets, expiresAt });
      return { previewId, expiresAt, targets };
    },
    async bulkExecute(b) {
      await step();
      requireFull('admin.users.bulk_manage', true);
      const p = bulkPreviews.get(b.previewId);
      if (!p || p.expiresAt < new Date().toISOString()) throw fail(409, 'conflict', 'CONFLICT', 'Preview expired');
      bulkPreviews = new Map([...bulkPreviews].filter(([k]) => k !== b.previewId));
      const outcomes = p.targets.map((t, i) => {
        if (!b.confirmation.includes(t.id) || !t.eligible) return { id: t.id, outcome: 'DENIED' as const };
        const u = db().users.find((x) => x.id === t.id);
        if (!u || u.revision !== t.revision || i % 11 === 7) return { id: t.id, outcome: 'FAILED' as const };
        if (p.b.operation === 'suspend') {
          u.status = 'SUSPENDED';
          u.suspension = { publicReason: p.b.reason, expiresAt: p.b.expiresAt ?? null, effective: true };
        } else {
          u.status = 'ACTIVE';
          u.suspension = null;
        }
        touch(u);
        return { id: t.id, outcome: 'SUCCEEDED' as const };
      });
      return { previewId: b.previewId, outcomes };
    },
  },

  workspaces: {
    async retentionPolicies(context) {
      await step();
      requireFull('admin.workspaces.create');
      return { items: context === 'PERSONAL' ? [MOCK_PERSONAL_POLICY] : [] };
    },
    async list(q, r) {
      await step(true, r?.signal);
      requireFull('admin.workspaces.read');
      let items = db().workspaces.filter((w) => (!q.status || w.status === q.status) && (!q.type || w.type === q.type) && inRange(w.createdAt, q.from, q.until));
      if (q.search) {
        const s = q.search.toLowerCase();
        items = items.filter((w) => (w.profile?.title ?? '').toLowerCase().includes(s) || w.id === q.search);
      }
      return page(sortBy(items, q.sort), q);
    },
    async get(id, r) {
      await step(true, r?.signal);
      requireFull('admin.workspaces.read');
      return findWs(id);
    },
    async create(b) {
      await step();
      requireFull('admin.workspaces.create', true);
      requireReason(b);
      const owner = findUser(b.ownerUserId);
      if (owner.status !== 'ACTIVE') throw new ApiFailure({ kind: 'validation', status: 400, code: 'VALIDATION_ERROR', message: 'Owner not eligible', requestId: mockRequestId(), details: [{ path: 'ownerUserId', code: 'not_eligible' }] });
      const existing = db().workspaces.find((w) => w.id === b.id);
      if (existing) return existing;
      const ws: T.AdminWorkspace = {
        id: b.id, spaceId: rng.uuid(), companyId: b.type === 'COMPANY' ? rng.uuid() : null, parentScopeId: null, type: b.type,
        ownerUserId: owner.id, ownerAccessId: rng.uuid(), lifecycleState: 'ACTIVE', revision: 1, custodyRevision: 1,
        profile: { title: b.title, description: b.description ?? null, revision: 1 }, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
        status: 'ACTIVE', suspension: null, activeMembers: 1, pendingInvitations: 0,
        capacity: { available: false, reason: 'Seat capacity depends on P5 plans (not connected)' }, usage: { available: false, reason: 'Usage metering is not connected' },
      };
      db().workspaces.unshift(ws);
      db().memberships.push({ id: rng.uuid(), spaceId: ws.spaceId, scopeId: ws.id, state: 'ACTIVE', role: 'OWNER', revision: 1, generation: 1, createdAt: ws.createdAt, endedAt: null, userId: owner.id });
      return ws;
    },
    async update(id, b) {
      await step();
      requireFull('admin.workspaces.update', true);
      requireReason(b);
      const w = findWs(id);
      checkRevision(w.revision, b.revision);
      const before = { title: w.profile?.title ?? '', description: w.profile?.description ?? null };
      w.profile = { title: b.title, description: b.description ?? null, revision: (w.profile?.revision ?? 0) + 1 };
      touch(w);
      return { id, revision: w.revision, before, after: { title: b.title, description: b.description ?? null } };
    },
    async suspend(id, b) {
      await step();
      requireFull('admin.workspaces.suspend', true);
      requireReason(b);
      const w = findWs(id);
      checkRevision(w.revision, b.revision);
      w.status = 'SUSPENDED';
      w.suspension = { publicReason: b.reason, expiresAt: b.expiresAt ?? null, effective: true };
      return touch(w);
    },
    async reactivate(id, b) {
      await step();
      requireFull('admin.workspaces.reactivate', true);
      requireReason(b);
      const w = findWs(id);
      checkRevision(w.revision, b.revision);
      w.status = 'ACTIVE';
      w.suspension = null;
      return touch(w);
    },
    async ownerTransfer(id, b) {
      await step();
      requireFull('admin.workspaces.transfer_owner', true);
      requireReason(b);
      const w = findWs(id);
      checkRevision(w.custodyRevision, b.revision);
      // Admin only initiates; the successor must accept in the Planner client (ADR 0029).
      return scopeResult(rng.uuid(), 'PENDING_ACCEPTANCE', 1, { expiresAt: ahead(60 * 24 * 7), expectedCustodyRevision: w.custodyRevision });
    },
    async memberships(id, q, r) {
      await step(true, r?.signal);
      requireFull('admin.memberships.read');
      findWs(id);
      const items = db().memberships.filter((m) => m.scopeId === id && (!q.status || m.state === q.status) && (!q.role || m.role === q.role));
      return page(sortBy(items, q.sort), q);
    },
    async addMembership(id, b) {
      await step();
      requireFull('admin.memberships.add', true);
      requireReason(b);
      const w = findWs(id);
      findUser(b.userId);
      if (db().memberships.some((m) => m.scopeId === id && m.userId === b.userId && m.state === 'ACTIVE')) throw fail(409, 'conflict', 'CONFLICT', 'Already a member');
      // Backend routes this to the invitation command: the person must accept in the Planner app.
      const inv: T.AdminInvitation = { id: rng.uuid(), spaceId: w.spaceId, scopeId: id, memberRole: b.role, state: 'PENDING', revision: 1, createdAt: new Date().toISOString(), expiresAt: ahead(60 * 24 * 7), endedAt: null, recipientUserId: b.userId };
      db().invitations.unshift(inv);
      w.pendingInvitations++;
      return scopeResult(inv.id, inv.state, inv.revision, { expiresAt: inv.expiresAt, role: inv.memberRole });
    },
    async removeMembership(id, b) {
      await step();
      requireFull('admin.memberships.remove', true);
      requireReason(b);
      const w = findWs(id);
      const m = db().memberships.find((x) => x.id === b.membershipId && x.scopeId === id);
      if (!m) throw fail(404, 'not_found', 'NOT_FOUND');
      checkRevision(m.revision, b.revision);
      if (m.role === 'OWNER') throw fail(409, 'conflict', 'CONFLICT', 'Owner cannot be removed; transfer ownership first');
      m.state = 'REVOKED';
      m.endedAt = new Date().toISOString();
      m.revision++;
      w.activeMembers = Math.max(0, w.activeMembers - 1);
      return scopeResult(m.id, m.state, m.revision);
    },
    async changeRole(id, b) {
      await step();
      requireFull('admin.memberships.update_role', true);
      requireReason(b);
      const m = db().memberships.find((x) => x.id === b.membershipId && x.scopeId === id);
      if (!m) throw fail(404, 'not_found', 'NOT_FOUND');
      checkRevision(m.revision, b.revision);
      if (m.role === 'OWNER') throw fail(409, 'conflict', 'CONFLICT', 'Owner role changes go through ownership transfer');
      m.role = b.role;
      m.revision++;
      return scopeResult(m.id, m.state, m.revision, { role: m.role });
    },
    async invitations(id, q, r) {
      await step(true, r?.signal);
      requireFull('admin.memberships.read');
      findWs(id);
      const items = db().invitations.filter((x) => x.scopeId === id && (!q.status || x.state === q.status));
      return page(sortBy(items, q.sort), q);
    },
    async cancelInvitation(id, b) {
      await step();
      requireFull('admin.memberships.invitations.manage', true);
      requireReason(b);
      const inv = db().invitations.find((x) => x.id === b.invitationId && x.scopeId === id);
      if (!inv) throw fail(404, 'not_found', 'NOT_FOUND');
      checkRevision(inv.revision, b.revision);
      if (inv.state !== 'PENDING') throw fail(409, 'conflict', 'CONFLICT', 'Invitation is not pending');
      inv.state = 'REVOKED';
      inv.endedAt = new Date().toISOString();
      inv.revision++;
      return scopeResult(inv.id, inv.state, inv.revision);
    },
    async resendInvitation(id, b) {
      await step();
      requireFull('admin.memberships.invitations.manage', true);
      requireReason(b);
      const inv = db().invitations.find((x) => x.id === b.invitationId && x.scopeId === id);
      if (!inv) throw fail(404, 'not_found', 'NOT_FOUND');
      checkRevision(inv.revision, b.revision);
      if (inv.state !== 'PENDING' && inv.state !== 'EXPIRED') throw fail(409, 'conflict', 'CONFLICT', 'Invitation cannot be resent');
      inv.state = 'PENDING';
      inv.expiresAt = ahead(60 * 24 * 7);
      inv.revision++;
      return scopeResult(inv.id, inv.state, inv.revision, { expiresAt: inv.expiresAt, role: inv.memberRole });
    },
  },

  catalogs: {
    async supportQueues(r) {
      await step(true, r?.signal);
      requireFull('admin.support.read');
      return { items: catalogs().queues };
    },
    async supportCategories(q, r) {
      await step(true, r?.signal);
      requireFull('admin.support.read');
      return catalogPage(catalogs().categories.filter((c) => !q.queueId || c.queueId === q.queueId), q);
    },
    async createSupportCategory(b) {
      await step();
      requireFull('admin.support.configure', true);
      requireReason(b);
      const store = catalogs();
      if (!store.queues.some((x) => x.id === b.queueId)) throw fail(404, 'not_found', 'NOT_FOUND');
      uniqueKey(store.categories, b.key);
      const row: T.SupportCategory = { ...catalogFields(b), key: b.key, queueId: b.queueId, id: catalogId(), archivedAt: null, revision: 0, createdAt: new Date().toISOString() };
      store.categories.push(row);
      return row;
    },
    async updateSupportCategory(id, b) {
      await step();
      requireFull('admin.support.configure', true);
      requireReason(b);
      const row = catalogs().categories.find((c) => c.id === id);
      if (!row) throw fail(404, 'not_found', 'NOT_FOUND');
      if (row.revision !== b.revision) throw fail(409, 'conflict', 'CONFLICT', 'Revision conflict');
      Object.assign(row, catalogFields(b), { archivedAt: b.archived ? (row.archivedAt ?? new Date().toISOString()) : null, revision: row.revision + 1 });
      return row;
    },
    async moderationReasons(q, r) {
      await step(true, r?.signal);
      requireFull('admin.moderation.read');
      return catalogPage(catalogs().reasons.filter((x) => !q.kind || x.targetKinds.includes(q.kind)), q);
    },
    async createModerationReason(b) {
      await step();
      requireFull('admin.moderation.manage', true);
      requireReason(b);
      uniqueKey(catalogs().reasons, b.key);
      const row: T.ModerationReason = { ...catalogFields(b), key: b.key, targetKinds: b.targetKinds, id: catalogId(), archivedAt: null, revision: 0, createdAt: new Date().toISOString() };
      catalogs().reasons.push(row);
      return row;
    },
    async updateModerationReason(id, b) {
      await step();
      requireFull('admin.moderation.manage', true);
      requireReason(b);
      const store = catalogs();
      const row = store.reasons.find((x) => x.id === id);
      if (!row) throw fail(404, 'not_found', 'NOT_FOUND');
      if (row.revision !== b.revision) throw fail(409, 'conflict', 'CONFLICT', 'Revision conflict');
      // Historical cases keep their reason; a target kind they use cannot be withdrawn. The API exposes only a generic CONFLICT.
      if ((store.reasonUse.get(id) ?? []).some((kind) => !b.targetKinds.includes(kind)))
        throw fail(409, 'conflict', 'CONFLICT', 'Reason target in use');
      Object.assign(row, catalogFields(b), { targetKinds: b.targetKinds, archivedAt: b.archived ? (row.archivedAt ?? new Date().toISOString()) : null, revision: row.revision + 1 });
      return row;
    },
  },

  provisional: {
    async read<R>(key: string, params?: Record<string, unknown>, r?: T.ReadOptions): Promise<R> {
      // Shell background reads (bell, maintenance banner) never consume the forced "Next mock response".
      await step(params?.shell !== true, r?.signal);
      requireFull();
      const f = FIXTURES[key];
      if (!f) throw fail(404, 'not_found', 'NOT_FOUND', `No mock fixture for ${key}`);
      return f(params ?? {}) as R;
    },
    async mutate(operation: string, target: string, input?: Record<string, unknown>): Promise<ProvisionalOutcome> {
      await step();
      if (!operation.startsWith('auth.')) requireFull(undefined, true);
      const status = OUTCOMES[operation] ?? 'confirmed';
      const prefix = status === 'pending_approval' ? 'APR' : status === 'queued' ? 'JOB' : 'AUD';
      HANDLERS[operation]?.(target, input ?? {});
      return { status, reference: `${prefix}-${rng.int(100000, 999999)}` };
    },
  },
};

const revokedTokens = new Set<string>();

/* Mirrors the Backend's single owner-approved Personal policy shape (synthetic version label). */
const MOCK_PERSONAL_POLICY: T.RetentionCatalog['items'][number] = {
  version: 'personal-mock-v1',
  applicableContexts: ['PERSONAL'],
  marketScope: 'OWNER_APPROVED_PERSONAL',
  accountDeletionGraceDays: 7,
  backupExpiryMaximumDays: 30,
  retentionAcknowledgementRequired: true,
  automaticResourceDeletion: false,
  resourceRules: [
    { resource: 'TASK', behavior: 'RECOVERABLE_DELETE', recoveryDays: 7 },
    { resource: 'NOTE', behavior: 'SOFT_DELETE', recoveryDays: null },
    { resource: 'HABIT', behavior: 'ARCHIVE', recoveryDays: null },
    { resource: 'CAPTURE', behavior: 'STATE_TRANSITION', recoveryDays: null },
    { resource: 'PRIVATE_FILE', behavior: 'PERMANENT_DELETE', recoveryDays: null },
    { resource: 'HISTORICAL_RECORD', behavior: 'NO_DELETE', recoveryDays: null },
  ],
};

/* Engagement catalogs: ordered by (position, id); the cursor is the last returned item ID, as on the server. */
interface CatalogStore {
  queues: T.SupportQueue[];
  categories: T.SupportCategory[];
  reasons: T.ModerationReason[];
  reasonUse: Map<string, T.ModerationTargetKind[]>;
}
let catalogStore: CatalogStore | null = null;
let catalogSeq = 0;
const catalogId = () => `00000000-0000-4000-8000-${String(++catalogSeq).padStart(12, '0')}`;
function catalogs(): CatalogStore {
  if (catalogStore) return catalogStore;
  const created = '2026-11-02T08:00:00.000Z';
  const queues: T.SupportQueue[] = [
    { id: catalogId(), name: 'General support', active: true, slaMinutes: 1440, revision: 3 },
    { id: catalogId(), name: 'Billing', active: true, slaMinutes: 480, revision: 1 },
    { id: catalogId(), name: 'Legacy intake', active: false, slaMinutes: 2880, revision: 5 },
  ];
  const item = (name: string, fa: string, key: string, position: number, extra: { enabled?: boolean; archivedAt?: string | null }) => ({
    id: catalogId(),
    key,
    name,
    description: null,
    translations: [
      { locale: 'en' as const, name, description: null },
      { locale: 'fa' as const, name: fa, description: null },
    ],
    enabled: extra.enabled ?? true,
    position,
    archivedAt: extra.archivedAt ?? null,
    revision: extra.archivedAt ? 2 : 0,
    createdAt: created,
  });
  const categories: T.SupportCategory[] = [
    { ...item('Account access', 'دسترسی به حساب', 'account.access', 10, {}), queueId: queues[0].id },
    { ...item('Tasks and planning', 'وظایف و برنامه‌ریزی', 'personal.planning', 20, {}), queueId: queues[0].id },
    { ...item('Invoices and payments', 'صورتحساب و پرداخت', 'billing.invoices', 10, {}), queueId: queues[1].id },
    { ...item('Data export', 'خروجی داده', 'privacy.export', 30, { enabled: false }), queueId: queues[0].id },
    { ...item('Old intake form', 'فرم قدیمی', 'legacy.intake', 40, { archivedAt: '2026-11-20T10:00:00.000Z' }), queueId: queues[2].id },
  ];
  const reasons: T.ModerationReason[] = [
    { ...item('Spam or scam', 'هرزنامه یا کلاهبرداری', 'spam', 10, {}), targetKinds: ['ACCOUNT', 'MESSAGE', 'WORKSPACE'] },
    { ...item('Harassment', 'آزار و اذیت', 'harassment', 20, {}), targetKinds: ['ACCOUNT', 'BEHAVIOR', 'MESSAGE'] },
    { ...item('Inappropriate content', 'محتوای نامناسب', 'content.inappropriate', 30, {}), targetKinds: ['TASK', 'NOTE', 'MESSAGE'] },
    { ...item('Impersonation', 'جعل هویت', 'impersonation', 40, { archivedAt: '2026-11-18T09:30:00.000Z' }), targetKinds: ['ACCOUNT'] },
  ];
  catalogStore = { queues, categories, reasons, reasonUse: new Map([[reasons[1].id, ['ACCOUNT', 'MESSAGE']]]) };
  return catalogStore;
}
/** Tests: restore the deterministic catalog fixtures. */
export function resetMockCatalogs(): void {
  catalogStore = null;
  catalogSeq = 0;
}
function catalogPage<X extends { id: string; position: number }>(rows: X[], q: { limit: number; after?: string }) {
  const sorted = [...rows].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  const start = q.after ? sorted.findIndex((x) => x.id === q.after) + 1 : 0;
  if (q.after && start === 0) throw fail(409, 'conflict', 'CONFLICT');
  const items = sorted.slice(start, start + q.limit);
  return { items, nextCursor: start + q.limit < sorted.length ? items[items.length - 1].id : null };
}
/** Mutable catalog fields only; key, queue, reason and revision are never copied from a request. */
function catalogFields(b: Pick<T.SupportCategoryPatchBody, 'name' | 'description' | 'translations' | 'enabled' | 'position'>) {
  return { name: b.name, description: b.description, translations: b.translations, enabled: b.enabled, position: b.position };
}
function uniqueKey(rows: Array<{ key: string }>, key: string) {
  if (rows.some((x) => x.key === key)) throw fail(409, 'conflict', 'CONFLICT', 'Key already exists');
}

/** Results cross a simulated network boundary: callers never share mutable references with the mock DB. */
function cloneResults<T extends object>(o: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === 'function') out[k] = async (...a: unknown[]) => structuredClone(await (v as (...x: unknown[]) => Promise<unknown>)(...a));
    else if (v && typeof v === 'object') out[k] = cloneResults(v as object);
    else out[k] = v;
  }
  return out as T;
}

export const mockTransport: AdminTransport = cloneResults(rawTransport);
