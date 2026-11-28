import { API_ORIGIN } from './config';
import { ApiFailure, failureFromResponse, networkFailure } from './errors';
import { emitAuthEvent } from './events';
import { onRealmReset, realmGeneration } from './events';
import {
  CATALOG,
  OPERATIONS,
  parameterSchema,
  schemaIssues,
  type Operation,
  type OperationId,
  type RequestOf,
  type ResponseOf,
} from './contracts';
import type { paths as PublicPaths } from './public-schema';
export type MaintenanceStatus = PublicPaths['/api/v1/platform/maintenance']['get']['responses'][200]['content']['application/json'];

/** Shared network boundary for generated and existing clients. Credentials stay HttpOnly. */
const cooldowns = new Map<string, { until: number; failure: ApiFailure }>();
onRealmReset(() => cooldowns.clear());
export async function credentialedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const generation = realmGeneration();
  const request = new Request(input, init);
  const requestKey = `${request.method}:${new URL(request.url).pathname}`;
  const cooldown = cooldowns.get(requestKey);
  if (cooldown && cooldown.until > Date.now())
    throw new ApiFailure({ ...cooldown.failure, kind: 'rate_limited', retryAfter: Math.ceil((cooldown.until - Date.now()) / 1000) });
  cooldowns.delete(requestKey);
  const headers = new Headers(request.headers);
  if (!headers.has('X-Request-Id')) headers.set('X-Request-Id', crypto.randomUUID());
  if (!headers.has('X-Correlation-Id')) headers.set('X-Correlation-Id', headers.get('X-Request-Id')!);
  const response = await fetch(new Request(request, { credentials: 'include', cache: 'no-store', redirect: 'error', headers }));
  if (generation !== realmGeneration()) throw new DOMException('Admin realm changed', 'AbortError');
  if (response.status === 429) {
    const failure = failureFromResponse(
      429,
      await response
        .clone()
        .json()
        .catch(() => undefined),
      response.headers,
    );
    cooldowns.set(requestKey, { until: Date.now() + (failure.retryAfter ?? 30) * 1000, failure });
  }
  return response;
}
export interface FormRequest {
  path?: Record<string, unknown>;
  query?: Record<string, unknown>;
  body?: unknown;
}
export interface RequestOptions {
  signal?: AbortSignal;
  idempotencyKey?: string;
  requestId?: string;
}
export interface Download {
  blob: Blob;
  filename: string;
}
export function requestIssues(op: Operation, input: FormRequest) {
  const issues = [
    ...schemaIssues(parameterSchema(op, 'path'), input.path ?? {}, 'path'),
    ...schemaIssues(parameterSchema(op, 'query'), input.query ?? {}, 'query'),
    ...(op.body
      ? schemaIssues(op.body, input.body, 'body')
      : input.body !== undefined
        ? [{ path: 'body', code: 'Unsupported field' }]
        : []),
  ];
  const body = input.body as Record<string, unknown> | undefined;
  if (op.path === '/api/v1/admin/commerce/policy' && body?.enforcement === true)
    issues.push({ path: 'body.enforcement', code: 'Commercial activation is outside this integration.' });
  if (op.path === '/api/v1/admin/commerce/methods' && body?.kind === 'FUTURE_PROVIDER' && body?.active === true)
    issues.push({ path: 'body.active', code: 'Online payment integrations remain inactive.' });
  if (
    op.path === '/api/v1/admin/operations/storage/files/{id}/content' &&
    (typeof input.query?.reason !== 'string' || !input.query.reason.trim())
  )
    issues.push({ path: 'query.reason', code: 'Required' });
  return issues;
}
/** Safe filename only. Bytes are always offered as an attachment, never inline HTML. */
export function downloadName(disposition: string | null, fallback = 'admin-download'): string {
  const encoded = disposition?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  let name = disposition?.match(/filename="?([^";]+)"?/i)?.[1] ?? fallback;
  if (encoded) {
    try {
      name = decodeURIComponent(encoded);
    } catch {
      name = fallback;
    }
  }
  return (
    name
      .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, '_')
      .replace(/^\.+/, '')
      .slice(0, 180) || fallback
  );
}
export function saveDownload(file: Download) {
  const url = URL.createObjectURL(file.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.filename;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** All 212 operations are bounded by the generated catalog; no arbitrary URLs or retries. */
export async function submitOperation(op: Operation, input: FormRequest, options: RequestOptions = {}): Promise<unknown | Download> {
  const generation = realmGeneration();
  const approved = OPERATIONS.find((o) => o.id === op.id);
  if (!approved || approved.path !== op.path || approved.method !== op.method) throw new ApiFailure({ kind: 'not_connected' });
  const issues = requestIssues(approved, input);
  if (issues.length) throw new ApiFailure({ kind: 'validation', details: issues });
  const idem = approved.parameters.some((p) => p.in === 'header' && p.name.toLowerCase() === 'idempotency-key' && p.required);
  if (idem && !options.idempotencyKey)
    throw new ApiFailure({ kind: 'validation', details: [{ path: 'Idempotency-Key', code: 'Required' }] });
  let path = approved.path;
  for (const [key, value] of Object.entries(input.path ?? {})) path = path.replace(`{${key}}`, encodeURIComponent(String(value)));
  if (path.includes('{')) throw new ApiFailure({ kind: 'validation' });
  const url = new URL(`${API_ORIGIN}${path}`, typeof window === 'undefined' ? undefined : window.location.origin);
  for (const [key, value] of Object.entries(input.query ?? {}))
    if (value !== undefined) {
      if (Array.isArray(value)) value.forEach((v) => url.searchParams.append(key, String(v)));
      else url.searchParams.set(key, String(value));
    }
  const headers = new Headers();
  headers.set('Accept', approved.media || 'application/json');
  if (input.body !== undefined) headers.set('Content-Type', 'application/json');
  if (idem) headers.set('Idempotency-Key', options.idempotencyKey!);
  if (options.requestId) headers.set('X-Request-Id', options.requestId);
  let response: Response;
  try {
    response = await credentialedFetch(url, {
      method: approved.method,
      headers,
      body: input.body === undefined ? undefined : JSON.stringify(input.body),
      signal: options.signal,
    });
  } catch (e) {
    if (e instanceof ApiFailure) throw e;
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    throw networkFailure(e);
  }
  if (!response.ok) {
    const error: unknown = await response.json().catch(() => undefined);
    const failure = failureFromResponse(response.status, error, response.headers);
    if (failure.kind === 'unauthorized' && !approved.path.includes('/auth/') && !approved.path.endsWith('/session'))
      emitAuthEvent({ type: 'unauthorized', operation: approved.id });
    throw failure;
  }
  if (response.status === 204) return undefined;
  if (approved.media && approved.media !== 'application/json') {
    const blob = await response.blob();
    if (generation !== realmGeneration()) throw new DOMException('Admin realm changed', 'AbortError');
    return {
      blob,
      filename: downloadName(
        response.headers.get('content-disposition'),
        approved.media === 'text/csv' ? 'admin-export.csv' : 'admin-attachment',
      ),
    } satisfies Download;
  }
  const data: unknown = await response.json().catch(() => {
    throw new ApiFailure({
      kind: 'server',
      message: 'Unexpected server response',
      requestId: response.headers.get('x-request-id') ?? undefined,
    });
  });
  if (generation !== realmGeneration()) throw new DOMException('Admin realm changed', 'AbortError');
  if (approved.response && schemaIssues(approved.response, data).length)
    throw new ApiFailure({
      kind: 'server',
      message: 'Unexpected server response',
      requestId: response.headers.get('x-request-id') ?? undefined,
      operation: approved.id,
    });
  return data;
}
export async function requestOperation<O extends OperationId>(
  id: O,
  input: RequestOf<O>,
  options?: RequestOptions,
): Promise<ResponseOf<O> | Download> {
  const op = OPERATIONS.find((o) => o.id === id);
  if (!op) throw new ApiFailure({ kind: 'not_connected' });
  return (await submitOperation(op, input as FormRequest, options)) as ResponseOf<O> | Download;
}
export async function requestJson<O extends OperationId>(id: O, input: RequestOf<O>, options?: RequestOptions): Promise<ResponseOf<O>> {
  const op = OPERATIONS.find((o) => o.id === id);
  if (!op || op.media !== 'application/json') throw new ApiFailure({ kind: 'not_connected' });
  return (await submitOperation(op, input as FormRequest, options)) as ResponseOf<O>;
}

/** Public sanitized maintenance status is the sole non-Admin read used by this app. */
export async function readMaintenance(signal?: AbortSignal): Promise<MaintenanceStatus> {
  try {
    const response = await credentialedFetch(`${API_ORIGIN}/api/v1/platform/maintenance`, { signal });
    if (!response.ok) throw failureFromResponse(response.status, await response.json().catch(() => undefined), response.headers);
    const data: unknown = await response.json();
    if (schemaIssues(CATALOG.maintenance, data).length) throw new ApiFailure({ kind: 'server', message: 'Unexpected server response' });
    return data as MaintenanceStatus;
  } catch (e) {
    if (e instanceof ApiFailure || (e instanceof DOMException && e.name === 'AbortError')) throw e;
    throw networkFailure(e);
  }
}
