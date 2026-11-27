/**
 * Every failure is normalized to one ApiFailure so pages can render the
 * state matrix (spec §1.4): 401, 403, 404, 409/412, 400/422, 429, 503, 5xx,
 * network/offline and "not connected" (operation not in the approved contract).
 */
export type FailureKind =
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'validation'
  | 'rate_limited'
  | 'maintenance'
  | 'server'
  | 'network'
  | 'offline'
  | 'not_connected';

export interface FieldIssue {
  path: string;
  code: string;
}

export class ApiFailure extends Error {
  readonly kind: FailureKind;
  readonly status?: number;
  readonly code?: string;
  readonly requestId?: string;
  readonly details: FieldIssue[];
  /** Seconds, from Retry-After. */
  readonly retryAfter?: number;
  /** Operation identifier for not_connected failures. */
  readonly operation?: string;

  constructor(init: {
    kind: FailureKind;
    message?: string;
    status?: number;
    code?: string;
    requestId?: string;
    details?: FieldIssue[];
    retryAfter?: number;
    operation?: string;
  }) {
    super(init.message ?? init.kind);
    this.name = 'ApiFailure';
    this.kind = init.kind;
    this.status = init.status;
    this.code = init.code;
    this.requestId = init.requestId;
    this.details = init.details ?? [];
    this.retryAfter = init.retryAfter;
    this.operation = init.operation;
  }
}

export function kindForStatus(status: number, code?: string): FailureKind {
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 409 || status === 412) return 'conflict';
  if (status === 422) return 'validation';
  if (status === 400) return 'validation';
  if (status === 429) return 'rate_limited';
  if (status === 503 || code === 'SERVICE_UNAVAILABLE') return 'maintenance';
  return 'server';
}

interface ErrorEnvelope {
  error?: { code?: unknown; message?: unknown; details?: unknown; requestId?: unknown };
}

export function parseRetryAfter(v: string | null | undefined): number | undefined {
  if (!v) return undefined;
  const n = Number(v);
  if (Number.isFinite(n) && n >= 0) return Math.ceil(n);
  const at = Date.parse(v);
  return Number.isNaN(at) ? undefined : Math.max(0, Math.ceil((at - Date.now()) / 1000));
}

export function failureFromResponse(status: number, body: unknown, headers?: Headers): ApiFailure {
  const env = (body && typeof body === 'object' ? body : {}) as ErrorEnvelope;
  const e = env.error ?? {};
  const code = typeof e.code === 'string' ? e.code : undefined;
  const details = Array.isArray(e.details)
    ? e.details
        .filter((d): d is { path: unknown; code: unknown } => !!d && typeof d === 'object')
        .map((d) => ({ path: String(d.path ?? ''), code: String(d.code ?? '') }))
    : [];
  return new ApiFailure({
    kind: kindForStatus(status, code),
    status,
    code,
    message: typeof e.message === 'string' ? e.message : `HTTP ${status}`,
    requestId: typeof e.requestId === 'string' ? e.requestId : headers?.get('x-request-id') ?? undefined,
    details,
    retryAfter: parseRetryAfter(headers?.get('retry-after') ?? headers?.get('x-retry-after')),
  });
}

export function networkFailure(err: unknown): ApiFailure {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  return new ApiFailure({
    kind: offline ? 'offline' : 'network',
    message: err instanceof Error ? err.message : 'Network error',
  });
}

export function notConnected(operation: string): ApiFailure {
  return new ApiFailure({ kind: 'not_connected', operation, message: `Operation not in approved contract: ${operation}` });
}

export function isFailure(e: unknown): e is ApiFailure {
  return e instanceof ApiFailure;
}

export function asFailure(e: unknown): ApiFailure {
  return isFailure(e) ? e : new ApiFailure({ kind: 'server', message: e instanceof Error ? e.message : String(e) });
}
