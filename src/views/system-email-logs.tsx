'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { requestJson } from '@/api/request';
import { operationFor } from '@/api/contracts';
import type { SystemEmail, SystemEmailQuery, SystemEmailRetry } from '@/api/types';
import { useAdminQuery, useTransport, useUrlQuery } from '@/core/data';
import { useI18n } from '@/core/prefs';
import { useRole } from '@/core/auth';
import { can } from '@/lib/permissions';
import { contractLabel } from '@/i18n/contract-labels';
import { Button } from '@/components/og';
import { DTable, useCursor } from '@/components/admin/table';
import { ActBtn, PageState } from '@/components/admin/page';
import { Box, Ltr, PCard, Tag, Time } from '@/components/admin/primitives';
import { Dialog } from '@/components/admin/overlay';
import { ServerResult } from '@/components/admin/contract-result';
import { useFlow } from '@/components/admin/flow';

const FILTER_NAMES = ['category', 'status', 'sourceKind', 'userId', 'resourceId', 'search', 'from', 'until'] as const;

export function SystemEmailLogs() {
  const { lang, t } = useI18n();
  const { q, reset } = useUrlQuery();
  const [selected, setSelected] = useState<string | null>(null);
  const params = Object.fromEntries(
    FILTER_NAMES.filter((key) => q[key] && q[key] !== 'all').map((key) => [key, q[key]]),
  ) as SystemEmailQuery;
  const pager = useCursor(JSON.stringify(params));
  const input: SystemEmailQuery = { ...params, limit: pager.size, cursor: pager.cursor };
  const list = useAdminQuery(
    ['contract', 'system-emails', input],
    (signal) => requestJson('platformAdminManagement_get_system_emails', { query: input }, { signal }),
    { retry: false },
  );
  const op = operationFor('GET', 'system-emails');
  return (
    <div className="col" style={{ gap: 16 }}>
      <Box tone="info">
        {t(
          'SMTP acceptance does not confirm inbox delivery. Bounce and inbox evidence remain UNKNOWN unless authoritative evidence is available. Email bodies, credentials and secret links are never displayed.',
        )}
      </Box>
      <PageState q={list}>
        {(data) => (
          <DTable<SystemEmail>
            title="System Email Delivery Logs"
            rows={data.items}
            pager={pager}
            nextCursor={data.nextCursor}
            total={null}
            filtered={Object.keys(params).length > 0}
            onClear={() => reset()}
            filters={FILTER_NAMES.map((key) => {
              const schema = op.parameters.find((p) => p.name === key)!.schema;
              return schema.enum
                ? {
                    k: key,
                    l: contractLabel(key, lang),
                    o: schema.enum.map((v): [string, string] => [String(v), contractLabel(String(v), lang)]),
                  }
                : {
                    t: 'search' as const,
                    k: key,
                    l: contractLabel(key, lang),
                    ph: key === 'from' || key === 'until' ? 'ISO UTC date and time' : undefined,
                  };
            })}
            cols={[
              {
                k: 'recipient',
                l: 'Recipient',
                r: (row) => (
                  <>
                    <Ltr>{row.recipient ?? t('UNKNOWN')}</Ltr>
                    <span className="sub">{contractLabel(row.recipientEvidence, lang)}</span>
                  </>
                ),
              },
              { k: 'category', l: 'Category', r: (row) => contractLabel(row.category, lang) },
              {
                k: 'status',
                l: 'Status',
                r: (row) => (
                  <Tag
                    raw
                    label={contractLabel(row.status, lang)}
                    tone={row.status === 'FAILED' ? 'dng' : row.status === 'UNKNOWN' ? 'warn' : ''}
                  />
                ),
              },
              { k: 'attemptCount', l: 'Recorded attempts', r: (row) => <Ltr>{row.observedAttemptCount}</Ltr> },
              { k: 'createdAt', l: 'Created', r: (row) => (row.createdAt ? <Time iso={row.createdAt} /> : <Tag label="UNKNOWN" />) },
              {
                k: 'nextAttemptAt',
                l: 'Next attempt',
                r: (row) => (row.nextAttemptAt ? <Time iso={row.nextAttemptAt} /> : <Tag label="UNKNOWN" />),
              },
            ]}
            actions={(row) => (
              <Button size="sm" onClick={() => setSelected(row.id)}>
                {t('Open')}
              </Button>
            )}
          />
        )}
      </PageState>
      {selected ? <EmailDrawer key={selected} id={selected} onClose={() => setSelected(null)} /> : null}
    </div>
  );
}

function EmailDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const { t, lang } = useI18n();
  const role = useRole();
  const tr = useTransport();
  const qc = useQueryClient();
  const flow = useFlow();
  const detail = useAdminQuery(
    ['contract', 'system-email', id],
    (signal) => requestJson('platformAdminManagement_get_system_emails__id', { path: { id } }, { signal }),
    { retry: false },
  );
  const userId = detail.data?.userId;
  const user = useAdminQuery(['user', userId], (signal) => tr.users.get(userId!, { signal }), {
    enabled: !!userId && !!detail.data?.retryActions.some((a) => a !== 'RETRY_NOTICE'),
  });
  const retry = (email: SystemEmail, action: SystemEmail['retryActions'][number]) => {
    const revision = user.data?.revision;
    if (action !== 'RETRY_NOTICE' && revision === undefined) return;
    flow({
      title: contractLabel(action, lang),
      action: 'system-emails.retry',
      targetId: email.id,
      target: <Ltr>{email.recipient ?? email.id}</Ltr>,
      publicReason: false,
      internal: false,
      mfa: true,
      confirm: 'Queue email',
      impact: [
        'A fresh authorized message is queued. The server rechecks current recipient and source authority. Queueing never confirms delivery.',
      ],
      validate: (v) => (v.reason.length >= 5 ? null : { reason: t('Enter at least five characters.') }),
      run: async (v) => {
        const body: SystemEmailRetry =
          action === 'RETRY_NOTICE'
            ? { action, attempts: email.attemptCount, reason: v.reason }
            : { action, revision: revision!, reason: v.reason };
        const result = await requestJson(
          'platformAdminManagement_post_system_emails__id_retry',
          { path: { id: email.id }, body },
          { idempotencyKey: v.idempotencyKey },
        );
        await qc.invalidateQueries({ queryKey: ['contract'] });
        if (userId) await qc.invalidateQueries({ queryKey: ['user', userId] });
        return { kind: 'queued', reference: result.queuedDeliveryId };
      },
      onConflict: () => {
        void detail.refetch();
        void user.refetch();
      },
    });
  };
  return (
    <Dialog open wide title={t('System Email Delivery Logs')} onClose={onClose}>
      <PageState q={detail}>
        {(email) => (
          <>
            <PCard title="Delivery evidence">
              <ServerResult data={email} />
            </PCard>
            <Box tone="info">
              {t(
                'Recorded timestamps and counts describe retained observations, not lifetime delivery history. Inbox delivery remains UNKNOWN.',
              )}
            </Box>
            {email.retryActions.length && can(role, 'admin.email.retry') ? (
              <div className="row wrap" style={{ gap: 8 }}>
                {email.retryActions.map((action) => (
                  <ActBtn
                    key={action}
                    label={contractLabel(action, lang)}
                    perm="admin.email.retry"
                    disabled={action !== 'RETRY_NOTICE' && !user.data}
                    onClick={() => retry(email, action)}
                  />
                ))}
              </div>
            ) : (
              <span className="sub">
                {t(
                  'No authorized retry action is available for this message. Use the owning invitation or account workflow where applicable.',
                )}
              </span>
            )}
          </>
        )}
      </PageState>
    </Dialog>
  );
}
