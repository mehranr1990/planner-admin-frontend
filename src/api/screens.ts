import { operationFor, type Operation } from './contracts';

export interface ScreenBinding {
  reads: string[];
  actions: string[];
  notice?: string;
  category?: 'FLAG' | 'PRODUCT' | 'SETTING';
  section?: string;
  approvalAction?: string;
  /** The page runs its own typed adapter workflow in every data mode instead of the generic contract screen. */
  dedicated?: boolean;
}
const binding = (reads: string[] = [], actions: string[] = [], extra: Omit<ScreenBinding, 'reads' | 'actions'> = {}): ScreenBinding => ({
  reads,
  actions,
  ...extra,
});
const policies = (section: string) =>
  binding(['GET operations/policies'], ['POST operations/policies/preview', 'POST operations/policies/{id}/publish'], { section });
const engagement = (section: string) =>
  binding(['GET engagement/policies'], ['POST engagement/policies/{id}/preview', 'PATCH engagement/policies/{id}'], { section });
const approvals = binding(
  ['GET security/approvals/{id}'],
  [
    'POST security/approvals',
    'POST security/approvals/{id}/approve',
    'POST security/approvals/{id}/reject',
    'POST security/approvals/{id}/execute',
  ],
);
const deletion = binding(
  ['GET privacy/deletion-requests/{id}', 'GET privacy/deletion-requests/{id}/history'],
  [
    'POST privacy/deletion-requests',
    'POST privacy/deletion-requests/{id}/approve',
    'POST privacy/deletion-requests/{id}/execute',
    'POST privacy/deletion-requests/{id}/recover',
  ],
  { notice: 'Deletion requests are inspected by exact request ID. There is no combined export and deletion queue.' },
);
const retention = binding(
  ['GET privacy/retention', 'GET privacy/retention/changes/{id}'],
  [
    'POST privacy/retention/preview',
    'POST privacy/retention/changes/{id}/approve',
    'POST privacy/retention/changes/{id}/apply',
    'POST privacy/retention/expire',
  ],
);
const config = (category: ScreenBinding['category']) =>
  binding(
    [
      'GET configuration/catalog',
      'GET configuration/definitions',
      'GET configuration/definitions/{id}/history',
      'GET configuration/definitions/{id}/events',
      'GET configuration/definitions/{id}/effective',
      'GET configuration/drafts/{id}',
      'GET configuration/definitions/{id}/kill-release-preview',
    ],
    [
      'POST configuration/definitions',
      'POST configuration/definitions/{id}/drafts',
      'POST configuration/drafts/{id}/preview',
      'POST configuration/drafts/{id}/publish',
      'POST configuration/definitions/{id}/rollback',
      'POST configuration/definitions/{id}/kill',
      'POST security/approvals',
      'POST security/approvals/{id}/approve',
    ],
    { category },
  );
const productDefaults =
  'tasks.defaultPriority applies only when a new task omits a priority; existing tasks and explicit choices never change. uploads.maxBytes is enforced when an upload is admitted; existing larger files are counted in the preview impact but never removed. Disabling tasks or files stops new work only; reads and cleanup continue.';
const localeDefault =
  'platform.locale applies only to accounts whose language is still implicit. Explicit and historical account preferences are never overwritten.';
const customers = ['GET commerce/customers'];
const customerNotice =
  'Choose the exact commercial customer before loading subscriptions or financial records. Logical Team scopes remain separate from Company storage scopes.';
const subs = binding(
  [
    ...customers,
    'GET commerce/customers/{id}/subscriptions',
    'GET commerce/customers/{id}/entitlements',
    'GET commerce/subscriptions/{id}/terms',
    'GET commerce/customers/{id}/history',
  ],
  [
    'POST commerce/customers',
    'POST commerce/customers/{id}/subscriptions',
    'POST commerce/subscriptions/{id}/pause',
    'POST commerce/subscriptions/{id}/reactivate',
    'POST commerce/subscriptions/{id}/cancel',
    'POST commerce/subscriptions/{id}/change',
    'POST commerce/subscriptions/{id}/renew',
    'POST commerce/subscriptions/{id}/renewal-price',
  ],
  { notice: customerNotice },
);
const products = binding(
  ['GET commerce/products', 'GET commerce/products/{id}/versions', 'GET commerce/features', 'GET commerce/prices'],
  [
    'POST commerce/products',
    'POST commerce/products/{id}',
    'POST commerce/products/{id}/publish',
    'POST commerce/prices',
    'POST commerce/prices/{id}',
  ],
);
const queryAnalytics = binding(['GET analytics/catalog', 'GET analytics/definitions'], ['POST analytics/query', 'POST analytics/compare'], {
  notice: 'Suppressed values remain unavailable. Cohort thresholds, periods, coverage and freshness come from the server.',
});

/** Existing routes share owning contracts. These are screen bindings, never guessed endpoints. */
export const SCREEN_BINDINGS: Record<string, ScreenBinding> = {
  '/security': binding(
    ['GET security/alerts', 'GET security/policy', 'GET moderation/escalations'],
    ['POST moderation/escalations/{id}/read'],
  ),
  '/security/sessions': binding(
    ['GET security/users/{id}/sessions', 'GET security/admins/{id}/sessions'],
    [
      'POST security/users/{id}/revoke-sessions',
      'POST security/users/{id}/block-login',
      'POST security/users/{id}/unblock-login',
      'POST security/users/{id}/recovery',
      'POST security/admins/{id}/revoke-sessions',
      'POST security/admins/{id}/block-login',
    ],
  ),
  '/security/approvals': approvals,
  '/security/admin-recovery': {
    ...approvals,
    approvalAction: 'MFA_RECOVERY',
    notice:
      'MFA recovery requires independently reviewed identity evidence and a different authorized approver. The locked-out operator contacts an authorized operator.',
  },
  '/security/alerts': binding(
    ['GET security/alerts', 'GET security/policy'],
    ['POST security/approvals', 'POST security/approvals/{id}/approve', 'POST security/approvals/{id}/execute'],
    { notice: 'Security policy changes use the reviewed approval workflow. Independent prototype rule CRUD is unavailable.' },
  ),
  '/audit': binding(['GET audit'], ['GET audit/export']),
  '/audit/[eventId]': binding(['GET audit'], [], {
    notice: 'Inspect immutable events from the authorized category search. The backend does not expose an event-by-ID operation.',
  }),
  '/audit/retention': retention,
  '/privacy': retention,
  '/privacy/requests': deletion,
  '/privacy/requests/[requestId]': deletion,
  '/privacy/policies': {
    ...retention,
    notice:
      'Personal accounts follow the owner-approved policy supplied by the server. A deleted account is recoverable only during its deletion grace period; backup expiry is a separate limit and never restores an erased account.',
  },
  '/privacy/deletions': deletion,
  '/privacy/exports': binding([], [], {
    notice:
      'Personal portability exports belong to the ordinary account owner workflow. Admin-on-behalf exports and impersonation are unavailable.',
  }),
  '/operations/health': binding(['GET operations/health'], ['POST operations/health/check', 'POST operations/health/repair']),
  '/operations/health/incidents': binding(['GET operations/incidents'], ['POST operations/incidents/{id}/notes']),
  '/operations/health/incidents/[id]': binding(
    ['GET operations/incidents', 'GET operations/incidents/{id}/notes'],
    ['POST operations/incidents/{id}/notes'],
  ),
  '/operations/health/alerts': policies('HEALTH'),
  '/operations/jobs': binding(
    ['GET operations/jobs', 'GET operations/job-controls/{id}'],
    ['POST operations/jobs/run', 'POST operations/jobs/{id}/retry', 'POST operations/jobs/{id}/cancel'],
  ),
  '/operations/jobs/[jobId]': binding(
    ['GET operations/jobs', 'GET operations/job-controls/{id}'],
    ['POST operations/jobs/{id}/retry', 'POST operations/jobs/{id}/cancel'],
  ),
  '/operations/jobs/schedules': policies('JOBS'),
  '/operations/jobs/retention': policies('JOBS'),
  '/operations/storage': binding(['GET operations/storage/usage']),
  '/operations/storage/quotas': policies('STORAGE'),
  '/operations/storage/cleanup': binding([], ['POST operations/storage/cleanup/preview', 'POST operations/storage/cleanup/{id}/apply']),
  '/operations/storage/files': binding([], ['GET operations/storage/files/{id}/content'], {
    notice:
      'Private-file access requires one exact file and scope, a reason and recent MFA. Each attachment request is separately audited.',
  }),
  '/operations/backups': binding(['GET operations/backups', 'GET operations/backups/{id}'], ['POST operations/backups']),
  '/operations/backups/[backupId]': binding(['GET operations/backups/{id}']),
  '/operations/backups/schedules': policies('BACKUP'),
  '/operations/backups/restore': binding(
    ['GET operations/restores'],
    ['POST operations/restores', 'POST operations/restores/{id}/approve'],
    {
      notice:
        'A restore request and second approval do not execute a physical restore. Operator-controlled restore and verification remain required.',
    },
  ),
  '/communications': binding(['GET communications', 'GET system-emails'], ['POST communications/preview']),
  '/communications/compose': binding(
    ['GET communications/templates'],
    [
      'POST communications/preview',
      'POST communications/{id}/test',
      'POST communications/{id}/approve',
      'POST communications/{id}/send',
      'POST communications/{id}/cancel',
    ],
  ),
  '/communications/templates': binding(
    ['GET communications/templates'],
    ['POST communications/templates', 'POST communications/templates/{id}/approve', 'POST communications/templates/{id}/archive'],
  ),
  '/communications/templates/[id]': binding(
    ['GET communications/templates'],
    ['POST communications/templates', 'POST communications/templates/{id}/approve', 'POST communications/templates/{id}/archive'],
  ),
  '/communications/deliveries': binding(
    ['GET system-emails', 'GET system-emails/{id}', 'GET communications/{id}/targets'],
    ['POST system-emails/{id}/retry'],
  ),
  '/communications/preferences': engagement('COMMUNICATIONS'),
  '/communications/campaigns/[id]': binding(
    ['GET communications/{id}', 'GET communications/{id}/targets'],
    [
      'POST communications/{id}/test',
      'POST communications/{id}/approve',
      'POST communications/{id}/send',
      'POST communications/{id}/cancel',
    ],
  ),
  '/support': binding(
    ['GET support/tickets', 'GET support/notices'],
    ['POST support/tickets/{id}/assign', 'POST support/notices/{id}/read'],
  ),
  '/support/[ticketId]': binding(
    ['GET support/tickets/{id}'],
    [
      'POST support/tickets/{id}/replies',
      'POST support/tickets/{id}/assign',
      'POST support/tickets/{id}/state',
      'POST support/tickets/{id}/archive',
      'GET support/tickets/{id}/evidence',
    ],
    {
      notice:
        'Category shows the name captured when the ticket was filed; a catalog reference exists only for catalog-backed tickets. Evidence downloads only when the server marks it eligible after scanning.',
    },
  ),
  '/support/queues': {
    ...engagement('SUPPORT'),
    reads: ['GET support/queues', 'GET engagement/policies'],
    actions: ['POST support/queues', 'PATCH support/queues/{id}', ...engagement('SUPPORT').actions],
  },
  '/support/categories': binding(
    ['GET support/categories', 'GET support/queues'],
    ['POST support/categories', 'PATCH support/categories/{id}'],
    { dedicated: true },
  ),
  '/support/reports': binding([], [], {
    notice:
      'Independent aggregate support reports are outside the approved contract. Current ticket pages cannot establish platform-wide SLA or satisfaction totals.',
  }),
  '/moderation': binding(
    ['GET moderation/cases', 'GET moderation/escalations'],
    ['POST moderation/reports', 'POST moderation/escalations/{id}/read'],
  ),
  '/moderation/[caseId]': binding(
    ['GET moderation/cases/{id}'],
    [
      'GET moderation/cases/{id}/content',
      'GET moderation/cases/{id}/evidence',
      'POST moderation/cases/{id}/state',
      'POST moderation/cases/{id}/penalty',
    ],
    {
      notice:
        'Category shows the reason captured when the case was reported; a reason reference exists only for catalog-backed reports. Case metadata never grants content access; content and evidence use separately audited operations.',
    },
  ),
  '/moderation/appeals': binding(
    ['GET moderation/cases', 'GET moderation/cases/{id}'],
    ['POST moderation/cases/{id}/state', 'POST moderation/cases/{id}/penalty'],
    { notice: 'Appeals use case state and require a different authorized reviewer. Reported content remains case-bound.' },
  ),
  '/moderation/reasons': binding(['GET moderation/reasons'], ['POST moderation/reasons', 'PATCH moderation/reasons/{id}'], {
    dedicated: true,
  }),
  '/moderation/policies': engagement('MODERATION'),
  '/plans': products,
  '/plans/new': products,
  '/plans/[planId]': products,
  '/plans/[planId]/prices': products,
  '/plans/[planId]/versions': products,
  '/plans/add-ons': products,
  '/plans/add-ons/[addOnId]': products,
  '/plans/features': binding(['GET commerce/features'], ['POST commerce/features', 'POST commerce/features/{id}']),
  '/plans/eligibility': products,
  '/subscriptions': subs,
  '/subscriptions/grant': subs,
  '/subscriptions/[subscriptionId]': subs,
  '/subscriptions/[subscriptionId]/change': subs,
  '/subscriptions/[subscriptionId]/overrides': binding(
    [...customers, 'GET commerce/customers/{id}/overrides', 'GET commerce/customers/{id}/entitlements', 'GET commerce/features'],
    ['POST commerce/customers/{id}/overrides', 'POST commerce/overrides/{id}/revoke'],
    { notice: customerNotice },
  ),
  '/subscriptions/[subscriptionId]/history': binding(
    [...customers, 'GET commerce/customers/{id}/history', 'GET commerce/subscriptions/{id}/terms'],
    [],
    { notice: customerNotice },
  ),
  '/subscriptions/policies': binding(['GET commerce/policy'], ['POST commerce/policy']),
  '/billing': binding(['GET commerce/reports', ...customers], ['POST commerce/customers'], { notice: customerNotice }),
  '/billing/invoices': binding([...customers, 'GET commerce/customers/{id}/invoices'], ['POST commerce/customers/{id}/invoices'], {
    notice: customerNotice,
  }),
  '/billing/invoices/[invoiceId]': binding(
    [...customers, 'GET commerce/customers/{id}/invoices', 'GET commerce/customers/{id}/payments', 'GET commerce/customers/{id}/ledger'],
    [
      'POST commerce/invoices/{id}/issue',
      'POST commerce/invoices/{id}/void',
      'POST commerce/invoices/{id}/correct',
      'POST commerce/invoices/{id}/apply-credit',
      'POST commerce/invoices/{id}/write-off',
    ],
    { notice: customerNotice },
  ),
  '/billing/payments': binding(
    [...customers, 'GET commerce/customers/{id}/payments', 'GET commerce/methods'],
    ['POST commerce/customers/{id}/payments'],
    { notice: customerNotice },
  ),
  '/billing/payments/[paymentId]': binding(
    [...customers, 'GET commerce/customers/{id}/payments'],
    ['POST commerce/payments/{id}/verify', 'POST commerce/payments/{id}/refund'],
    { notice: customerNotice },
  ),
  '/billing/refunds': binding([...customers, 'GET commerce/customers/{id}/refunds'], ['POST commerce/payments/{id}/refund'], {
    notice: customerNotice,
  }),
  '/billing/credits': binding(
    [...customers, 'GET commerce/customers/{id}/credit', 'GET commerce/customers/{id}/ledger'],
    ['POST commerce/invoices/{id}/apply-credit', 'POST commerce/customers/{id}/financial-grants'],
    { notice: customerNotice },
  ),
  '/billing/promotions': binding(['GET commerce/promotions'], ['POST commerce/promotions', 'POST commerce/promotions/{id}']),
  '/billing/prices': binding(
    ['GET commerce/prices', 'GET commerce/products', 'GET commerce/products/{id}/versions'],
    ['POST commerce/prices', 'POST commerce/prices/{id}', 'POST commerce/subscriptions/{id}/renewal-price'],
  ),
  '/billing/reports': binding(['GET commerce/reports']),
  '/billing/settings': binding(
    ['GET commerce/policy', 'GET commerce/methods'],
    ['POST commerce/policy', 'POST commerce/methods', 'POST commerce/methods/{id}'],
  ),
  '/feature-flags': config('FLAG'),
  '/feature-flags/[flagKey]': config('FLAG'),
  '/feature-flags/evaluator': binding(['GET configuration/definitions', 'GET configuration/definitions/{id}/effective'], [], {
    category: 'FLAG',
  }),
  '/feature-flags/rollouts': config('FLAG'),
  '/configuration': { ...config('PRODUCT'), notice: productDefaults },
  '/configuration/[key]': { ...config('PRODUCT'), notice: productDefaults },
  '/configuration/changes': config('PRODUCT'),
  '/settings': { ...config('SETTING'), notice: localeDefault },
  '/settings/general': { ...config('SETTING'), notice: localeDefault },
  '/settings/maintenance': {
    ...config('SETTING'),
    reads: [...config('SETTING').reads, 'GET configuration/versions/{id}/readiness', 'GET configuration/versions/{id}/reopen-schedule'],
    actions: [...config('SETTING').actions, 'POST configuration/versions/{id}/reopen', 'POST configuration/versions/{id}/schedule-reopen'],
    notice:
      'Maintenance countdowns are advisory. Reopening requires current readiness and an independent approval; countdown expiry never reopens the platform.',
  },
  '/settings/maintenance/history': config('SETTING'),
  '/settings/changes': config('SETTING'),
  '/analytics': queryAnalytics,
  '/analytics/activity': queryAnalytics,
  '/analytics/retention': queryAnalytics,
  '/analytics/funnels': { ...queryAnalytics, actions: [...queryAnalytics.actions, 'POST analytics/definitions'] },
  '/analytics/features': queryAnalytics,
  '/analytics/events': binding(
    ['GET analytics/catalog', 'GET analytics/definitions', 'GET analytics/policy'],
    ['POST analytics/definitions', 'POST analytics/policy/preview', 'POST analytics/policy'],
  ),
  '/analytics/revenue': binding([], ['POST analytics/financial'], {
    notice:
      'Financial reports separate currencies and retain exact minor-unit strings. Historical MRR and foreign-exchange totals are unavailable.',
  }),
  '/analytics/reports': binding(
    ['GET analytics/reports', 'GET analytics/reports/{id}'],
    ['POST analytics/reports', 'POST analytics/reports/{id}/cancel'],
  ),
};
export function screenOperations(binding: ScreenBinding): { reads: Operation[]; actions: Operation[] } {
  const resolve = (text: string) => {
    const [method, path] = text.split(' ');
    return operationFor(method, path);
  };
  return { reads: binding.reads.map(resolve), actions: binding.actions.map(resolve) };
}
