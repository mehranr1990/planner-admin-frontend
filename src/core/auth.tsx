'use client';

import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { asFailure, type ApiFailure } from '@/api/errors';
import { emitRealmReset, onAuthEvent } from '@/api/events';
import type { AdminSession } from '@/api/types';
import { clearIdempotencyKeys } from '@/lib/idempotency';
import { isAdminRole, type AdminRole } from '@/lib/permissions';
import { useTransport } from './data';

/**
 * Admin session state. A password-only session (GET /admin/session → 403)
 * never reaches protected routes — only MFA enrollment. Any 401 clears all
 * cached data and shows the session-expired view; nothing is retried.
 */
export type AuthStatus = 'checking' | 'signed_out' | 'mfa_enroll' | 'authenticated' | 'expired' | 'unreachable';

export interface AuthValue {
  status: AuthStatus;
  session: (AdminSession & { role: AdminRole }) | null;
  /** Re-reads GET /admin/session. Returns the resulting status. */
  refresh: () => Promise<AuthStatus>;
  signOut: () => Promise<void>;
  /** Call with any failure; 401 transitions to `expired`. */
  report: (e: unknown) => void;
  lastError: ApiFailure | null;
}

const Ctx = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const tr = useTransport();
  const qc = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>('checking');
  const [session, setSession] = useState<AuthValue['session']>(null);
  const [lastError, setLastError] = useState<ApiFailure | null>(null);
  const identity = useRef<string | null>(null);

  const wipe = useCallback((resetRealm = true) => {
    qc.cancelQueries();
    qc.clear();
    clearIdempotencyKeys();
    if (resetRealm) emitRealmReset();
  }, [qc]);

  const refresh = useCallback(async (): Promise<AuthStatus> => {
    try {
      const s = await tr.auth.session();
      if (!isAdminRole(s.role)) throw new Error('Unknown role');
      const authority = `${s.id}:${s.role}`;
      if (identity.current && identity.current !== authority) wipe();
      identity.current = authority;
      setSession(s as AuthValue['session']);
      setLastError(null);
      setStatus('authenticated');
      return 'authenticated';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'signed_out';
      const f = asFailure(e);
      setLastError(f);
      setSession(null);
      const next: AuthStatus = f.kind === 'unauthorized' ? 'signed_out' : f.kind === 'forbidden' ? 'mfa_enroll' : f.kind === 'network' || f.kind === 'offline' || f.kind === 'maintenance' ? 'unreachable' : 'signed_out';
      if (next !== 'unreachable') {
        const hadIdentity = identity.current !== null;
        identity.current = null;
        wipe(hadIdentity);
      }
      setStatus(next);
      return next;
    }
  }, [tr, wipe]);

  const expire = useCallback(() => {
    setStatus((s) => (s === 'authenticated' ? 'expired' : s));
    setSession(null);
    identity.current = null;
    wipe();
  }, [wipe]);

  const report = useCallback(
    (e: unknown) => {
      if (asFailure(e).kind === 'unauthorized') expire();
    },
    [expire],
  );

  const signOut = useCallback(async () => {
    try {
      await tr.auth.signOut();
    } finally {
      identity.current = null;
      setSession(null);
      wipe();
      setStatus('signed_out');
    }
  }, [tr, wipe]);

  useEffect(() => {
    const id = setTimeout(() => void refresh(), 0);
    return () => clearTimeout(id);
  }, [refresh]);

  // Any 401 from the transport or a query → expired view.
  useEffect(() => onAuthEvent(() => expire()), [expire]);
  useEffect(() => {
    if (status !== 'authenticated') return;
    const check = () => { void refresh(); };
    const timer = setInterval(check, 60_000);
    window.addEventListener('focus', check);
    return () => { clearInterval(timer); window.removeEventListener('focus', check); };
  }, [status, refresh]);
  useEffect(
    () =>
      qc.getQueryCache().subscribe((ev) => {
        if (ev.type === 'updated' && ev.action.type === 'error' && asFailure(ev.action.error).kind === 'unauthorized') expire();
      }),
    [qc, expire],
  );

  // Session expiry from the server-supplied expiresAt.
  useEffect(() => {
    if (!session) return;
    const ms = new Date(session.expiresAt).getTime() - Date.now();
    const id = setTimeout(expire, Math.min(Math.max(ms, 0), 2 ** 31 - 1));
    return () => clearTimeout(id);
  }, [session, expire]);

  const value = useMemo<AuthValue>(() => ({ status, session, refresh, signOut, report, lastError }), [status, session, refresh, signOut, report, lastError]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}

export function useRole(): AdminRole | null {
  return useAuth().session?.role ?? null;
}
