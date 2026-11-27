/**
 * MOCK MODE ONLY — clearly fictional, deterministic synthetic data.
 * Shapes follow the approved OpenAPI contract so pages render identically in
 * both modes. Never imported by the live transport.
 */
import type { AdminInvitation, AdminMembership, AdminUser, AdminWorkspace } from '../types';
import { Rng, ago, ahead } from './rng';

const FIRST = ['Sara', 'Reza', 'Niloufar', 'Daniel', 'Amir', 'Leila', 'Jonas', 'Maryam', 'Omid', 'Elena', 'Kaveh', 'Hannah', 'Parisa', 'Lukas', 'Arash', 'Mina', 'Sofia', 'Babak', 'Yasmin', 'Tomas', 'Shirin', 'Marco', 'Golnaz', 'Felix', 'Darya', 'Nima', 'Clara', 'Farhad', 'Ava', 'Pedram'];
const LAST = ['Ahmadi', 'Karimi', 'Rahimi', 'Weber', 'Hosseini', 'Moradi', 'Berg', 'Tehrani', 'Farahani', 'Rossi', 'Jafari', 'Schmidt', 'Navabi', 'Novak', 'Kazemi', 'Sadeghi', 'Lindqvist', 'Rostami', 'Bauer', 'Ebrahimi'];
const DOMAINS = ['example.com', 'example.org', 'mail.example.net', 'studio.example', 'example.ir'];
export const WORKSPACE_NAMES = ['Atlas Studio', 'Nikan Logistics', 'Parvaz Design Co.', 'Green Leaf Bakery', 'Kian Health', 'Orbit Labs', 'Sepid Architecture', 'Blue Harbor Media', 'Darya Analytics', 'Tabriz Textiles', 'Nordlicht GmbH', 'Mehr School', 'Pars Robotics', 'Lumen Events', 'Shahr Legal', 'Alborz Outdoor', 'Caspian Foods', 'Vista Clinic', 'Kavir Solar', 'Rumi Books'];
export const OPERATOR_NAMES = ['Sara Ahmadi', 'Jonas Berg', 'Leila Moradi', 'Cedric Novak', 'Reza Karimi', 'Mehran Raeeszade'];

export interface MockDb {
  users: AdminUser[];
  workspaces: AdminWorkspace[];
  memberships: AdminMembership[];
  invitations: AdminInvitation[];
  /** Invitee display identity for fixtures (the contract exposes only recipientUserId). */
  invitationEmails: Map<string, string>;
  registrations: number[];
  growth: number[];
}

const noUsage = { available: false as const, reason: 'Usage metering is not connected' };

export function buildDb(): MockDb {
  const r = new Rng(7);
  const users: AdminUser[] = [];
  for (let i = 0; i < 48; i++) {
    const f = FIRST[i % FIRST.length];
    const l = LAST[(i * 7) % LAST.length];
    const status = i % 13 === 4 ? 'SUSPENDED' : i % 9 === 2 ? 'INACTIVE' : 'ACTIVE';
    const created = ago(r.int(60, 60 * 24 * 400));
    users.push({
      id: r.uuid(),
      name: `${f} ${l}`,
      email: `${f.toLowerCase()}.${l.toLowerCase()}${i > 29 ? i : ''}@${DOMAINS[i % 5]}`,
      emailVerified: i % 7 !== 3,
      image: null,
      createdAt: created,
      registration: {
        registeredAt: created, verificationStatus: i % 7 !== 3 ? 'VERIFIED' : 'UNVERIFIED',
        emailVerifiedAt: null, verificationDateEvidence: 'UNKNOWN',
        firstSuccessfulLoginAt: null, firstLoginEvidence: 'UNKNOWN',
        firstRecordedSuccessfulLoginAt: null, lastSuccessfulLoginAt: null,
        loginStatus: 'NO_RECORDED_SUCCESS', loginHistory: 'UNKNOWN', loginEvidence: 'UNKNOWN',
      },
      updatedAt: ago(r.int(5, 60 * 24 * 20)),
      revision: r.int(1, 9),
      status,
      suspension:
        status === 'SUSPENDED'
          ? { publicReason: 'Repeated spam invitations reported by recipients', expiresAt: i % 2 ? ahead(60 * 24 * 6) : null, effective: true }
          : null,
      security: { activeSessions: status === 'ACTIVE' ? r.int(1, 4) : 0, mfa: { available: false, reason: 'Ordinary-user MFA metadata is not exposed' } },
      usage: noUsage,
    });
  }

  const workspaces: AdminWorkspace[] = [];
  const memberships: AdminMembership[] = [];
  const invitations: AdminInvitation[] = [];
  const invitationEmails = new Map<string, string>();

  const mkWs = (o: Partial<AdminWorkspace> & Pick<AdminWorkspace, 'type'>, title: string, owner: AdminUser, created: string): AdminWorkspace => {
    const ws: AdminWorkspace = {
      id: r.uuid(),
      spaceId: r.uuid(),
      companyId: null,
      parentScopeId: null,
      ownerUserId: owner.id,
      ownerAccessId: r.uuid(),
      lifecycleState: 'ACTIVE',
      revision: r.int(1, 12),
      custodyRevision: r.int(1, 4),
      profile: { title, description: null, revision: 1 },
      createdAt: created,
      updatedAt: ago(r.int(5, 60 * 24 * 30)),
      status: 'ACTIVE',
      suspension: null,
      activeMembers: 1,
      pendingInvitations: 0,
      capacity: { available: false, reason: 'Seat capacity depends on P5 plans (not connected)' },
      usage: noUsage,
      ...o,
    };
    return ws;
  };

  WORKSPACE_NAMES.forEach((nm, i) => {
    const type = i % 4 === 0 ? 'COMPANY' : i % 4 === 2 ? 'PERSONAL' : 'TEAM';
    const owner = users[(i * 5) % 48];
    const ws = mkWs({ type }, type === 'PERSONAL' ? `${owner.name} (Personal)` : nm, owner, ago(r.int(1000, 60 * 24 * 600)));
    if (i === 6) {
      ws.status = 'SUSPENDED';
      ws.suspension = { publicReason: 'Payment dispute under review', expiresAt: null, effective: true };
    }
    workspaces.push(ws);
    if (type === 'COMPANY') {
      ws.companyId = r.uuid();
      ['Marketing', 'Engineering', 'Operations'].slice(0, r.int(2, 3)).forEach((tn) =>
        workspaces.push(
          mkWs({ type: 'TEAM', companyId: ws.companyId, parentScopeId: ws.id, spaceId: ws.spaceId }, `${tn} · ${nm}`, owner, ago(r.int(1000, 60 * 24 * 300))),
        ),
      );
    }
  });

  for (const ws of workspaces) {
    const n = ws.type === 'PERSONAL' ? 1 : r.int(3, 7);
    const used = new Set<string>();
    for (let j = 0; j < n; j++) {
      const u = j === 0 ? users.find((x) => x.id === ws.ownerUserId)! : users[r.int(0, 47)];
      if (used.has(u.id)) continue;
      used.add(u.id);
      memberships.push({
        id: r.uuid(),
        spaceId: ws.spaceId,
        scopeId: ws.id,
        state: j === 5 ? 'SUSPENDED' : 'ACTIVE',
        role: j === 0 ? 'OWNER' : r.pick(['ADMIN', 'MEMBER', 'MEMBER', 'MEMBER', 'VIEWER']),
        revision: r.int(1, 5),
        generation: 1,
        createdAt: ago(r.int(600, 60 * 24 * 200)),
        endedAt: null,
        userId: u.id,
      });
    }
    ws.activeMembers = memberships.filter((m) => m.scopeId === ws.id && m.state === 'ACTIVE').length;
  }

  const shared = workspaces.filter((w) => w.type !== 'PERSONAL');
  for (let i = 0; i < 26; i++) {
    const ws = shared[i % shared.length];
    const state = (['PENDING', 'PENDING', 'PENDING', 'EXPIRED', 'REVOKED', 'ACCEPTED'] as const)[i % 6];
    const created = ago(r.int(60, 60 * 24 * 20));
    const inv: AdminInvitation = {
      id: r.uuid(),
      spaceId: ws.spaceId,
      scopeId: ws.id,
      memberRole: r.pick(['MEMBER', 'MEMBER', 'ADMIN']),
      state,
      revision: r.int(1, 3),
      createdAt: created,
      expiresAt: state === 'EXPIRED' ? ago(r.int(10, 600)) : ahead(r.int(600, 60 * 24 * 7)),
      endedAt: state === 'PENDING' ? null : ago(r.int(5, 500)),
      recipientUserId: i % 3 === 0 ? users[r.int(0, 47)].id : null,
    };
    invitations.push(inv);
    invitationEmails.set(inv.id, `${r.pick(FIRST).toLowerCase()}.${r.pick(LAST).toLowerCase()}@${r.pick(DOMAINS)}`);
  }
  for (const ws of workspaces) ws.pendingInvitations = invitations.filter((x) => x.scopeId === ws.id && x.state === 'PENDING').length;

  return {
    users,
    workspaces,
    memberships,
    invitations,
    invitationEmails,
    registrations: r.series(90, 380, 2, 120),
    growth: r.series(90, 30, 0.2, 18),
  };
}

let db: MockDb | null = null;
export function mockDb(): MockDb {
  return (db ??= buildDb());
}
export function resetMockDb(): void {
  db = null;
}
