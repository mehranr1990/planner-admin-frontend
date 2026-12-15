'use client';

import { useQueryClient } from '@tanstack/react-query';
import type * as T from '@/api/types';
import { useAdminQuery, useTransport, useUrlQuery } from '@/core/data';
import { useI18n, type TKey } from '@/core/prefs';
import { contractLabel } from '@/i18n/contract-labels';
import { useFlow, type FlowSpec } from '@/components/admin/flow';
import { Chips, Fld, Inp, Sel, Sw, Ta } from '@/components/admin/forms';
import { ActBtn, Frame, PageState } from '@/components/admin/page';
import { Box, Ltr, Tag, Time } from '@/components/admin/primitives';
import { DTable, useCursor } from '@/components/admin/table';

/**
 * Support category and moderation reason catalogs (C04/C05). Tickets and cases keep the
 * name captured when they were filed plus an optional catalog reference; editing or
 * retiring an item never rewrites them. There is no delete: retire with enabled/archived.
 */
type Kind = 'support' | 'moderation';
type Item = T.SupportCategory | T.ModerationReason;
type Values = Record<string, string>;

export const TARGET_KINDS: T.ModerationTargetKind[] = ['ACCOUNT', 'WORKSPACE', 'BEHAVIOR', 'TASK', 'NOTE', 'MESSAGE'];
const KEY_PATTERN = /^[a-z][a-z0-9._-]{0,79}$/;
const COPY = {
  support: {
    perm: 'admin.support.configure',
    title: 'Support categories',
    create: 'Create category',
    notice:
      'Customers see only enabled, non-archived categories of active queues. Tickets keep the category name captured when they were filed; editing, disabling or archiving a category never rewrites historical tickets.',
  },
  moderation: {
    perm: 'admin.moderation.manage',
    title: 'Moderation reasons',
    create: 'Create reason',
    notice:
      'Reporters see only enabled, non-archived reasons that apply to the reported target type. Cases keep the reason name captured when they were reported; editing or archiving a reason never reclassifies existing cases.',
  },
} as const;

export function SupportCategoriesScreen() {
  return <CatalogScreen kind="support" />;
}
export function ModerationReasonsScreen() {
  return <CatalogScreen kind="moderation" />;
}

function translation(item: Item | undefined, locale: 'en' | 'fa') {
  return item?.translations.find((x) => x.locale === locale);
}
export function initialValues(item?: Item): Values {
  return {
    name: item?.name ?? '',
    description: item?.description ?? '',
    enName: translation(item, 'en')?.name ?? '',
    enDescription: translation(item, 'en')?.description ?? '',
    faName: translation(item, 'fa')?.name ?? '',
    faDescription: translation(item, 'fa')?.description ?? '',
    enabled: String(item?.enabled ?? true),
    position: String(item?.position ?? 0),
    key: item?.key ?? '',
    queueId: item && 'queueId' in item ? item.queueId : '',
    targetKinds: item && 'targetKinds' in item ? item.targetKinds.join(',') : '',
  };
}
const kindsOf = (v: Values) => (v.targetKinds ? (v.targetKinds.split(',') as T.ModerationTargetKind[]) : []);

/** Client checks mirror the published schema; the server remains authoritative. */
export function validateValues(kind: Kind, v: Values, creating: boolean): Record<string, string> {
  const e: Record<string, string> = {};
  const len = (s: string) => [...s].length;
  if (!v.name.trim() || len(v.name.trim()) > 80) e.name = 'Enter 1–80 characters.';
  if (len(v.description.trim()) > 2000) e.description = 'Use at most 2,000 characters.';
  for (const p of ['en', 'fa']) {
    const name = v[`${p}Name`].trim();
    if (len(name) > 80) e[`${p}Name`] = 'Enter 1–80 characters.';
    if (!name && v[`${p}Description`].trim()) e[`${p}Name`] = 'A translated description needs a translated name.';
    if (len(v[`${p}Description`].trim()) > 2000) e[`${p}Description`] = 'Use at most 2,000 characters.';
  }
  if (!/^\d+$/.test(v.position) || Number(v.position) > 100000) e.position = 'Enter a whole number from 0 to 100,000.';
  if (creating && !KEY_PATTERN.test(v.key)) e.key = 'Start with a lowercase letter; use a–z, 0–9, dot, underscore or hyphen (max 80).';
  if (creating && kind === 'support' && !v.queueId) e.queueId = 'Choose a queue.';
  if (kind === 'moderation' && !kindsOf(v).length) e.targetKinds = 'Choose at least one target type.';
  return e;
}
const blankToNull = (s: string) => (s.trim() ? s.trim() : null);
function shared(v: Values) {
  const translations = (['en', 'fa'] as const)
    .filter((locale) => v[`${locale}Name`].trim())
    .map((locale) => ({ locale, name: v[`${locale}Name`].trim(), description: blankToNull(v[`${locale}Description`]) }));
  return { name: v.name.trim(), description: blankToNull(v.description), translations, enabled: v.enabled === 'true', position: Number(v.position) };
}
/** Full-state bodies: the server applies schema defaults to omitted fields, so every PATCH resends the current state. */
export function createBody(kind: Kind, v: Values, reason: string): T.SupportCategoryCreateBody | T.ModerationReasonCreateBody {
  return kind === 'support'
    ? { ...shared(v), key: v.key, queueId: v.queueId, reason }
    : { ...shared(v), key: v.key, targetKinds: kindsOf(v), reason };
}
export function patchBody(kind: Kind, v: Values, item: Item, reason: string, archived = item.archivedAt !== null) {
  const base = { ...shared(v), archived, revision: item.revision, reason };
  return kind === 'support' ? base : { ...base, targetKinds: kindsOf(v) };
}
/**
 * The API exposes every catalog 409 as a generic CONFLICT (stale revision, duplicate key and
 * target-in-use are not public reason codes), so the copy follows what this operator submitted.
 */
export function conflictMessage(kind: Kind, creating: boolean, removedTargets: () => boolean = () => false) {
  return (): TKey | null => {
    if (creating) return kind === 'support' ? 'The key may already be used by another category. Keys are permanent; choose a different key.' : 'The key may already be used by another reason. Keys are permanent; choose a different key.';
    if (removedTargets()) return 'Either this reason changed since you opened it, or existing cases still use a target type you removed. Refresh to compare the current state; keep target types that cases use, or archive this reason and create a new one.';
    return null;
  };
}

function CatalogScreen({ kind }: { kind: Kind }) {
  const { t, lang } = useI18n();
  const tr = useTransport();
  const qc = useQueryClient();
  const flow = useFlow();
  const { q, reset } = useUrlQuery();
  const copy = COPY[kind];
  const filter = kind === 'support' ? (q.queueId ?? '') : (q.kind ?? '');
  const pager = useCursor(`${kind}:${filter}`);
  const queues = useAdminQuery(['contract', 'support-queues'], (signal) => tr.catalogs.supportQueues({ signal }), { enabled: kind === 'support', retry: false });
  const list = useAdminQuery(
    ['contract', 'catalog', kind, filter, pager.cursor, pager.size],
    (signal): Promise<{ items: Item[]; nextCursor: string | null }> =>
      kind === 'support'
        ? tr.catalogs.supportCategories({ limit: pager.size, after: pager.cursor, queueId: filter || undefined }, { signal })
        : tr.catalogs.moderationReasons({ limit: pager.size, after: pager.cursor, kind: (filter || undefined) as T.ModerationTargetKind | undefined }, { signal }),
    { retry: false },
  );
  const queueName = (id: string) => queues.data?.items.find((x) => x.id === id);
  const refresh = () => qc.invalidateQueries({ queryKey: ['contract', 'catalog', kind] });

  const editorFields =
    (creating: boolean, original?: Item): FlowSpec['fields'] =>
    function EditorFields(v, setV, errors) {
      const err = (k: string) => (errors[k] ? (errors[k] as TKey) : null);
      const removed = original && 'targetKinds' in original ? original.targetKinds.filter((k) => !kindsOf(v).includes(k)) : [];
      return (
        <div className="col" style={{ gap: 12 }}>
          {creating ? (
            <Fld label="Key" req help="Permanent identifier. It cannot be changed after creation." err={err('key')}>
              <Inp mono ltr name="key" value={v.key} onValue={(x) => setV('key', x)} invalid={!!errors.key} maxLength={80} required />
            </Fld>
          ) : null}
          {kind === 'support' && creating ? (
            <Fld label="Queue" req help="The queue is permanent for this category." err={err('queueId')}>
              <Sel
                name="queueId"
                value={v.queueId}
                onValue={(x) => setV('queueId', x)}
                opts={[['', 'Choose a value'], ...(queues.data?.items ?? []).map((x): [string, TKey] => [x.id, (x.active ? x.name : `${x.name} · ${t('Inactive')}`) as TKey])]}
              />
            </Fld>
          ) : null}
          <Fld label="Default name" req err={err('name')}>
            <Inp name="name" value={v.name} onValue={(x) => setV('name', x)} invalid={!!errors.name} maxLength={80} required />
          </Fld>
          <Fld label="Default description" opt err={err('description')}>
            <Ta name="description" rows={2} value={v.description} onValue={(x) => setV('description', x)} maxLength={2000} />
          </Fld>
          <div className="grid g2" style={{ gap: 12 }}>
            <Fld label="Persian name" opt err={err('faName')}>
              <Inp name="faName" dir="rtl" lang="fa" value={v.faName} onValue={(x) => setV('faName', x)} invalid={!!errors.faName} maxLength={80} />
            </Fld>
            <Fld label="English name" opt err={err('enName')}>
              <Inp name="enName" dir="ltr" lang="en" value={v.enName} onValue={(x) => setV('enName', x)} invalid={!!errors.enName} maxLength={80} />
            </Fld>
            <Fld label="Persian description" opt err={err('faDescription')}>
              <Ta name="faDescription" rows={2} value={v.faDescription} onValue={(x) => setV('faDescription', x)} maxLength={2000} />
            </Fld>
            <Fld label="English description" opt err={err('enDescription')}>
              <Ta name="enDescription" ltr rows={2} value={v.enDescription} onValue={(x) => setV('enDescription', x)} maxLength={2000} />
            </Fld>
          </div>
          {kind === 'moderation' ? (
            <Fld label="Target types" req help="Only reports about these target types can use this reason." err={err('targetKinds')}>
              <Chips
                opts={TARGET_KINDS.map((k): [string, TKey] => [k, contractLabel(k, lang) as TKey])}
                values={kindsOf(v)}
                onToggle={(k) => {
                  const current = kindsOf(v);
                  setV('targetKinds', (current.includes(k as T.ModerationTargetKind) ? current.filter((x) => x !== k) : [...current, k]).join(','));
                }}
              />
            </Fld>
          ) : null}
          {removed.length ? (
            <Box tone="warning">{t('The server rejects removing a target type that existing cases already use.')}</Box>
          ) : null}
          <div className="row wrap" style={{ gap: 16, alignItems: 'flex-end' }}>
            <Fld label="Display order" req help="Lower numbers appear first (0–100,000)." err={err('position')}>
              <Inp mono ltr name="position" inputMode="numeric" value={v.position} onValue={(x) => setV('position', x)} invalid={!!errors.position} maxLength={6} />
            </Fld>
            <Sw label="Offered for new items" on={v.enabled === 'true'} onToggle={(on) => setV('enabled', String(on))} />
          </div>
        </div>
      );
    };

  const openCreate = () =>
    flow({
      title: copy.create,
      action: `catalog.${kind}.create`,
      target: <span>{t(copy.title)}</span>,
      initial: initialValues(),
      fields: editorFields(true),
      publicReason: false,
      internal: false,
      mfa: true,
      confirm: 'Create',
      impact: [kind === 'support' ? 'New tickets in the selected queue can use this category when it is enabled.' : 'New reports about the selected target types can use this reason when it is enabled.'],
      validate: (fv) => {
        const e = validateValues(kind, fv.values, true);
        return Object.keys(e).length ? Object.fromEntries(Object.entries(e).map(([k, m]) => [k, t(m as TKey)])) : null;
      },
      conflictMessage: conflictMessage(kind, true),
      run: async (fv) => {
        const body = createBody(kind, fv.values, fv.reason);
        const out =
          kind === 'support'
            ? await tr.catalogs.createSupportCategory(body as T.SupportCategoryCreateBody, { idempotencyKey: fv.idempotencyKey })
            : await tr.catalogs.createModerationReason(body as T.ModerationReasonCreateBody, { idempotencyKey: fv.idempotencyKey });
        await refresh();
        return { kind: 'confirmed', reference: out.key };
      },
    });

  const openEdit = (item: Item) => {
    let removedTargets = false;
    flow({
      title: 'Edit',
      action: `catalog.${kind}.update`,
      targetId: item.id,
      revision: item.revision,
      target: <Ltr>{item.key}</Ltr>,
      current: [
        ['Status', <Availability key="s" item={item} />],
        ...(kind === 'support' && 'queueId' in item ? [['Queue', queueName(item.queueId)?.name ?? <Ltr key="q">{item.queueId}</Ltr>] as [TKey, React.ReactNode]] : []),
      ],
      initial: initialValues(item),
      fields: editorFields(false, item),
      publicReason: false,
      internal: false,
      mfa: true,
      confirm: 'Save changes',
      impact: ['Only new tickets, reports and selection lists use the updated values. Existing records keep what they captured.'],
      validate: (fv) => {
        const e = validateValues(kind, fv.values, false);
        return Object.keys(e).length ? Object.fromEntries(Object.entries(e).map(([k, m]) => [k, t(m as TKey)])) : null;
      },
      conflictMessage: conflictMessage(kind, false, () => removedTargets),
      onConflict: () => void refresh(),
      run: async (fv) => {
        removedTargets = 'targetKinds' in item && item.targetKinds.some((k) => !kindsOf(fv.values).includes(k));
        await save(item, patchBody(kind, fv.values, item, fv.reason), fv.idempotencyKey);
      },
    });
  };

  const openArchive = (item: Item) => {
    const archiving = item.archivedAt === null;
    flow({
      title: archiving ? 'Archive' : 'Restore',
      action: `catalog.${kind}.${archiving ? 'archive' : 'restore'}`,
      targetId: item.id,
      revision: item.revision,
      target: <Ltr>{item.key}</Ltr>,
      current: [['Status', <Availability key="s" item={item} />]],
      publicReason: false,
      internal: false,
      mfa: true,
      danger: archiving,
      confirm: archiving ? 'Archive' : 'Restore',
      impact: [
        archiving
          ? 'The item is hidden from new tickets and reports. It is not deleted, and existing records keep their reference and captured name.'
          : 'The item becomes selectable again when it is also enabled. The original archive time is cleared.',
      ],
      onConflict: () => void refresh(),
      run: async (fv) => {
        await save(item, patchBody(kind, initialValues(item), item, fv.reason, archiving), fv.idempotencyKey);
      },
    });
  };

  const save = async (item: Item, body: T.SupportCategoryPatchBody | T.ModerationReasonPatchBody, idempotencyKey: string) => {
    if (kind === 'support') await tr.catalogs.updateSupportCategory(item.id, body as T.SupportCategoryPatchBody, { idempotencyKey });
    else await tr.catalogs.updateModerationReason(item.id, body as T.ModerationReasonPatchBody, { idempotencyKey });
    await refresh();
  };

  const filters =
    kind === 'support'
      ? [{ k: 'queueId', l: 'Queue' as TKey, o: [['', 'All queues'] as [string, TKey], ...(queues.data?.items ?? []).map((x): [string, TKey] => [x.id, x.name as TKey])] }]
      : [{ k: 'kind', l: 'Target type' as TKey, o: [['', 'All target types'] as [string, TKey], ...TARGET_KINDS.map((k): [string, TKey] => [k, contractLabel(k, lang) as TKey])] }];

  return (
    <Frame onRefresh={() => void list.refetch()} refreshing={list.isFetching} updatedAt={list.dataUpdatedAt} actions={<ActBtn label={copy.create} icon="plus" variant="primary" perm={copy.perm} onClick={openCreate} />}>
      <Box tone="info">{t(copy.notice)}</Box>
      {kind === 'support' && queues.isError ? <Box tone="warning">{t('Queue names are unavailable; queue IDs are shown instead.')}</Box> : null}
      <PageState q={list}>
        {(data) => (
          <DTable<Item>
            title={copy.title}
            rows={data.items}
            pager={pager}
            nextCursor={data.nextCursor}
            total={null}
            filters={filters}
            filtered={!!filter}
            onClear={() => reset()}
            emptyTitle={filter ? undefined : 'No catalog items yet'}
            emptyText={filter ? undefined : 'Create the first item. Until then, new records use free-text legacy values where the client still allows them.'}
            cols={[
              {
                k: 'name',
                l: 'Name',
                r: (row) => (
                  <div className="col" style={{ gap: 2, minWidth: 0 }}>
                    <span dir="auto" style={{ overflowWrap: 'anywhere' }}>
                      {translation(row, lang)?.name ?? row.name}
                    </span>
                    <Ltr className="sub mono">{row.key}</Ltr>
                  </div>
                ),
              },
              kind === 'support'
                ? {
                    k: 'queueId',
                    l: 'Queue',
                    r: (row) => {
                      const queue = 'queueId' in row ? queueName(row.queueId) : undefined;
                      return queue ? (
                        <span className="row wrap" style={{ gap: 6 }}>
                          <span dir="auto">{queue.name}</span>
                          {queue.active ? null : <Tag label="Inactive queue" tone="warn" />}
                        </span>
                      ) : (
                        <Ltr className="mono">{'queueId' in row ? row.queueId : ''}</Ltr>
                      );
                    },
                  }
                : {
                    k: 'targetKinds',
                    l: 'Target types',
                    r: (row) => (
                      <span className="row wrap" style={{ gap: 4 }}>
                        {'targetKinds' in row ? row.targetKinds.map((k) => <Tag key={k} raw label={contractLabel(k, lang)} />) : null}
                      </span>
                    ),
                  },
              {
                k: 'translations',
                l: 'Translations',
                r: (row) => (
                  <span className="row wrap" style={{ gap: 4 }}>
                    {row.translations.length ? row.translations.map((x) => <Tag key={x.locale} raw label={x.locale.toUpperCase()} />) : <span className="sub">{t('Default only')}</span>}
                  </span>
                ),
              },
              { k: 'status', l: 'Status', r: (row) => <Availability item={row} /> },
              { k: 'position', l: 'Order', num: true, r: (row) => <Ltr>{row.position}</Ltr> },
              { k: 'revision', l: 'Revision', num: true, r: (row) => <Ltr>{row.revision}</Ltr> },
              { k: 'createdAt', l: 'Created', r: (row) => <Time iso={row.createdAt} /> },
            ]}
            actions={(row) => (
              <span className="row" style={{ gap: 6 }}>
                <ActBtn label="Edit" perm={copy.perm} onClick={() => openEdit(row)} />
                <ActBtn label={row.archivedAt === null ? 'Archive' : 'Restore'} perm={copy.perm} onClick={() => openArchive(row)} />
              </span>
            )}
          />
        )}
      </PageState>
      {kind === 'support' ? null : (
        <Box tone="info">{t('Reason metadata does not grant access to reported content. Content and evidence stay available only through the authorized case operations.')}</Box>
      )}
    </Frame>
  );
}

/** Archived is retired but retained; disabled is hidden from new selections. Neither deletes historical references. */
export function Availability({ item }: { item: Item }) {
  if (item.archivedAt !== null)
    return (
      <span className="row wrap" style={{ gap: 4 }}>
        <Tag label="Archived" tone="warn" />
        <Time iso={item.archivedAt} />
      </span>
    );
  return item.enabled ? <Tag label="Offered" tone="ok" dot /> : <Tag label="Disabled" />;
}
