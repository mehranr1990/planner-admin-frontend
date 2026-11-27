/**
 * Idempotency keys are bound to one confirmed intent (action + target + input).
 * A legitimate manual retry of the same intent reuses the same key; any change
 * to the input produces a new key. Keys live in memory only.
 */
const keys = new Map<string, string>();

function randomKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `idem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function intentFingerprint(action: string, target: string, input: unknown): string {
  return `${action}|${target}|${stableStringify(input)}`;
}

export function idempotencyKeyFor(fingerprint: string): string {
  let k = keys.get(fingerprint);
  if (!k) {
    k = randomKey();
    keys.set(fingerprint, k);
  }
  return k;
}

/** Called once the server has given a final (non-retryable) answer for the intent. */
export function releaseIdempotencyKey(fingerprint: string): void {
  keys.delete(fingerprint);
}

export function clearIdempotencyKeys(): void {
  keys.clear();
}

export function stableStringify(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'undefined';
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o)
    .sort()
    .filter((k) => o[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${stableStringify(o[k])}`)
    .join(',')}}`;
}
