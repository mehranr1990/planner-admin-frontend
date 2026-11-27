'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { readMaintenance, requestJson, submitOperation, type MaintenanceStatus } from '@/api/request';
import { operationFor, type OperationId } from '@/api/contracts';
import { useAuth, useRole } from '@/core/auth';
import { useAdminQuery } from '@/core/data';
import { setMaintenanceMode, type MaintenanceMode } from '@/core/maintenance';
import { useI18n } from '@/core/prefs';
import { can } from '@/lib/permissions';
import { idempotencyKeyFor, intentFingerprint, releaseIdempotencyKey } from '@/lib/idempotency';
import { contractLabel } from '@/i18n/contract-labels';
import { asFailure } from '@/api/errors';
import { Button, Icon } from '@/components/og';
import { Box, PCard, Tag, Time } from '@/components/admin/primitives';
import { isRecord, ServerResult, type ServerRecord } from '@/components/admin/contract-result';

export function maintenanceMode(status: MaintenanceStatus): MaintenanceMode {
  const active = status.items.filter((item) => item.active && item.bindings.length === 0);
  if (active.some((item) => item.mode === 'FULL')) return 'full';
  if (active.some((item) => item.mode === 'READ_ONLY')) return 'readonly';
  return status.items.length ? 'notice' : 'off';
}
export function LiveMaintenanceBanner() {
  const { t, lang } = useI18n();
  const query = useAdminQuery(['public-maintenance'], (signal) => readMaintenance(signal), {
    retry: false,
    staleTime: 10_000,
    refetchInterval: 30_000,
  });
  useEffect(() => {
    if (query.data) setMaintenanceMode(maintenanceMode(query.data));
    // A failed refresh cannot erase a known fence or treat ETA as a release.
  }, [query.data]);
  if (query.isError)
    return (
      <div className="banner warn" role="status">
        <Icon name="alert" size="sm" />
        <span>{t('Maintenance status is unavailable. Existing restrictions remain until authoritative status is refreshed.')}</span>
      </div>
    );
  if (!query.data?.items.length) return null;
  return (
    <div className="col" style={{ gap: 8 }}>
      {query.data.items.map((item, i) => (
        <div
          key={item.versionId ?? i}
          className={`banner ${item.active && item.mode === 'FULL' ? 'dng' : item.active && item.mode === 'READ_ONLY' ? 'warn' : 'info'}`}
          role="status"
        >
          <Icon name="alert" size="sm" />
          <span className="f1">
            <b>{contractLabel(item.mode, lang)}</b> · {item.messages[lang] ?? item.messages[item.defaultLocale]}{' '}
            {item.status ? <span dir="auto">{item.status}</span> : null} · <Time iso={item.startsAt} />
            {item.estimatedEndAt ? (
              <>
                {' '}
                · {t('Estimated end (advisory)')} <Time iso={item.estimatedEndAt} />
              </>
            ) : null}{' '}
            · {t('Countdowns never reopen the platform.')}
            {query.data?.source === 'INDEPENDENT' ? <> · {t('Independent status does not establish database readiness.')}</> : null}
          </span>
          <Link className="btn sm" href="/settings/maintenance">
            {t('Open control center')}
          </Link>
        </div>
      ))}
    </div>
  );
}
export function LiveApiStatus() {
  const { t, lang } = useI18n();
  const role = useRole();
  const { status } = useAuth();
  const enabled = status === 'authenticated' && can(role, 'admin.health.read');
  const health = useAdminQuery(
    ['contract', 'shell-health'],
    (signal) => requestJson('platformAdminP3_get_operations_health', {}, { signal }),
    { enabled, retry: false, staleTime: 30_000, refetchInterval: (q) => (q.state.error ? false : 30_000) },
  );
  const label = enabled
    ? health.data
      ? contractLabel(health.data.status, lang)
      : t('Health unavailable')
    : t(status === 'authenticated' ? 'API reachable' : 'API unreachable');
  const healthy = enabled ? health.data?.status === 'READY' : status === 'authenticated';
  return (
    <Link
      className={`tag ${healthy ? 'ok' : 'warn'} hide-sm`}
      href={enabled ? '/operations/health' : '/account/sessions'}
      title={t('API status — open System Health')}
    >
      <span className="dot" />
      {label}
    </Link>
  );
}

export function LiveNotifications() {
  const { t } = useI18n();
  const role = useRole();
  const sources = [
    { read: 'security/alerts', cap: 'admin.security.read', title: 'Security alerts', href: '/security' },
    { read: 'support/notices', cap: 'admin.support.read', title: 'Support notices', href: '/support', mark: 'support/notices/{id}/read' },
    {
      read: 'moderation/escalations',
      cap: 'admin.security.read',
      title: 'Moderation escalations',
      href: '/moderation',
      mark: 'moderation/escalations/{id}/read',
    },
  ].filter((source) => can(role, source.cap));
  return (
    <div className="col" style={{ gap: 14 }}>
      <Box tone="info">
        {t('Notifications are scoped to their owning modules. A loaded page does not establish a global unread total.')}
      </Box>
      {sources.map((source) => (
        <NoticeSource key={source.read} {...source} />
      ))}
      {!sources.length ? <span className="sub">{t('No notification source is authorized for this role.')}</span> : null}
    </div>
  );
}
function NoticeSource({ read, title, href, mark }: { read: string; title: string; href: string; mark?: string }) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const [selected, setSelected] = useState<ServerRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const op = operationFor('GET', read);
  const query = useAdminQuery(['contract', 'notifications', read], (signal) => submitOperation(op, { query: { limit: 25 } }, { signal }), {
    retry: false,
  });
  const markRead = async () => {
    if (!mark || typeof selected?.id !== 'string') return;
    setBusy(true);
    setError(null);
    const fingerprint = intentFingerprint(mark, selected.id, {});
    try {
      const command = operationFor('POST', mark);
      await requestJson(
        command.id as OperationId,
        { path: { id: selected.id }, body: {} },
        { idempotencyKey: idempotencyKeyFor(fingerprint) },
      );
      releaseIdempotencyKey(fingerprint);
      await qc.invalidateQueries({ queryKey: ['contract', 'notifications'] });
      setSelected(null);
    } catch (e) {
      setError(asFailure(e).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <PCard
      title={title}
      actions={
        <Link className="btn sm" href={href}>
          {t('Open')}
        </Link>
      }
    >
      {query.isPending ? (
        <span className="sub">{t('Loading')}</span>
      ) : query.isError ? (
        <Box tone="warning">
          {t('Unavailable')} <Tag raw label={query.error.requestId ?? query.error.kind} />
        </Box>
      ) : (
        <ServerResult data={query.data} onSelect={(record) => setSelected(record)} />
      )}
      {selected ? (
        <>
          <ServerResult data={selected} />
          {mark && isRecord(selected) ? (
            <Button size="sm" loading={busy} disabled={busy} onClick={() => void markRead()}>
              {t('Mark as read')}
            </Button>
          ) : null}
        </>
      ) : null}
      {error ? <Box tone="danger">{error}</Box> : null}
    </PCard>
  );
}
