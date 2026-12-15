import createClient from 'openapi-fetch';
import { z } from 'zod';
import type { paths } from './schema';
import { API_ORIGIN } from './config';
import { ApiFailure, failureFromResponse, networkFailure, notConnected } from './errors';
import { emitAuthEvent, realmGeneration } from './events';
import type { AdminTransport } from './transport';
import type * as T from './types';
import { credentialedFetch } from './request';
import { OPERATIONS, schemaIssues } from './contracts';

/**
 * Live transport: direct browser → backend calls with credentials (HttpOnly
 * admin cookie). No CSRF token protocol exists; the browser's Origin header
 * is validated by the backend. Tokens are never read or stored here.
 */
const client = createClient<paths>({ baseUrl: API_ORIGIN, credentials: 'include', fetch: credentialedFetch });
client.use({
  async onResponse({ schemaPath, request, response }) {
    if (!response.ok || response.status === 204) return;
    const op = OPERATIONS.find((o) => o.path === schemaPath && o.method === request.method);
    // Better Auth provider responses use the defensive parsers below; its OpenAPI object is opaque.
    if (op?.media === 'application/json' && op.response && !schemaPath.startsWith('/api/v1/admin/auth/')) {
      const value: unknown = await response.clone().json().catch(() => undefined);
      if (schemaIssues(op.response, value).length) throw new ApiFailure({ kind: 'server', message: 'Unexpected server response', operation: op.id, requestId: response.headers.get('x-request-id') ?? undefined });
    }
  },
});

/** 401s from these are part of the sign-in flow itself, not an expired session. */
const AUTH_FLOW_OPS = new Set(['auth.signIn', 'auth.session', 'auth.verifyTotp', 'auth.verifyBackupCode', 'auth.signOut', 'auth.enableTwoFactor']);

interface FetchResult<D> {
  data?: D;
  error?: unknown;
  response: Response;
}

async function run<D>(op: string, p: Promise<FetchResult<D>>): Promise<D> {
  const generation = realmGeneration();
  let r: FetchResult<D>;
  try {
    r = await p;
  } catch (e) {
    if (e instanceof ApiFailure) throw e;
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    throw networkFailure(e);
  }
  if (generation !== realmGeneration()) throw new DOMException('Admin realm changed', 'AbortError');
  if (!r.response.ok) {
    const f = failureFromResponse(r.response.status, r.error, r.response.headers);
    if (f.kind === 'unauthorized' && !AUTH_FLOW_OPS.has(op)) emitAuthEvent({ type: 'unauthorized', operation: op });
    throw f;
  }
  return r.data as D;
}

const idem = (o?: T.MutationOptions) => (o?.idempotencyKey ? { 'Idempotency-Key': o.idempotencyKey } : undefined);

/* Better Auth responses are `type: object` in the contract (gap G-05); parse defensively. */
const SignInSchema = z.looseObject({ twoFactorRedirect: z.boolean().optional() });
const EnrollSchema = z.looseObject({ totpURI: z.string().min(1), backupCodes: z.array(z.string()) });
const SessionsSchema = z.array(
  z.looseObject({
    token: z.string(),
    id: z.string().optional(),
    createdAt: z.string().optional(),
    updatedAt: z.string().optional(),
    expiresAt: z.string().optional(),
    ipAddress: z.string().nullable().optional(),
    userAgent: z.string().nullable().optional(),
  }),
);

function contractShape<S extends z.ZodType>(schema: S, value: unknown, op: string): z.infer<S> {
  const r = schema.safeParse(value);
  if (!r.success) throw new ApiFailure({ kind: 'server', message: `Unexpected response shape for ${op}`, operation: op });
  return r.data;
}

export const liveTransport: AdminTransport = {
  mode: 'live',

  auth: {
    async signIn(email, password) {
      const d = await run('auth.signIn', client.POST('/api/v1/admin/auth/sign-in/email', { body: { email, password } }));
      return { twoFactorRedirect: contractShape(SignInSchema, d ?? {}, 'auth.signIn').twoFactorRedirect === true };
    },
    async signOut() {
      await run('auth.signOut', client.POST('/api/v1/admin/auth/sign-out', { body: {} }));
    },
    session: (r) => run('auth.session', client.GET('/api/v1/admin/session', { signal: r?.signal })),
    async enableTwoFactor(password) {
      const d = await run('auth.enableTwoFactor', client.POST('/api/v1/admin/auth/two-factor/enable', { body: { password } }));
      return contractShape(EnrollSchema, d, 'auth.enableTwoFactor');
    },
    async verifyTotp(code) {
      await run('auth.verifyTotp', client.POST('/api/v1/admin/auth/two-factor/verify-totp', { body: { code } }));
    },
    async verifyBackupCode(code) {
      await run('auth.verifyBackupCode', client.POST('/api/v1/admin/auth/two-factor/verify-backup-code', { body: { code } }));
    },
    async listSessions() {
      const d = await run('auth.listSessions', client.GET('/api/v1/admin/auth/list-sessions'));
      return contractShape(SessionsSchema, d, 'auth.listSessions');
    },
    async revokeSession(token) {
      await run('auth.revokeSession', client.POST('/api/v1/admin/auth/revoke-session', { body: { token } }));
    },
    async revokeSessions() {
      await run('auth.revokeSessions', client.POST('/api/v1/admin/auth/revoke-sessions', { body: {} }));
    },
    async revokeOtherSessions() {
      await run('auth.revokeOtherSessions', client.POST('/api/v1/admin/auth/revoke-other-sessions', { body: {} }));
    },
  },

  dashboard: {
    get: (q, r) => run('dashboard.get', client.GET('/api/v1/admin/dashboard', { params: { query: q }, signal: r?.signal })),
    exportCsv: (q) =>
      run('dashboard.export', client.GET('/api/v1/admin/dashboard/export', { params: { query: q }, parseAs: 'text' })) as Promise<string>,
  },

  users: {
    list: (q, r) => run('users.list', client.GET('/api/v1/admin/users', { params: { query: q }, signal: r?.signal })),
    get: (id, r) => run('users.get', client.GET('/api/v1/admin/users/{id}', { params: { path: { id } }, signal: r?.signal })),
    update: (id, b) => run('users.update', client.PATCH('/api/v1/admin/users/{id}', { params: { path: { id } }, body: b })),
    suspend: (id, b) => run('users.suspend', client.POST('/api/v1/admin/users/{id}/suspend', { params: { path: { id } }, body: b })),
    reactivate: (id, b) => run('users.reactivate', client.POST('/api/v1/admin/users/{id}/reactivate', { params: { path: { id } }, body: b })),
    revokeSessions: (id, b) =>
      run('users.revokeSessions', client.POST('/api/v1/admin/users/{id}/revoke-sessions', { params: { path: { id } }, body: b })),
    recovery: (id, b) => run('users.recovery', client.POST('/api/v1/admin/users/{id}/recovery', { params: { path: { id } }, body: b })),
    verifyEmail: (id, b) =>
      run('users.verifyEmail', client.POST('/api/v1/admin/users/{id}/verify-email', { params: { path: { id } }, body: b })),
    resendVerification: (id, b, o) => run('users.resendVerification', client.POST('/api/v1/admin/users/{id}/resend-verification', { params: { path: { id }, header: { 'Idempotency-Key': o.idempotencyKey! } }, body: b })),
    memberships: (id, q, r) =>
      run('users.memberships', client.GET('/api/v1/admin/users/{id}/memberships', { params: { path: { id }, query: q }, signal: r?.signal })),
    bulkPreview: (b) => run('users.bulkPreview', client.POST('/api/v1/admin/users/bulk/preview', { body: b })),
    bulkExecute: (b) => run('users.bulkExecute', client.POST('/api/v1/admin/users/bulk/execute', { body: b })),
  },

  workspaces: {
    retentionPolicies: (context, r) =>
      // openapi-fetch widens the Personal variant's one-element tuple; the body is already schema-validated in onResponse.
      run('workspaces.retentionPolicies', client.GET('/api/v1/admin/workspaces/retention-policies', { params: { query: { context } }, signal: r?.signal })).then((d) => d as unknown as T.RetentionCatalog),
    list: (q, r) => run('workspaces.list', client.GET('/api/v1/admin/workspaces', { params: { query: q }, signal: r?.signal })),
    get: (id, r) => run('workspaces.get', client.GET('/api/v1/admin/workspaces/{id}', { params: { path: { id } }, signal: r?.signal })),
    create: (b, o) => run('workspaces.create', client.POST('/api/v1/admin/workspaces', { params: { header: idem(o) }, body: b })),
    update: (id, b, o) =>
      run('workspaces.update', client.PATCH('/api/v1/admin/workspaces/{id}', { params: { path: { id }, header: idem(o) }, body: b })),
    suspend: (id, b, o) =>
      run('workspaces.suspend', client.POST('/api/v1/admin/workspaces/{id}/suspend', { params: { path: { id }, header: idem(o) }, body: b })),
    reactivate: (id, b, o) =>
      run('workspaces.reactivate', client.POST('/api/v1/admin/workspaces/{id}/reactivate', { params: { path: { id }, header: idem(o) }, body: b })),
    ownerTransfer: (id, b, o) =>
      run(
        'workspaces.ownerTransfer',
        client.POST('/api/v1/admin/workspaces/{id}/owner-transfers', { params: { path: { id }, header: idem(o) }, body: b }),
      ),
    memberships: (id, q, r) =>
      run(
        'workspaces.memberships',
        client.GET('/api/v1/admin/workspaces/{id}/memberships', { params: { path: { id }, query: q }, signal: r?.signal }),
      ),
    addMembership: (id, b, o) =>
      run(
        'workspaces.addMembership',
        client.POST('/api/v1/admin/workspaces/{id}/memberships', { params: { path: { id }, header: idem(o) }, body: b }),
      ),
    removeMembership: (id, b, o) =>
      run(
        'workspaces.removeMembership',
        client.POST('/api/v1/admin/workspaces/{id}/memberships/remove', { params: { path: { id }, header: idem(o) }, body: b }),
      ),
    changeRole: (id, b, o) =>
      run(
        'workspaces.changeRole',
        client.PATCH('/api/v1/admin/workspaces/{id}/memberships/role', { params: { path: { id }, header: idem(o) }, body: b }),
      ),
    invitations: (id, q, r) =>
      run(
        'workspaces.invitations',
        client.GET('/api/v1/admin/workspaces/{id}/invitations', { params: { path: { id }, query: q }, signal: r?.signal }),
      ),
    cancelInvitation: (id, b, o) =>
      run(
        'workspaces.cancelInvitation',
        client.POST('/api/v1/admin/workspaces/{id}/invitations/cancel', { params: { path: { id }, header: idem(o) }, body: b }),
      ),
    resendInvitation: (id, b, o) =>
      run(
        'workspaces.resendInvitation',
        client.POST('/api/v1/admin/workspaces/{id}/invitations/resend', { params: { path: { id }, header: idem(o) }, body: b }),
      ),
  },

  catalogs: {
    supportQueues: (r) => run('support.queues', client.GET('/api/v1/admin/support/queues', { signal: r?.signal })),
    supportCategories: (q, r) =>
      run('support.categories', client.GET('/api/v1/admin/support/categories', { params: { query: q }, signal: r?.signal })),
    createSupportCategory: (b, o) =>
      run(
        'support.createCategory',
        client.POST('/api/v1/admin/support/categories', { params: { header: { 'Idempotency-Key': o.idempotencyKey! } }, body: b }),
      ),
    updateSupportCategory: (id, b, o) =>
      run(
        'support.updateCategory',
        client.PATCH('/api/v1/admin/support/categories/{id}', { params: { path: { id }, header: { 'Idempotency-Key': o.idempotencyKey! } }, body: b }),
      ),
    moderationReasons: (q, r) =>
      run('moderation.reasons', client.GET('/api/v1/admin/moderation/reasons', { params: { query: q }, signal: r?.signal })),
    createModerationReason: (b, o) =>
      run(
        'moderation.createReason',
        client.POST('/api/v1/admin/moderation/reasons', { params: { header: { 'Idempotency-Key': o.idempotencyKey! } }, body: b }),
      ),
    updateModerationReason: (id, b, o) =>
      run(
        'moderation.updateReason',
        client.PATCH('/api/v1/admin/moderation/reasons/{id}', { params: { path: { id }, header: { 'Idempotency-Key': o.idempotencyKey! } }, body: b }),
      ),
  },

  provisional: {
    read: (key) => Promise.reject(notConnected(key)),
    mutate: (operation) => Promise.reject(notConnected(operation)),
  },
};
