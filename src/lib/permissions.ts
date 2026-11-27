import published from './role-permissions.json';

/** Presentation only. The backend checks current capability and exact target authority. */
export const ADMIN_ROLES = ['SUPER_ADMIN', 'SUPPORT', 'SECURITY_REVIEWER', 'BILLING_MANAGER'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];
export function isAdminRole(v: unknown): v is AdminRole {
  return typeof v === 'string' && (ADMIN_ROLES as readonly string[]).includes(v);
}
/** Generated from the final published reference, never a wildcard. */
export const ROLE_PERMISSIONS: Record<AdminRole, readonly string[]> = published;
export const BACKEND_PERMISSIONS = ROLE_PERMISSIONS.SUPER_ADMIN;
export function isBackendPermission(p: string): boolean {
  return BACKEND_PERMISSIONS.includes(p);
}
export function can(role: AdminRole | null | undefined, permission: string): boolean {
  return !!role && isAdminRole(role) && ROLE_PERMISSIONS[role].includes(permission);
}
export function canAll(role: AdminRole | null | undefined, permissions: string[]): boolean {
  return permissions.every((p) => can(role, p));
}
