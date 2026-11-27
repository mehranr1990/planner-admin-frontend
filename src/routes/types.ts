/** Server-contract availability, per spec §1.4. */
export type Availability = 'impl' | 'partial' | 'contract' | 'na' | 'blocked';

export type ModuleKey =
  | 'dashboard' | 'users' | 'workspaces' | 'memberships'
  | 'security' | 'audit' | 'privacy'
  | 'health' | 'jobs' | 'storage' | 'backups'
  | 'communications' | 'support' | 'moderation'
  | 'plans' | 'subscriptions' | 'billing'
  | 'flags' | 'config' | 'settings' | 'analytics'
  | 'operators' | 'account' | 'system';

export interface RouteMeta {
  path: string;
  mod: ModuleKey;
  title: string;
  purpose?: string;
  av: Availability;
  /** Read capability for the page (presentation). Empty for public auth pages. */
  perm?: string;
  tabOf?: string;
  only?: 'SUPER_ADMIN';
  scope?: string;
  /** Rendered outside the authenticated shell. */
  auth?: boolean;
}

export interface MatchedRoute {
  meta: RouteMeta;
  params: Record<string, string>;
  path: string;
}
