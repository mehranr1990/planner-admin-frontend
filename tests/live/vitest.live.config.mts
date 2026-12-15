import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/**
 * Opt-in local live runner config. Refuses any API origin that is not loopback, so it can never
 * target a deployed environment. Not referenced by `npm test` or `npm run quality`.
 */
const origin = process.env.ADMIN_LIVE_API_ORIGIN ?? '';
const host = origin ? new URL(origin).hostname : '';
if (!['127.0.0.1', 'localhost', '[::1]'].includes(host))
  throw new Error('ADMIN_LIVE_API_ORIGIN must be a loopback URL of an isolated local backend (for example http://127.0.0.1:3010).');

export default defineConfig({
  root: fileURLToPath(new URL('../..', import.meta.url)),
  resolve: { alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) } },
  test: {
    environment: 'node',
    include: ['tests/live/*.live.ts'],
    testTimeout: 400000,
    hookTimeout: 120000,
    fileParallelism: false,
    env: { NEXT_PUBLIC_ADMIN_API_ORIGIN: origin },
  },
});
