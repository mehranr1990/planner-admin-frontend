'use client';

import { useSyncExternalStore } from 'react';
import { AdminApp } from './AdminApp';
import { Providers } from './Providers';

/**
 * The admin is entirely client-rendered behind the auth gate: the server
 * emits only an empty shell (no protected data, no session-dependent markup),
 * which also avoids hydration mismatches from per-viewer preferences.
 */
const noop = () => () => undefined;

export function ClientRoot() {
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  if (!mounted) return null;
  return (
    <Providers>
      <AdminApp />
    </Providers>
  );
}
