'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/core/auth';
import { Button } from '@/components/og';
import { useToast } from './overlay';
import { useI18n, type TKey } from '@/core/prefs';

export { Box, DiffTable, Kv, Ltr, Well } from './primitives';

export function RequestIdCode({ id }: { id?: string }) {
  return (
    <code className="mono" dir="ltr">
      {id ?? '—'}
    </code>
  );
}

/** Link to sign-in that returns to the current page afterwards. */
export function GoLink({ label }: { label: TKey }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const search = useSearchParams();
  const router = useRouter();
  const { signOut } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Button size="sm" loading={busy} disabled={busy} onClick={async () => {
      setBusy(true);
      const next = pathname + (search?.toString() ? `?${search}` : '');
      try { await signOut(); }
      catch { toast(t('Local admin data was cleared, but server logout could not be confirmed. Retry sign-out when the connection is restored.'), 'danger'); }
      router.replace(`/auth/sign-in?next=${encodeURIComponent(next)}`);
    }}>
      {t(label)}
    </Button>
  );
}
