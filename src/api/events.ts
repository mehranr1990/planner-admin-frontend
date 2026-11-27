/** Cross-cutting auth signals from the transport (e.g. any 401 → session expired). */
export type AuthEvent = { type: 'unauthorized'; operation: string };

type Listener = (e: AuthEvent) => void;
const listeners = new Set<Listener>();

export function onAuthEvent(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function emitAuthEvent(e: AuthEvent): void {
  listeners.forEach((l) => l(e));
}

const resets = new Set<() => void>();
let generation = 0;
export function realmGeneration(): number { return generation; }
export function onRealmReset(listener: () => void): () => void {
  resets.add(listener);
  return () => resets.delete(listener);
}
export function emitRealmReset(): void { generation++; resets.forEach((listener) => listener()); }
