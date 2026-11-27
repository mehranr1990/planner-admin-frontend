/** MOCK MODE ONLY — operator directory (no HTTP contract exists; provisioning is CLI-only). */
import { OPERATOR_NAMES } from '../db';
import { Rng, ago } from '../rng';
import { register } from './index';

const r = new Rng(31);
const roles = ['SUPPORT', 'SUPPORT', 'SECURITY_REVIEWER', 'BILLING_MANAGER', 'SECURITY_REVIEWER', 'SUPER_ADMIN'];
const operators = OPERATOR_NAMES.map((name, i) => ({
  id: r.hid('adm'),
  name,
  role: roles[i],
  status: i === 4 ? 'inactive' : 'active',
  mfa: i === 1 ? 'Recovery pending' : 'Enrolled',
  prov: i === 1 ? 'Recovery in review' : 'Provisioned',
  last: ago(r.int(10, 60 * 24 * 6)),
}));

register({ 'operators.list': () => operators });
