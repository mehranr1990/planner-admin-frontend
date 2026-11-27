import { DATA_MODE } from './config';
import { liveTransport } from './live';
import type { AdminTransport } from './transport';

/**
 * Resolves the transport for the configured data mode. In production builds
 * `process.env.NODE_ENV === 'production'` is inlined, so the mock branch and
 * its synthetic data are removed from the bundle entirely. There is no silent
 * fallback: Live never uses mock data.
 */
export async function loadTransport(): Promise<AdminTransport> {
  if (process.env.NODE_ENV !== 'production' && DATA_MODE === 'mock') {
    const m = await import('./mock/transport');
    await import('./mock/fixtures/all');
    return m.mockTransport;
  }
  return liveTransport;
}

export type { AdminTransport } from './transport';
