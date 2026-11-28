import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OPERATIONS, operationFor, schemaIssues } from '@/api/contracts';
import { requestJson, requestIssues, submitOperation, downloadName, type MaintenanceStatus } from '@/api/request';
import { liveTransport } from '@/api/live';
import { emitRealmReset } from '@/api/events';
import { ADMIN_ROLES, can } from '@/lib/permissions';
import { formatMinorUnits, ServerResult } from '@/components/admin/contract-result';
import { ContractFields, initialValue } from '@/components/admin/contract-fields';
import { SCREEN_BINDINGS, screenOperations } from '@/api/screens';
import { carryServerValues, OperationDialog, resultResource, routeInput, shouldPoll } from '@/views/live-screen';
import { SystemEmailLogs } from '@/views/system-email-logs';
import { UserDetailPage } from '@/views/users';
import { maintenanceMode } from '@/shell/live-status';
import { untranslatedContractWords } from '@/i18n/contract-labels';
import { INTEGRATION_FA } from '@/i18n/integration-copy';
import { mockDb } from '@/api/mock/db';
import type { SystemEmail } from '@/api/types';
import { renderPage, resetMock } from './utils';
import { PrefsProvider } from '@/core/prefs';

const adminId = '00000000-0000-4000-8000-000000000001';
const targetId = '00000000-0000-4000-8000-000000000002';
const userId = '00000000-0000-4000-8000-000000000003';
const authed = {
  ...liveTransport,
  auth: {
    ...liveTransport.auth,
    session: async () => ({ id: adminId, role: 'SUPER_ADMIN' as const, expiresAt: new Date(Date.now() + 3600_000).toISOString() }),
  },
};
const json = (value: unknown, status = 200, headers?: Record<string, string>) =>
  new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json', ...headers } });
const email: SystemEmail = {
  id: targetId,
  sourceId: targetId,
  sourceKind: 'DIRECT',
  category: 'REGISTRATION_VERIFICATION',
  recipient: 'recipient@example.test',
  recipientEvidence: 'OBSERVED',
  userId,
  resourceKind: null,
  resourceId: null,
  createdAt: null,
  creationEvidence: 'UNKNOWN',
  status: 'SMTP_ACCEPTED',
  sourceState: 'SENT',
  attemptCount: 1,
  observedAttemptCount: 1,
  firstRecordedAttemptAt: null,
  lastRecordedAttemptAt: null,
  lastRecordedCompletionAt: null,
  nextAttemptAt: null,
  failureCode: null,
  providerMessageReference: null,
  deliveryEvidence: 'OBSERVED_ATTEMPT',
  inboxDelivery: 'UNKNOWN',
  retryActions: ['RESEND_VERIFICATION'],
};
beforeEach(() => {
  resetMock();
  emitRealmReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('published contract coverage and presentation', () => {
  it('binds all approved business workflows and never invents a path', () => {
    expect(OPERATIONS).toHaveLength(212);
    const wired = new Set(
      Object.values(SCREEN_BINDINGS).flatMap((binding) => {
        const ops = screenOperations(binding);
        return [...ops.reads, ...ops.actions].map((op) => op.id);
      }),
    );
    const newer = OPERATIONS.filter((op) => !op.modules.some((module) => ['01', '02', '03', '04', '05'].includes(module)));
    for (const op of newer) expect(wired.has(op.id), op.id).toBe(true);
  });
  it('resolves role eligibility for every operation using the closed catalog', () => {
    for (const op of OPERATIONS) {
      if (op.path.includes('/auth/')) expect(op.capability, op.id).toBe('');
      else
        expect(
          ADMIN_ROLES.some((role) => can(role, op.capability)),
          op.id,
        ).toBe(true);
      expect(can('SUPER_ADMIN', `${op.capability}.invented`)).toBe(false);
    }
    expect(can('SUPPORT', 'admin.email.read')).toBe(false);
    expect(can('SECURITY_REVIEWER', 'admin.moderation.content.read')).toBe(true);
    expect(can('BILLING_MANAGER', 'admin.analytics.product.read')).toBe(false);
    expect(can('BILLING_MANAGER', 'admin.analytics.financial.read')).toBe(true);
  });
  it('localizes every screen limit and server field/enum vocabulary', () => {
    for (const binding of Object.values(SCREEN_BINDINGS))
      if (binding.notice) expect(INTEGRATION_FA[binding.notice], binding.notice).toBeTruthy();
    const missing = new Set<string>();
    const walk = (value: unknown) => {
      if (!value || typeof value !== 'object') return;
      const record = value as Record<string, unknown>;
      const add = (s: string) => untranslatedContractWords(s).forEach((word) => missing.add(word));
      if (record.properties) Object.keys(record.properties).forEach(add);
      if (Array.isArray(record.enum)) record.enum.filter((v): v is string => typeof v === 'string').forEach(add);
      if (typeof record.const === 'string') add(record.const);
      Object.values(record).forEach((v) => (Array.isArray(v) ? v.forEach(walk) : walk(v)));
    };
    for (const op of OPERATIONS) {
      walk(op.body);
      walk(op.response);
      for (const p of op.parameters) {
        untranslatedContractWords(p.name).forEach((w) => missing.add(w));
        walk(p.schema);
      }
    }
    expect([...missing].sort()).toEqual([]);
  });
  it('retains exact amounts beyond the Number safe range and separates currencies', () => {
    expect(formatMinorUnits('900719925474099312', 'USD', 'en')).toBe('USD 9,007,199,254,740,993.12');
    expect(formatMinorUnits('-1234', 'USD', 'en')).toBe('USD −12.34');
    expect(formatMinorUnits('1234', 'IRR', 'en')).toBe('IRR 1,234');
    expect(formatMinorUnits('1234', 'USD', 'fa')).toContain('۱۲');
  });
  it('never changes suppressed or unknown values into zero', () => {
    render(
      <PrefsProvider>
        <ServerResult data={{ suppressed: true, report: null }} />
      </PrefsProvider>,
    );
    expect(screen.getByText('Suppressed by the server privacy policy')).toBeTruthy();
    expect(screen.getByText('UNKNOWN')).toBeTruthy();
    expect(screen.queryByText('0')).toBeNull();
  });
});

describe('workflow identity and schema fences', () => {
  it.each(OPERATIONS.filter((op) => op.body && !op.path.includes('/auth/')).map((op) => [op.id, op] as const))(
    'renders the approved structured fields for %s',
    (_id, op) => {
      const { container } = render(
        <PrefsProvider>
          <ContractFields schema={op.body!} value={initialValue(op.body!)} onChange={() => undefined} />
        </PrefsProvider>,
      );
      expect(container.querySelector('input,textarea,select,fieldset')).toBeTruthy();
      expect(screen.queryByText('The value exceeds the supported nesting depth.')).toBeNull();
    },
  );
  it('rejects unsafe numeric amounts, unknown input fields and incorrect retry variants', () => {
    const op = operationFor('POST', 'system-emails/{id}/retry');
    expect(requestIssues(op, { path: { id: targetId }, body: { action: 'RETRY_NOTICE', attempts: 1, reason: 'Reviewed' } })).toEqual([]);
    expect(
      requestIssues(op, { path: { id: targetId }, body: { action: 'RETRY_NOTICE', revision: 7, reason: 'Reviewed' } }).length,
    ).toBeGreaterThan(0);
    expect(
      requestIssues(op, { path: { id: targetId }, body: { action: 'RECOVERY', revision: 7, reason: 'Reviewed', token: 'forbidden' } })
        .length,
    ).toBeGreaterThan(0);
    const schema = operationFor('POST', 'commerce/payments/{id}/refund').body!;
    expect(schemaIssues(schema, { amount: 100, reference: 'external-ref', reason: 'Reviewed' }).length).toBeGreaterThan(0);
    expect(schemaIssues(schema, { amount: '900719925474099312', reference: 'external-ref', reason: 'Reviewed' })).toEqual([]);
  });
  it('does not send undeclared category filters for shared configuration lists', () => {
    const op = operationFor('GET', 'configuration/definitions');
    const input = routeInput(op, {}, SCREEN_BINDINGS['/feature-flags']);
    expect(input.query).not.toHaveProperty('category');
    expect(requestIssues(op, input)).toEqual([]);
  });
  it('carries a customer ID only into customer workflows, and preserves invoice revision separately', () => {
    const source = operationFor('GET', 'commerce/customers');
    const invoice = operationFor('POST', 'commerce/invoices/{id}/issue');
    const selection = { op: source, record: { id: targetId, revision: 4 }, resource: 'customers' };
    const input = carryServerValues(invoice, routeInput(invoice, {}, SCREEN_BINDINGS['/billing/invoices/[invoiceId]']), selection);
    expect(input.path).not.toHaveProperty('id');
    expect(input.body).not.toHaveProperty('revision');
    const list = operationFor('GET', 'commerce/customers/{id}/invoices');
    expect(carryServerValues(list, routeInput(list, {}, SCREEN_BINDINGS['/billing/invoices']), selection).path).toEqual({ id: targetId });
  });
  it('retains draft identity and fingerprint when creating independent publication approval', () => {
    const preview = operationFor('POST', 'configuration/drafts/{id}/preview');
    const approval = operationFor('POST', 'security/approvals');
    const input = carryServerValues(approval, routeInput(approval, {}, SCREEN_BINDINGS['/feature-flags']), {
      op: preview,
      record: { draft: { id: targetId, definitionId: userId, expectedRevision: 4 }, impact: { fingerprint: 'a'.repeat(64) } },
      resource: 'drafts',
    });
    expect(input.body).toMatchObject({ action: 'CONFIG_PUBLICATION', targetId, fingerprint: 'a'.repeat(64) });
    expect(input.body).not.toHaveProperty('identityVerified');
  });
  it('distinguishes queue job IDs, durable control IDs, and preview IDs', () => {
    expect(resultResource(operationFor('POST', 'operations/jobs/run'))).toBe('job-controls');
    expect(resultResource(operationFor('POST', 'privacy/retention/preview'))).toBe('changes');
    expect(shouldPoll({ items: [{ state: 'created' }] })).toBe(true);
    expect(shouldPoll({ state: 'READY', content: null })).toBe(false);
  });
  it('requires explicit acknowledgement even when the contract requires true', () => {
    expect(initialValue({ type: 'boolean', const: true })).toBe(false);
    let value: unknown;
    render(
      <PrefsProvider>
        <ContractFields
          schema={{ type: 'boolean', const: true }}
          value={false}
          name="acknowledge"
          onChange={(next) => {
            value = next;
          }}
        />
      </PrefsProvider>,
    );
    fireEvent.click(screen.getByRole('checkbox'));
    expect(value).toBe(true);
  });
  it('does not offer self-approval as an enabled command', async () => {
    const op = operationFor('POST', 'security/approvals/{id}/approve');
    renderPage(
      <OperationDialog
        op={op}
        binding={SCREEN_BINDINGS['/security/approvals']}
        params={{}}
        selection={{
          op: operationFor('GET', 'security/approvals/{id}'),
          resource: 'approvals',
          record: { id: targetId, requesterAdminId: adminId },
        }}
        onClose={() => undefined}
      />,
      { routePath: '/security/approvals', transport: authed },
    );
    await waitFor(() => expect((screen.getByRole('button', { name: 'Confirm' }) as HTMLButtonElement).disabled).toBe(true));
    expect(await screen.findByText('You created this request. A different operator must review it.')).toBeTruthy();
  });
  it('does not activate commercial enforcement from this integration', () => {
    const op = operationFor('POST', 'commerce/policy');
    expect(requestIssues(op, { body: { enforcement: true } }).some((issue) => issue.path === 'body.enforcement')).toBe(true);
  });
});

describe('credentialed Live transport, without a backend connection', () => {
  it('drops an old in-flight response after logout or identity replacement', async () => {
    let complete!: (response: Response) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            complete = resolve;
          }),
      ),
    );
    const pending = requestJson('platformAdminManagement_get_system_emails', {});
    emitRealmReset();
    complete(json({ items: [], nextCursor: null }));
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });
  it('sends exact encoded identifiers, credentials, request IDs and the original idempotency key', async () => {
    const fetcher = vi.fn<(request: Request) => Promise<Response>>(async () =>
      json({ action: 'RESEND_VERIFICATION', queuedDeliveryId: targetId }),
    );
    vi.stubGlobal('fetch', fetcher);
    const input = { path: { id: userId }, body: { revision: 7, reason: 'Owner requested verification' } };
    const result = await requestJson('platformAdminManagement_post_users__id_resend_verification', input, {
      idempotencyKey: 'stable-intent-key',
    });
    const request = fetcher.mock.calls[0][0] as unknown as Request;
    expect(request.url).toContain(`/admin/users/${userId}/resend-verification`);
    expect(request.credentials).toBe('include');
    expect(request.cache).toBe('no-store');
    expect(request.redirect).toBe('error');
    expect(request.headers.get('idempotency-key')).toBe('stable-intent-key');
    expect(request.headers.get('x-request-id')).toMatch(/^[a-f0-9-]{36}$/);
    expect(request.headers.get('x-correlation-id')).toBe(request.headers.get('x-request-id'));
    expect(JSON.parse(await request.text())).toEqual(input.body);
    expect(result).toEqual({ action: 'RESEND_VERIFICATION', queuedDeliveryId: targetId });
  });
  it('does not retry a conflicting mutation or invent a success', async () => {
    const fetcher = vi.fn(async () => json({ error: { code: 'CONFLICT', requestId: 'safe-request' } }, 409));
    vi.stubGlobal('fetch', fetcher);
    await expect(
      requestJson(
        'platformAdminManagement_post_users__id_resend_verification',
        { path: { id: userId }, body: { revision: 7, reason: 'Reviewed resend' } },
        { idempotencyKey: 'stable-key' },
      ),
    ).rejects.toMatchObject({ kind: 'conflict', requestId: 'safe-request' });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('honors Retry-After across manual retries without automatic mutation replay', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn(async () => json({ error: { code: 'RATE_LIMITED' } }, 429, { 'retry-after': '10' }));
    vi.stubGlobal('fetch', fetcher);
    const run = () =>
      requestJson(
        'platformAdminManagement_post_users__id_resend_verification',
        { path: { id: userId }, body: { revision: 7, reason: 'Reviewed resend' } },
        { idempotencyKey: 'same-intent' },
      );
    await expect(run()).rejects.toMatchObject({ kind: 'rate_limited', retryAfter: 10 });
    await expect(run()).rejects.toMatchObject({ kind: 'rate_limited' });
    expect(fetcher).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10_001);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await expect(run()).rejects.toMatchObject({ kind: 'rate_limited' });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('rejects a malformed successful response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ success: true })),
    );
    await expect(requestJson('platformAdminManagement_get_system_emails', {})).rejects.toMatchObject({ kind: 'server' });
  });
  it('streams binary attachments without parsing JSON and sanitizes filenames', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response('private bytes', {
            headers: { 'content-type': 'application/octet-stream', 'content-disposition': 'attachment; filename="../../unsafe.html"' },
          }),
      ),
    );
    const op = operationFor('GET', 'support/tickets/{id}/evidence');
    const result = (await submitOperation(op, { path: { id: targetId }, query: { evidenceId: userId } })) as {
      blob: Blob;
      filename: string;
    };
    expect(result.blob).toBeInstanceOf(Blob);
    expect(result.filename).not.toContain('/');
    expect(downloadName("attachment; filename*=UTF-8''report%20data.csv")).toBe('report data.csv');
  });
});

describe('system email logs and authoritative maintenance', () => {
  it('uses the scoped owner-membership shortcut and does not forward unsupported per-user filters', async () => {
    const account = { ...mockDb().users[0], id: userId };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (request: Request) =>
        new URL(request.url).pathname.endsWith('/memberships') ? json({ items: [], nextCursor: null }) : json(account),
      ),
    );
    renderPage(<UserDetailPage />, { routePath: '/users/[userId]', params: { userId }, transport: authed });
    const link = await screen.findByRole('link', { name: 'Owned Workspaces' });
    expect(link.getAttribute('href')).toBe(`/memberships?user=${userId}&role=OWNER&status=ACTIVE`);
    expect(screen.queryByRole('link', { name: 'Support tickets' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Subscriptions (as recipient)' })).toBeNull();
    expect(screen.getByText(/Some per-user relationship shortcuts are unavailable/)).toBeTruthy();
  });
  it('shows SMTP acceptance and unknown evidence, and retries only the returned action with the current account revision', async () => {
    const user = userEvent.setup();
    const account = { ...mockDb().users[0], id: userId, emailVerified: false, revision: 7 };
    const requests: Request[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (request: Request) => {
        requests.push(request);
        const url = new URL(request.url);
        if (url.pathname.endsWith('/retry')) return json({ action: 'RESEND_VERIFICATION', queuedDeliveryId: targetId });
        if (url.pathname.includes('/users/')) return json(account);
        if (url.pathname.endsWith('/system-emails')) return json({ items: [email], nextCursor: null });
        return json(email);
      }),
    );
    renderPage(<SystemEmailLogs />, { routePath: '/communications/deliveries', transport: authed });
    await screen.findAllByText('recipient@example.test');
    expect(screen.getByText(/SMTP acceptance does not confirm inbox delivery/)).toBeTruthy();
    expect(screen.getAllByText('UNKNOWN').length).toBeGreaterThan(0);
    await user.click(screen.getAllByRole('button', { name: 'Open' })[0]);
    const drawer = await screen.findByRole('dialog');
    await waitFor(() =>
      expect((within(drawer).getByRole('button', { name: 'Resend verification' }) as HTMLButtonElement).disabled).toBe(false),
    );
    expect(within(drawer).queryByRole('button', { name: 'Retry notice' })).toBeNull();
    await user.click(within(drawer).getByRole('button', { name: 'Resend verification' }));
    const dialogs = screen.getAllByRole('dialog');
    const confirm = dialogs.at(-1)!;
    await user.type(within(confirm).getByRole('textbox', { name: /Reason/ }), 'Owner requested another email');
    await user.click(within(confirm).getByRole('button', { name: 'Queue email' }));
    await waitFor(() => expect(requests.some((r) => r.url.endsWith('/retry'))).toBe(true));
    const request = requests.find((r) => r.url.endsWith('/retry'))!;
    expect(JSON.parse(await request.text())).toEqual({
      action: 'RESEND_VERIFICATION',
      revision: 7,
      reason: 'Owner requested another email',
    });
    expect(request.headers.get('idempotency-key')).toBeTruthy();
  });
  it('retains server maintenance modes after ETA and treats future/scoped fences as notices', () => {
    const item: MaintenanceStatus['items'][number] = {
      versionId: targetId,
      active: true,
      startsAt: '2026-11-20T00:00:00Z',
      countdownToStartSeconds: 0,
      mode: 'FULL',
      bindings: [],
      messages: { en: 'Maintenance' },
      defaultLocale: 'en',
      estimatedEndAt: '2026-11-21T00:00:00Z',
      countdownSeconds: 0,
      overrunning: true,
      progress: 100,
      status: '',
      lastUpdatedAt: '2026-11-20T00:00:00Z',
    };
    const status: MaintenanceStatus = {
      available: true,
      source: 'DATABASE',
      generation: '1',
      observedAt: '2026-11-27T00:00:00Z',
      items: [item],
    };
    expect(maintenanceMode(status)).toBe('full');
    expect(maintenanceMode({ ...status, items: [{ ...item, active: false }] })).toBe('notice');
    expect(maintenanceMode({ ...status, items: [] })).toBe('off');
  });
});

describe('Live catalog regression: fields named description', () => {
  it('keeps every declared required property in closed runtime schemas', () => {
    const missing: string[] = [];
    const walk = (value: unknown, path: string) => {
      if (!value || typeof value !== 'object') return;
      if (Array.isArray(value)) {
        value.forEach((item, index) => walk(item, path + '.' + index));
        return;
      }
      const schema = value as { properties?: Record<string, unknown>; required?: string[]; [key: string]: unknown };
      if (schema.properties && schema.required)
        for (const key of schema.required) if (!Object.hasOwn(schema.properties, key)) missing.push(path + '.' + key);
      for (const [key, item] of Object.entries(schema)) walk(item, path + '.' + key);
    };
    for (const op of OPERATIONS) {
      walk(op.body, op.id + '.body');
      walk(op.response, op.id + '.response');
    }
    expect(missing).toEqual([]);
  });

  it('accepts actual workspace profile descriptions and keeps their declared type', () => {
    const profile = operationFor('GET', 'workspaces/{id}').response!.properties!.profile!;
    expect(schemaIssues(profile, { title: '[QA] Workspace', description: null, revision: 1 })).toEqual([]);
    expect(schemaIssues(profile, { title: '[QA] Workspace', description: 'Live profile', revision: 1 })).toEqual([]);
    expect(schemaIssues(profile, { title: '[QA] Workspace', description: 42, revision: 1 })).not.toEqual([]);
  });

  it('allows the published moderation and invoice description fields through request validation', () => {
    expect(
      requestIssues(operationFor('POST', 'moderation/reports'), {
        body: { category: 'QA', description: '[QA] Live verification', reason: '[QA] Regression coverage' },
      }),
    ).toEqual([]);
    expect(
      requestIssues(operationFor('POST', 'commerce/customers/{id}/invoices'), {
        path: { id: userId },
        body: {
          reason: '[QA] Regression coverage',
          subtotal: '100',
          description: '[QA] Invoice',
          promotionCodes: [],
          currency: 'USD',
          subscriptionId: null,
        },
      }),
    ).toEqual([]);
  });
});

describe('Live recovery boundary regression', () => {
  it.each([
    ['TEAM', true],
    ['COMPANY', true],
    ['ACCOUNT', false],
  ] as const)('applies the supported Admin recovery boundary for %s', async (kind, disabled) => {
    renderPage(
      <OperationDialog
        op={operationFor('POST', 'privacy/deletion-requests/{id}/recover')}
        binding={SCREEN_BINDINGS['/privacy/deletions']}
        params={{}}
        selection={{
          op: operationFor('GET', 'privacy/deletion-requests/{id}'),
          resource: 'deletion-requests',
          record: { id: targetId, kind, state: 'APPLIED' },
        }}
        onClose={() => undefined}
      />,
      { routePath: '/privacy/deletions', transport: authed },
    );
    await waitFor(() => expect((screen.getByRole('button', { name: 'Confirm' }) as HTMLButtonElement).disabled).toBe(disabled));
    if (disabled) expect(screen.getByText('Admin recovery is available only for Personal account deletion requests.')).toBeTruthy();
    else expect(screen.queryByText('Admin recovery is available only for Personal account deletion requests.')).toBeNull();
  });
});

describe('Live provider response regression', () => {
  it('parses authenticated Better Auth session arrays with the dedicated provider schema', async () => {
    const sessions = [
      { token: 'synthetic-session-token', id: targetId, createdAt: '2026-11-28T00:00:00.000Z', expiresAt: '2026-11-28T01:00:00.000Z' },
    ];
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(sessions)),
    );
    await expect(liveTransport.auth.listSessions()).resolves.toEqual(sessions);
  });
  it('still rejects provider session entries without the required token', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json([{ id: targetId }])),
    );
    await expect(liveTransport.auth.listSessions()).rejects.toMatchObject({ kind: 'server' });
  });
});
