'use client';

import type * as T from '@/api/types';
import { useAdminQuery, useTransport } from '@/core/data';
import { useRole } from '@/core/auth';
import { useI18n } from '@/core/prefs';
import { can } from '@/lib/permissions';
import { contractLabel } from '@/i18n/contract-labels';
import { PageState } from '@/components/admin/page';
import { Box, Kv, Ltr, PCard, Tag } from '@/components/admin/primitives';
import { DTable } from '@/components/admin/table';

type PersonalPolicy = Extract<T.RetentionCatalog['items'][number], { marketScope: 'OWNER_APPROVED_PERSONAL' }>;
const isPersonal = (p: T.RetentionCatalog['items'][number]): p is PersonalPolicy => 'accountDeletionGraceDays' in p;

/**
 * Read-only view of the single owner-approved Personal policy. It is platform metadata,
 * never an account's data, and Admin has no operation to change it.
 */
export function PersonalRetentionPolicyCard() {
  const { t, n, lang } = useI18n();
  const tr = useTransport();
  const allowed = can(useRole(), 'admin.workspaces.create');
  const q = useAdminQuery(['retention-catalog', 'PERSONAL'], (signal) => tr.workspaces.retentionPolicies('PERSONAL', { signal }), {
    enabled: allowed,
    retry: false,
  });
  if (!allowed) return null;
  return (
    <PCard title="Personal retention policy" sub={t('Read-only. Applies to every Personal account; Admin cannot change it.')}>
      <PageState q={q}>
        {(data) => {
          const policy = data.items.find(isPersonal);
          if (!policy) return <Box tone="warning">{t('The server returned no Personal retention policy.')}</Box>;
          return (
            <div className="col" style={{ gap: 12 }}>
              <Kv
                pairs={[
                  ['Version', <Ltr key="v">{policy.version}</Ltr>],
                  ['Account deletion grace', <span key="g">{n(policy.accountDeletionGraceDays)} {t('days')}</span>],
                  ['Backup expiry (maximum)', <span key="b">{n(policy.backupExpiryMaximumDays)} {t('days')}</span>],
                  ['Retention acknowledgement required', <Tag key="a" label={policy.retentionAcknowledgementRequired ? 'Yes' : 'No'} />],
                  ['Automatic resource deletion', <Tag key="d" label={policy.automaticResourceDeletion ? 'Yes' : 'No'} />],
                ]}
              />
              <Box tone="info">
                {t('An account is recoverable only during the deletion grace period. Backup expiry is a separate limit and never restores an erased account.')}
              </Box>
              <DTable<{ id: string } & PersonalPolicy['resourceRules'][number]>
                title="Resource rules"
                rows={policy.resourceRules.map((r) => ({ ...r, id: r.resource }))}
                nopager
                cols={[
                  { k: 'resource', l: 'Resource', r: (r) => contractLabel(r.resource, lang) },
                  { k: 'behavior', l: 'Deletion behavior', r: (r) => <Tag raw label={contractLabel(r.behavior, lang)} /> },
                  {
                    k: 'recoveryDays',
                    l: 'Recovery window',
                    r: (r) => (r.recoveryDays === null ? <span className="sub">{t('None')}</span> : <span>{n(r.recoveryDays)} {t('days')}</span>),
                  },
                ]}
              />
            </div>
          );
        }}
      </PageState>
    </PCard>
  );
}
