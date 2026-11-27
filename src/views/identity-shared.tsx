'use client';
/**
 * Shared Identity (P1) helpers. The P1 contract returns only IDs for owners,
 * members and invitation recipients (gap G-17), so display names are resolved
 * with bounded, cached per-ID lookups (GET /users/{id}, GET /workspaces/{id}).
 */
import Link from 'next/link';
import type { AdminUser, AdminWorkspace } from '@/api/types';
import { Person, Tag, type TagTone } from '@/components/admin/primitives';
import { useAdminQuery, useTransport } from '@/core/data';
import { useRole } from '@/core/auth';
import { useI18n } from '@/core/prefs';
import { can } from '@/lib/permissions';

const LOOKUP = { staleTime: 5 * 60_000, retry: false } as const;

export function useUser(id: string | null | undefined) {
  const tr = useTransport();
  const role = useRole();
  return useAdminQuery<AdminUser>(['user', id], (signal) => tr.users.get(id!, { signal }), { ...LOOKUP, enabled: !!id && can(role, 'admin.users.read') });
}

export function useWorkspace(id: string | null | undefined) {
  const tr = useTransport();
  const role = useRole();
  return useAdminQuery<AdminWorkspace>(['workspace', id], (signal) => tr.workspaces.get(id!, { signal }), { ...LOOKUP, enabled: !!id && can(role, 'admin.workspaces.read') });
}

export function UserCell({ u }: { u: Pick<AdminUser, 'id' | 'name' | 'email'> }) {
  return <Person name={u.name} sub={u.email} href={`/users/${u.id}`} />;
}

/** Resolves a user ID to name/email; falls back to the ID when not permitted or not found. */
export function UserRef({ id }: { id: string | null | undefined }) {
  const q = useUser(id);
  if (!id) return <span className="sub">—</span>;
  if (q.data) return <UserCell u={q.data} />;
  return (
    <Link href={`/users/${id}`} className="idc">
      {id.slice(0, 8)}…
    </Link>
  );
}

export function wsTitle(w: Pick<AdminWorkspace, 'id' | 'profile'>): string {
  return w.profile?.title ?? w.id;
}

export function isCompanyOwnedTeam(w: Pick<AdminWorkspace, 'type' | 'parentScopeId'>): boolean {
  return w.type === 'TEAM' && !!w.parentScopeId;
}

export function WsTypeTag({ w }: { w: Pick<AdminWorkspace, 'type' | 'parentScopeId'> }) {
  if (isCompanyOwnedTeam(w)) return <Tag label="Team (Company-owned)" tone="ai" />;
  const label = w.type === 'COMPANY' ? 'Company' : w.type === 'TEAM' ? 'Team' : 'Personal';
  return <Tag label={label} tone={w.type === 'COMPANY' ? 'info' : ''} />;
}

export function WsCell({ w }: { w: AdminWorkspace }) {
  const { t } = useI18n();
  return (
    <span className="col">
      <Link href={`/workspaces/${w.id}`}>
        <b dir="auto">{wsTitle(w)}</b>
      </Link>
      <span className="sub">{isCompanyOwnedTeam(w) ? t('Logical Team of a Company') : t(w.type === 'COMPANY' ? 'Company' : w.type === 'TEAM' ? 'Team' : 'Personal')}</span>
    </span>
  );
}

export function WsRef({ id }: { id: string }) {
  const q = useWorkspace(id);
  if (q.data) return <WsCell w={q.data} />;
  return (
    <Link href={`/workspaces/${id}`} className="idc">
      {id.slice(0, 8)}…
    </Link>
  );
}

const ROLE_LABEL: Record<string, string> = {
  OWNER: 'Owner',
  ADMIN: 'Admin',
  MANAGER: 'Manager',
  LEAD: 'Lead',
  ORG_ADMIN: 'Org admin',
  DEPT_MANAGER: 'Department manager',
  TEAM_LEAD: 'Team lead',
  MEMBER: 'Member',
  VIEWER: 'Viewer',
};
export const roleLabel = (r: string | null | undefined) => (r ? ROLE_LABEL[r] ?? r : '—');

export function RoleTag({ role }: { role: string | null | undefined }) {
  const tone: TagTone = role === 'OWNER' ? 'ai' : role === 'ADMIN' || role === 'ORG_ADMIN' ? 'info' : '';
  return <Tag label={roleLabel(role)} tone={tone} />;
}

export function VerifiedTag({ ok, dot }: { ok: boolean; dot?: boolean }) {
  return ok ? <Tag label="Verified" tone="ok" dot={dot} /> : <Tag label="Unverified" tone="warn" dot={dot} />;
}
