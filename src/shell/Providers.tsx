'use client';

import { useState, type ReactNode } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import type { AdminTransport } from '@/api';
import { FlowProvider } from '@/components/admin/flow';
import { ToastProvider } from '@/components/admin/overlay';
import { AuthProvider } from '@/core/auth';
import { DataProvider, makeQueryClient } from '@/core/data';
import { PrefsProvider } from '@/core/prefs';

/** `transport`/`client` are injectable for component tests only. */
export function Providers({ children, transport, client: injectedClient }: { children: ReactNode; transport?: AdminTransport; client?: QueryClient }) {
  const [own] = useState(makeQueryClient);
  const client = injectedClient ?? own;
  return (
    <PrefsProvider>
      <DataProvider client={client} transport={transport}>
        <AuthProvider>
          <ToastProvider>
            <FlowProvider>{children}</FlowProvider>
          </ToastProvider>
        </AuthProvider>
      </DataProvider>
    </PrefsProvider>
  );
}
