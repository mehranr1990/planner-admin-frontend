/** MOCK MODE ONLY — shell-level fixtures (notifications). */
import { ago } from '../rng';
import { register } from './index';

register({
  'system.notifications': () => [
    { module: 'Security', tone: 'dng', text: '3 sensitive actions are waiting for your approval.', href: '/security/approvals', at: ago(12) },
    { module: 'Operations', tone: 'warn', text: 'Job “invoice.reminder” failed 3 times. Retry is allowlisted.', href: '/operations/jobs', at: ago(40) },
    { module: 'Support', tone: 'info', text: '2 tickets breached first-response SLA.', href: '/support', at: ago(95) },
    { module: 'Backup', tone: 'ok', text: 'Nightly backup completed and checksum verified.', href: '/operations/backups', at: ago(300) },
  ],
});
