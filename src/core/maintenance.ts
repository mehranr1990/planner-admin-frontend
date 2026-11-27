/**
 * Maintenance mode presentation state. Fed by the maintenance status source
 * (sanitized public Live status or an isolated development fixture), read by the shell
 * banner and by mutation buttons. Server enforcement remains authoritative.
 */
import { useSyncExternalStore } from 'react';

export type MaintenanceMode = 'off' | 'notice' | 'readonly' | 'full';

let mode: MaintenanceMode = 'off';
const listeners = new Set<() => void>();

export function setMaintenanceMode(m: MaintenanceMode): void {
  if (m === mode) return;
  mode = m;
  listeners.forEach((l) => l());
}

export function useMaintenanceMode(): MaintenanceMode {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => mode,
    () => 'off',
  );
}
