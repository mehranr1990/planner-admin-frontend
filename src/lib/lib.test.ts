import { describe, expect, it } from 'vitest';
import { escapeCsvCell, toCsv } from './csv';
import { formatBytes, formatDate, formatMoney, formatNumber, sumByCurrency, tzOffsetLabel, type FormatContext } from './format';
import { clearIdempotencyKeys, idempotencyKeyFor, intentFingerprint, releaseIdempotencyKey, stableStringify } from './idempotency';
import { ADMIN_ROLES, can, isBackendPermission, ROLE_PERMISSIONS } from './permissions';
import { effectiveCalendar, sanitizePrefs } from './prefs';

const en: FormatContext = { lang: 'en', tz: 'Asia/Tehran', calendar: 'gregorian' };
const fa: FormatContext = { lang: 'fa', tz: 'Asia/Tehran', calendar: 'jalali' };

describe('format', () => {
  it('shows Jalali dates for Persian and Gregorian for English, in the display timezone', () => {
    const iso = '2026-11-24T21:00:00Z'; // 00:30 on 25 Nov in Tehran (UTC+03:30)
    expect(formatDate(en, iso, 'd')).toBe('25 Nov 2026');
    const j = formatDate(fa, iso, 'd');
    expect(j).toMatch(/۱۴۰۵/); // Jalali year 1405
    expect(j).toMatch(/آذر/); // month Azar
  });

  it('uses the timezone for day boundaries', () => {
    const iso = '2026-11-24T21:00:00Z';
    expect(formatDate({ ...en, tz: 'UTC' }, iso, 'd')).toBe('24 Nov 2026');
  });

  it('formats money in the document currency without conversion', () => {
    expect(formatMoney(en, 1234.5, 'EUR')).toBe('€1,234.50');
    expect(formatMoney(en, 1234.5, 'USD')).toBe('US$1,234.50');
    expect(formatMoney(en, 25000000, 'IRR')).toMatch(/IRR\s?25,000,000/);
    expect(formatMoney(en, 25000000, 'IRR')).not.toMatch(/\./);
  });

  it('never sums across currencies', () => {
    const m = sumByCurrency([
      { amount: 10, currency: 'EUR' },
      { amount: 5.5, currency: 'EUR' },
      { amount: 7, currency: 'USD' },
    ]);
    expect([...m.entries()]).toEqual([
      ['EUR', 15.5],
      ['USD', 7],
    ]);
  });

  it('localizes digits and handles missing values', () => {
    expect(formatNumber(fa, 128406)).toBe('۱۲۸٬۴۰۶');
    expect(formatNumber(en, null)).toBe('—');
    expect(formatBytes(en, 1536)).toBe('1.5 KB');
  });

  it('labels timezone offsets', () => {
    expect(tzOffsetLabel('Asia/Tehran', new Date('2026-11-24T00:00:00Z'))).toBe('UTC+03:30');
    expect(tzOffsetLabel('UTC')).toBe('UTC');
  });
});

describe('prefs', () => {
  it('sanitizes stored preferences and derives the calendar', () => {
    const p = sanitizePrefs({ lang: 'fa', theme: 'nope', tz: 'Not/AZone', calendar: 'auto' });
    expect(p).toEqual({ lang: 'fa', theme: 'dark', tz: 'Asia/Tehran', calendar: 'auto' });
    expect(effectiveCalendar(p)).toBe('jalali');
    expect(effectiveCalendar({ ...p, lang: 'en' })).toBe('gregorian');
    expect(effectiveCalendar({ ...p, calendar: 'gregorian' })).toBe('gregorian');
  });
});

describe('csv', () => {
  it('neutralizes formula injection', () => {
    expect(escapeCsvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(escapeCsvCell('+1')).toBe("'+1");
    expect(escapeCsvCell('-2')).toBe("'-2");
    expect(escapeCsvCell('@cmd')).toBe("'@cmd");
    expect(escapeCsvCell('a,b')).toBe('"a,b"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(toCsv(['a'], [['=x']])).toBe("a\r\n'=x");
  });
});

describe('idempotency', () => {
  it('reuses the key for the same intent and changes it for different input', () => {
    clearIdempotencyKeys();
    const a = intentFingerprint('users.suspend', 'u1', { reason: 'spam', revision: 3 });
    const b = intentFingerprint('users.suspend', 'u1', { revision: 3, reason: 'spam' });
    const c = intentFingerprint('users.suspend', 'u1', { reason: 'abuse', revision: 3 });
    expect(a).toBe(b);
    const k = idempotencyKeyFor(a);
    expect(idempotencyKeyFor(b)).toBe(k);
    expect(idempotencyKeyFor(c)).not.toBe(k);
    releaseIdempotencyKey(a);
    expect(idempotencyKeyFor(a)).not.toBe(k);
  });

  it('stringifies deterministically', () => {
    expect(stableStringify({ b: 1, a: [1, { d: 2, c: 3 }] })).toBe('{"a":[1,{"c":3,"d":2}],"b":1}');
  });
});

describe('permissions (backend policy mirror)', () => {
  it('has exactly the four backend roles', () => {
    expect([...ADMIN_ROLES]).toEqual(['SUPER_ADMIN', 'SUPPORT', 'SECURITY_REVIEWER', 'BILLING_MANAGER']);
  });

  it('matches backend admin-policy.ts grants', () => {
    expect(can('SUPPORT', 'admin.users.update')).toBe(true);
    expect(can('SUPPORT', 'admin.users.suspend')).toBe(false);
    expect(can('SECURITY_REVIEWER', 'admin.audit.export')).toBe(true);
    expect(can('SECURITY_REVIEWER', 'admin.workspaces.create')).toBe(false);
    expect(ROLE_PERMISSIONS.BILLING_MANAGER).toContain('admin.analytics.financial.read');
    expect(ROLE_PERMISSIONS.BILLING_MANAGER).toContain('admin.subscriptions.manage');
    expect(can('SECURITY_REVIEWER', 'admin.moderation.content.read')).toBe(true);
    expect(can('SUPPORT', 'admin.support.reply')).toBe(true);
    expect(can('BILLING_MANAGER', 'admin.dashboard.read')).toBe(false);
    expect(can('SUPER_ADMIN', 'admin.workspaces.transfer_owner')).toBe(true);
  });

  it('uses the closed published capability catalog and denies unknown aliases for all roles', () => {
    expect(isBackendPermission('admin.billing.read')).toBe(true);
    expect(can('SUPER_ADMIN', 'admin.billing.read')).toBe(true);
    expect(can('BILLING_MANAGER', 'admin.billing.read')).toBe(true);
    for (const role of ADMIN_ROLES) expect(can(role, 'admin.ops.health')).toBe(false);
    expect(can(null, 'admin.dashboard.read')).toBe(false);
  });
});
