/**
 * Data mode. Live is the default and the only mode in production builds.
 * Mock mode (deterministic synthetic data, no network) is available only in
 * development/test and must be requested explicitly.
 */
export type DataMode = 'live' | 'mock';

const requested = process.env.NEXT_PUBLIC_ADMIN_DATA_MODE;

export const DATA_MODE: DataMode =
  process.env.NODE_ENV !== 'production' && requested === 'mock' ? 'mock' : 'live';

export const IS_MOCK = DATA_MODE === 'mock';

/** Public API origin (no trailing slash). The browser talks to it directly with credentials. */
export const API_ORIGIN = (process.env.NEXT_PUBLIC_ADMIN_API_ORIGIN ?? 'http://localhost:3000').replace(/\/+$/, '');

export const ENVIRONMENT_LABEL = process.env.NEXT_PUBLIC_ADMIN_ENV_LABEL ?? (IS_MOCK ? 'Mock' : 'Local');
