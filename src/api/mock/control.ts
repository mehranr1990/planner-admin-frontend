/**
 * MOCK MODE ONLY. Lets a developer force the next mock response to fail so
 * every page state (403, 409, 422, 429, 500, 503, offline) can be exercised
 * against the real UI code paths.
 */
import { ApiFailure, type FailureKind } from '../errors';

export type MockOutcome = 'ok' | Exclude<FailureKind, 'not_connected' | 'network'>;

export const MOCK_OUTCOMES: Array<[MockOutcome, string]> = [
  ['ok', 'Normal (success)'],
  ['unauthorized', 'Session expired 401'],
  ['forbidden', 'Permission denied 403'],
  ['not_found', '404'],
  ['validation', 'Validation 422'],
  ['conflict', 'Revision conflict 409/412'],
  ['rate_limited', 'Rate-limited 429'],
  ['server', 'Server error 500'],
  ['maintenance', 'Maintenance 503 / restore'],
  ['offline', 'Offline / network'],
];

const STATUS: Record<Exclude<MockOutcome, 'ok'>, number> = {
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  validation: 422,
  conflict: 409,
  rate_limited: 429,
  server: 500,
  maintenance: 503,
  offline: 0,
};

let next: MockOutcome = 'ok';
let remaining = 0;
const listeners = new Set<() => void>();

export function getNextMockOutcome(): MockOutcome {
  return next;
}
/** Forces the next `times` mock responses to fail with `o` (default once). */
export function setNextMockOutcome(o: MockOutcome, times = 1): void {
  next = o;
  remaining = o === 'ok' ? 0 : times;
  listeners.forEach((l) => l());
}
export function onMockControl(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

let reqSeq = 0;
export function mockRequestId(): string {
  reqSeq++;
  return `00000000-0000-4000-8000-${String(reqSeq).padStart(12, '0')}`;
}

/** Consumes a forced outcome, if any, by throwing the matching failure. */
export function consumeForcedOutcome(): void {
  const o = next;
  if (o === 'ok') return;
  remaining--;
  if (remaining <= 0) setNextMockOutcome('ok');
  throw new ApiFailure({
    kind: o,
    status: STATUS[o] || undefined,
    code: o === 'validation' ? 'VALIDATION_ERROR' : o.toUpperCase(),
    message: `Mock ${o}`,
    requestId: mockRequestId(),
    retryAfter: o === 'rate_limited' ? 38 : undefined,
    details: o === 'validation' ? [{ path: 'reason', code: 'too_small' }, { path: 'expiresAt', code: 'invalid_date' }] : [],
  });
}
