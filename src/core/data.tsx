'use client';

import { QueryClient, QueryClientProvider, useQuery, type UseQueryOptions, type UseQueryResult } from '@tanstack/react-query';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode, type Dispatch, type SetStateAction } from 'react';
import { loadTransport, type AdminTransport } from '@/api';
import { asFailure, type ApiFailure } from '@/api/errors';

const TransportCtx = createContext<AdminTransport | null>(null);

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        refetchOnWindowFocus: false,
        // Bounded retry for reads only; never for auth/permission/validation/conflict failures.
        retry: (count, err) => {
          const f = asFailure(err);
          return count < 1 && (f.kind === 'network' || f.kind === 'server');
        },
      },
      // Mutations are never retried automatically.
      mutations: { retry: false },
    },
  });
}

export function DataProvider({ client, children, transport: injected }: { client: QueryClient; children: ReactNode; transport?: AdminTransport }) {
  const [loaded, setTransport] = useState<AdminTransport | null>(null);
  const transport = injected ?? loaded;
  useEffect(() => {
    if (injected) return;
    let alive = true;
    loadTransport().then((t) => alive && setTransport(t));
    return () => {
      alive = false;
    };
  }, [injected]);
  return (
    <QueryClientProvider client={client}>
      <TransportCtx.Provider value={transport}>{transport ? children : null}</TransportCtx.Provider>
    </QueryClientProvider>
  );
}

export function useTransport(): AdminTransport {
  const t = useContext(TransportCtx);
  if (!t) throw new Error('useTransport outside DataProvider');
  return t;
}

export function useMode(): 'live' | 'mock' {
  return useTransport().mode;
}

/** Unlock after the server delay; never resubmit a command automatically. */
export function useRateLimitReset(error: ApiFailure | null, setError: Dispatch<SetStateAction<ApiFailure | null>>) {
  useEffect(() => {
    if (error?.kind !== 'rate_limited') return;
    const timer = setTimeout(() => setError((current) => current === error ? null : current), (error.retryAfter ?? 30) * 1000);
    return () => clearTimeout(timer);
  }, [error, setError]);
}

/** Query whose errors are normalized ApiFailures. Keys are namespaced by the signed-in identity elsewhere (cache cleared on identity change). */
export function useAdminQuery<D>(
  key: readonly unknown[],
  fn: (signal: AbortSignal) => Promise<D>,
  opts?: Omit<UseQueryOptions<D, ApiFailure>, 'queryKey' | 'queryFn'>,
): UseQueryResult<D, ApiFailure> {
  return useQuery<D, ApiFailure>({
    queryKey: key,
    queryFn: async ({ signal }) => {
      try {
        return await fn(signal);
      } catch (e) {
        throw asFailure(e);
      }
    },
    ...opts,
  });
}

/** Preserved prototype fixture read. Disabled in Live; published workflows use generated contract requests. */
export function useProvisional<D>(key: string, params?: Record<string, unknown>): UseQueryResult<D, ApiFailure> {
  const tr = useTransport();
  return useAdminQuery<D>(['provisional', key, params ?? {}], (signal) => tr.provisional.read<D>(key, params, { signal }), {
    enabled: tr.mode === 'mock',
  });
}

/* ---------------- URL-synced filters (FilterBar) ---------------- */
export function useUrlQuery(): {
  q: Record<string, string>;
  set: (patch: Record<string, string | null | undefined>, opts?: { replace?: boolean }) => void;
  reset: (keep?: string[]) => void;
} {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const q = useMemo(() => Object.fromEntries(sp?.entries() ?? []), [sp]);
  const set = useCallback(
    (patch: Record<string, string | null | undefined>, opts?: { replace?: boolean }) => {
      const next = new URLSearchParams(sp?.toString() ?? '');
      for (const [k, v] of Object.entries(patch)) {
        if (v == null || v === '' || v === 'all') next.delete(k);
        else next.set(k, v);
      }
      const s = next.toString();
      const url = s ? `${pathname}?${s}` : pathname;
      if (opts?.replace) router.replace(url, { scroll: false });
      else router.push(url, { scroll: false });
    },
    [sp, router, pathname],
  );
  const reset = useCallback(
    (keep: string[] = []) => {
      const next = new URLSearchParams();
      for (const k of keep) {
        const v = sp?.get(k);
        if (v) next.set(k, v);
      }
      const s = next.toString();
      router.push(s ? `${pathname}?${s}` : pathname, { scroll: false });
    },
    [sp, router, pathname],
  );
  return { q, set, reset };
}
