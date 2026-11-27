/**
 * MOCK MODE ONLY — fixture registry for modules without an approved contract.
 * Each module registers readers keyed by `<module>.<view>`, the simulated
 * outcome of its operations (queued / pending approval / scheduled / confirmed)
 * and optional handlers that apply the state transition to fixture data.
 */
import type { ProvisionalOutcome } from '../../transport';

export type Fixture = (params: Record<string, unknown>) => unknown;
export type Handler = (target: string, input: Record<string, unknown>) => void;

export const FIXTURES: Record<string, Fixture> = {};
export const OUTCOMES: Record<string, ProvisionalOutcome['status']> = {};
export const HANDLERS: Record<string, Handler> = {};

export function register(fixtures: Record<string, Fixture>, outcomes: Record<string, ProvisionalOutcome['status']> = {}, handlers: Record<string, Handler> = {}): void {
  Object.assign(FIXTURES, fixtures);
  Object.assign(OUTCOMES, outcomes);
  Object.assign(HANDLERS, handlers);
}
