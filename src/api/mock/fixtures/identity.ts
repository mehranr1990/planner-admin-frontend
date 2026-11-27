/** MOCK MODE ONLY — user activity timeline (the audit query API is not in the approved contract). */
import { OPERATOR_NAMES } from '../db';
import { ago } from '../rng';
import { register } from './index';

register({
  'users.audit': () => [
    { t: 'Suspended (temporary)', tone: 'dng', actor: OPERATOR_NAMES[2], at: ago(60 * 24 * 5), ref: 'AUD-482113', note: 'Public: Repeated spam invitations to unknown addresses.' },
    { t: 'Internal note added', actor: OPERATOR_NAMES[2], at: ago(60 * 24 * 5), note: 'Linked to moderation case MOD-1182. Reporter evidence reviewed.', int: true },
    { t: 'Sessions revoked (3)', tone: 'warn', actor: 'system', at: ago(60 * 24 * 5) },
    { t: 'Recovery email initiated', tone: 'info', actor: OPERATOR_NAMES[1], at: ago(60 * 24 * 40) },
    { t: 'Account created', tone: 'ok', actor: 'system', at: ago(60 * 24 * 300) },
  ],
});
