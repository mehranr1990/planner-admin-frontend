import { createElement, lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { useMode } from '@/core/data';
import { SCREEN_BINDINGS } from '@/api/screens';

/**
 * Route path → page component, lazily loaded per module so each module is a
 * separate chunk. Paths match src/routes/registry.ts exactly.
 */
type Loader = () => Promise<Record<string, unknown>>;
type Page = LazyExoticComponent<ComponentType>;
const LiveScreen = lazy(() => import('./live-screen').then((m) => ({ default: m.LiveScreen })));

function mod(loader: Loader, map: Record<string, string>): Record<string, Page> {
  const out: Record<string, Page> = {};
  for (const [path, name] of Object.entries(map)) out[path] = lazy(() => loader().then((m) => {
    const ExistingPage = m[name] as ComponentType;
    return { default: function IntegratedPage() {
      const mode = useMode();
      return mode === 'live' && SCREEN_BINDINGS[path] && !SCREEN_BINDINGS[path].dedicated ? createElement(LiveScreen) : createElement(ExistingPage);
    } };
  }));
  return out;
}

export const PAGES: Record<string, Page> = {
  ...mod(() => import('./auth'), {
    '/auth/sign-in': 'SignInPage',
    '/auth/mfa/enroll': 'EnrollPage',
    '/auth/mfa/challenge': 'ChallengePage',
    '/auth/recovery': 'RecoveryPage',
  }),
  ...mod(() => import('./account'), {
    '/account/profile': 'ProfilePage',
    '/account/sessions': 'SessionsPage',
    '/account/security': 'SecurityPage',
    '/admin-operators': 'OperatorsPage',
  }),
  ...mod(() => import('./dashboard'), { '/dashboard': 'DashboardPage' }),
  ...mod(() => import('./users'), {
    '/users': 'UsersPage',
    '/users/[userId]': 'UserDetailPage',
    '/users/bulk': 'UsersBulkPage',
  }),
  ...mod(() => import('./workspaces'), {
    '/workspaces': 'WorkspacesPage',
    '/workspaces/new': 'WorkspaceNewPage',
    '/workspaces/[workspaceRef]': 'WorkspaceDetailPage',
    '/workspaces/[workspaceRef]/transfer': 'WorkspaceTransferPage',
    '/workspaces/[workspaceRef]/members': 'WorkspaceMembersPage',
    '/workspaces/[workspaceRef]/invitations': 'WorkspaceInvitationsPage',
  }),
  ...mod(() => import('./memberships'), {
    '/memberships': 'MembershipsPage',
    '/memberships/invitations': 'MembershipInvitationsPage',
  }),
  ...mod(process.env.NODE_ENV === 'production' ? () => import('./live-screen') : () => import('./security'), {
    '/security': 'SecurityOverviewPage',
    '/security/sessions': 'SecuritySessionsPage',
    '/security/approvals': 'ApprovalsPage',
    '/security/admin-recovery': 'AdminRecoveryPage',
    '/security/alerts': 'SecurityAlertsPage',
  }),
  ...mod(process.env.NODE_ENV === 'production' ? () => import('./live-screen') : () => import('./audit'), {
    '/audit': 'AuditPage',
    '/audit/[eventId]': 'AuditEventPage',
    '/audit/retention': 'AuditRetentionPage',
  }),
  ...mod(process.env.NODE_ENV === 'production' ? () => import('./live-screen') : () => import('./privacy'), {
    '/privacy': 'PrivacyOverviewPage',
    '/privacy/requests': 'PrivacyRequestsPage',
    '/privacy/requests/[requestId]': 'PrivacyRequestPage',
    '/privacy/policies': 'PrivacyPoliciesPage',
    '/privacy/exports': 'PrivacyExportsPage',
    '/privacy/deletions': 'PrivacyDeletionsPage',
  }),
  ...mod(process.env.NODE_ENV === 'production' ? () => import('./live-screen') : () => import('./operations'), {
    '/operations/health': 'HealthPage',
    '/operations/health/incidents': 'IncidentsPage',
    '/operations/health/incidents/[id]': 'IncidentPage',
    '/operations/health/alerts': 'HealthAlertsPage',
    '/operations/jobs': 'JobsPage',
    '/operations/jobs/[jobId]': 'JobPage',
    '/operations/jobs/schedules': 'JobSchedulesPage',
    '/operations/jobs/retention': 'JobRetentionPage',
    '/operations/storage': 'StoragePage',
    '/operations/storage/quotas': 'StorageQuotasPage',
    '/operations/storage/cleanup': 'StorageCleanupPage',
    '/operations/storage/files': 'PrivateFilesPage',
    '/operations/backups': 'BackupsPage',
    '/operations/backups/[backupId]': 'BackupPage',
    '/operations/backups/schedules': 'BackupSchedulesPage',
    '/operations/backups/restore': 'RestorePage',
  }),
  ...mod(process.env.NODE_ENV === 'production' ? () => import('./live-screen') : () => import('./communications'), {
    '/communications': 'CommunicationsPage',
    '/communications/compose': 'ComposePage',
    '/communications/templates': 'TemplatesPage',
    '/communications/templates/[id]': 'TemplatePage',
    '/communications/deliveries': 'DeliveriesPage',
    '/communications/preferences': 'PreferencesPage',
    '/communications/campaigns/[id]': 'CampaignPage',
  }),
  ...mod(process.env.NODE_ENV === 'production' ? () => import('./live-screen') : () => import('./support'), {
    '/support': 'SupportQueuePage',
    '/support/[ticketId]': 'TicketPage',
    '/support/queues': 'SupportQueuesPage',
    '/support/reports': 'SupportReportsPage',
    '/moderation': 'ModerationQueuePage',
    '/moderation/[caseId]': 'ModerationCasePage',
    '/moderation/appeals': 'AppealsPage',
    '/moderation/policies': 'ModerationPoliciesPage',
  }),
  ...mod(() => import('./engagement-catalogs'), {
    '/support/categories': 'SupportCategoriesScreen',
    '/moderation/reasons': 'ModerationReasonsScreen',
  }),
  ...mod(process.env.NODE_ENV === 'production' ? () => import('./live-screen') : () => import('./commerce'), {
    '/plans': 'PlansPage',
    '/plans/new': 'PlanNewPage',
    '/plans/[planId]': 'PlanPage',
    '/plans/[planId]/prices': 'PlanPricesPage',
    '/plans/[planId]/versions': 'PlanVersionsPage',
    '/plans/add-ons': 'AddonsPage',
    '/plans/add-ons/[addOnId]': 'AddonPage',
    '/plans/features': 'FeaturesPage',
    '/plans/eligibility': 'EligibilityPage',
    '/subscriptions': 'SubscriptionsPage',
    '/subscriptions/grant': 'GrantPage',
    '/subscriptions/[subscriptionId]': 'SubscriptionPage',
    '/subscriptions/[subscriptionId]/change': 'SubscriptionChangePage',
    '/subscriptions/[subscriptionId]/overrides': 'SubscriptionOverridesPage',
    '/subscriptions/[subscriptionId]/history': 'SubscriptionHistoryPage',
    '/subscriptions/policies': 'SubscriptionPoliciesPage',
  }),
  ...mod(process.env.NODE_ENV === 'production' ? () => import('./live-screen') : () => import('./billing'), {
    '/billing': 'BillingPage',
    '/billing/invoices': 'InvoicesPage',
    '/billing/invoices/[invoiceId]': 'InvoicePage',
    '/billing/payments': 'PaymentsPage',
    '/billing/payments/[paymentId]': 'PaymentPage',
    '/billing/refunds': 'RefundsPage',
    '/billing/credits': 'CreditsPage',
    '/billing/promotions': 'PromotionsPage',
    '/billing/prices': 'BillingPricesPage',
    '/billing/reports': 'BillingReportsPage',
    '/billing/settings': 'BillingSettingsPage',
  }),
  ...mod(process.env.NODE_ENV === 'production' ? () => import('./live-screen') : () => import('./configuration'), {
    '/feature-flags': 'FlagsPage',
    '/feature-flags/[flagKey]': 'FlagPage',
    '/feature-flags/evaluator': 'EvaluatorPage',
    '/feature-flags/rollouts': 'RolloutsPage',
    '/configuration': 'ConfigurationPage',
    '/configuration/[key]': 'ConfigKeyPage',
    '/configuration/changes': 'ConfigChangesPage',
    '/settings': 'SettingsPage',
    '/settings/general': 'SettingsGeneralPage',
    '/settings/maintenance': 'MaintenancePage',
    '/settings/maintenance/history': 'MaintenanceHistoryPage',
    '/settings/changes': 'SettingsChangesPage',
  }),
  ...mod(process.env.NODE_ENV === 'production' ? () => import('./live-screen') : () => import('./analytics'), {
    '/analytics': 'AnalyticsPage',
    '/analytics/activity': 'ActivityPage',
    '/analytics/retention': 'RetentionPage',
    '/analytics/funnels': 'FunnelsPage',
    '/analytics/features': 'FeatureAdoptionPage',
    '/analytics/events': 'EventsPage',
    '/analytics/revenue': 'RevenueAnalysisPage',
    '/analytics/reports': 'AnalyticsReportsPage',
  }),
  ...mod(() => import('./system'), {
    '/_coverage': 'CoveragePage',
    '/_fallback': 'FallbackPage',
    '/_support': 'SupportHelpPage',
  }),
};
