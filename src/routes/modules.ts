import type { ModuleKey } from './types';

export interface ModuleDef {
  n: string;
  label: string;
  icon: string;
  group: string;
  phase: string;
  home: string;
  tabs?: Array<[label: string, href: string]>;
  /** Read capability used for nav presentation. */
  perm: string;
}

/** Navigation, grouped per spec §1.1 (order and copy from the approved prototype). */
export const MODULES: Record<Exclude<ModuleKey, 'system'>, ModuleDef> = {
  dashboard: { n: '02', label: 'Dashboard', icon: 'home', group: 'Home', phase: 'P1', home: '/dashboard', perm: 'admin.dashboard.read' },
  users: { n: '03', label: 'Users', icon: 'users', group: 'Identity', phase: 'P1', home: '/users', perm: 'admin.users.read', tabs: [['Directory', '/users'], ['Bulk operations', '/users/bulk']] },
  workspaces: { n: '04', label: 'Workspaces', icon: 'layers', group: 'Identity', phase: 'P1', home: '/workspaces', perm: 'admin.workspaces.read', tabs: [['Directory', '/workspaces'], ['Create Team or Company', '/workspaces/new']] },
  memberships: { n: '05', label: 'Memberships', icon: 'branch', group: 'Identity', phase: 'P1', home: '/memberships', perm: 'admin.memberships.read', tabs: [['Memberships', '/memberships'], ['Invitations', '/memberships/invitations']] },
  security: { n: '06', label: 'Security', icon: 'shield', group: 'Security', phase: 'P2', home: '/security', perm: 'admin.security.read', tabs: [['Overview', '/security'], ['User sessions', '/security/sessions'], ['Approvals', '/security/approvals'], ['Admin recovery', '/security/admin-recovery'], ['Alert rules', '/security/alerts']] },
  audit: { n: '07', label: 'Audit', icon: 'list', group: 'Security', phase: 'P2', home: '/audit', perm: 'admin.audit.read', tabs: [['Events', '/audit'], ['Retention policy', '/audit/retention']] },
  privacy: { n: '08', label: 'Privacy & Retention', icon: 'lock', group: 'Security', phase: 'P2', home: '/privacy', perm: 'admin.privacy.retention.read', tabs: [['Overview', '/privacy'], ['Requests', '/privacy/requests'], ['Exports', '/privacy/exports'], ['Deletions', '/privacy/deletions'], ['Policies', '/privacy/policies']] },
  health: { n: '09', label: 'System Health', icon: 'server', group: 'Operations', phase: 'P3', home: '/operations/health', perm: 'admin.health.read', tabs: [['Service health', '/operations/health'], ['Incidents', '/operations/health/incidents'], ['Alert policies', '/operations/health/alerts']] },
  jobs: { n: '10', label: 'Jobs', icon: 'cpu', group: 'Operations', phase: 'P3', home: '/operations/jobs', perm: 'admin.jobs.read', tabs: [['Queue', '/operations/jobs'], ['Schedules', '/operations/jobs/schedules'], ['History retention', '/operations/jobs/retention']] },
  storage: { n: '11', label: 'Storage', icon: 'grid', group: 'Operations', phase: 'P3', home: '/operations/storage', perm: 'admin.storage.read', tabs: [['Overview', '/operations/storage'], ['Quotas', '/operations/storage/quotas'], ['Cleanup', '/operations/storage/cleanup'], ['Private-file access', '/operations/storage/files']] },
  backups: { n: '12', label: 'Backup & Restore', icon: 'download', group: 'Operations', phase: 'P3', home: '/operations/backups', perm: 'admin.backups.read', tabs: [['Inventory', '/operations/backups'], ['Schedules & retention', '/operations/backups/schedules'], ['Restore control', '/operations/backups/restore']] },
  communications: { n: '13', label: 'Email & Push', icon: 'mail', group: 'Communication', phase: 'P4', home: '/communications', perm: 'admin.communications.read', tabs: [['Overview', '/communications'], ['Compose', '/communications/compose'], ['Templates', '/communications/templates'], ['Deliveries', '/communications/deliveries'], ['Preferences', '/communications/preferences']] },
  support: { n: '14', label: 'Support', icon: 'chat', group: 'Communication', phase: 'P4', home: '/support', perm: 'admin.support.read', tabs: [['Ticket queue', '/support'], ['Queues & SLAs', '/support/queues'], ['Categories', '/support/categories'], ['Reports', '/support/reports']] },
  moderation: { n: '15', label: 'Moderation', icon: 'flag', group: 'Communication', phase: 'P4', home: '/moderation', perm: 'admin.moderation.read', tabs: [['Case queue', '/moderation'], ['Appeals', '/moderation/appeals'], ['Reasons', '/moderation/reasons'], ['Policies', '/moderation/policies']] },
  plans: { n: '16', label: 'Plans', icon: 'tag', group: 'Commerce', phase: 'P5', home: '/plans', perm: 'admin.plans.read', tabs: [['Catalog', '/plans'], ['Add-ons', '/plans/add-ons'], ['Features & quotas', '/plans/features'], ['Audiences', '/plans/eligibility']] },
  subscriptions: { n: '17', label: 'Subscriptions', icon: 'card', group: 'Commerce', phase: 'P5', home: '/subscriptions', perm: 'admin.subscriptions.read', tabs: [['Directory', '/subscriptions'], ['Manual grant', '/subscriptions/grant'], ['Renewal & grace policies', '/subscriptions/policies']] },
  billing: { n: '18', label: 'Billing', icon: 'dollar', group: 'Commerce', phase: 'P5', home: '/billing', perm: 'admin.billing.read', tabs: [['Overview', '/billing'], ['Invoices', '/billing/invoices'], ['Payments', '/billing/payments'], ['Refunds', '/billing/refunds'], ['Credits', '/billing/credits'], ['Promotions', '/billing/promotions'], ['Prices', '/billing/prices'], ['Reports', '/billing/reports'], ['Settings', '/billing/settings']] },
  flags: { n: '19', label: 'Feature Flags', icon: 'toggle', group: 'Configuration', phase: 'P6', home: '/feature-flags', perm: 'admin.configuration.read', tabs: [['Flags', '/feature-flags'], ['Evaluator', '/feature-flags/evaluator'], ['Rollouts', '/feature-flags/rollouts']] },
  config: { n: '20', label: 'Product Configuration', icon: 'code', group: 'Configuration', phase: 'P6', home: '/configuration', perm: 'admin.configuration.read', tabs: [['Catalog', '/configuration'], ['Change queue', '/configuration/changes']] },
  settings: { n: '21', label: 'Platform Settings', icon: 'gear', group: 'Configuration', phase: 'P6', home: '/settings', perm: 'admin.configuration.read', tabs: [['Categories', '/settings'], ['General', '/settings/general'], ['Maintenance', '/settings/maintenance'], ['Maintenance history', '/settings/maintenance/history'], ['Versions & approvals', '/settings/changes']] },
  analytics: { n: '22', label: 'Product Analytics', icon: 'chart', group: 'Insights', phase: 'P7', home: '/analytics', perm: 'admin.analytics.product.read', tabs: [['Overview', '/analytics'], ['Activity', '/analytics/activity'], ['Retention', '/analytics/retention'], ['Funnels', '/analytics/funnels'], ['Features', '/analytics/features'], ['Events & KPIs', '/analytics/events'], ['Revenue', '/analytics/revenue'], ['Reports', '/analytics/reports']] },
  operators: { n: '01', label: 'Admin operators', icon: 'key', group: 'Account', phase: 'P0', home: '/admin-operators', perm: 'admin.super' },
  account: { n: '01', label: 'My account', icon: 'users', group: 'Account', phase: 'P0', home: '/account/profile', perm: 'admin.session.read', tabs: [['Profile', '/account/profile'], ['Sessions', '/account/sessions'], ['Security', '/account/security']] },
};

export const NAV_GROUPS = ['Home', 'Identity', 'Security', 'Operations', 'Communication', 'Commerce', 'Configuration', 'Insights'];
