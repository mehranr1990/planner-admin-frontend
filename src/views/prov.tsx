'use client';
/**
 * Preserved development prototype toolkit. The route registry selects the
 * published Live workflows separately. These fixture keys never reach Live;
 * prototype-only actions remain disabled outside isolated Mock development.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, type ReactNode } from 'react';
import { Button } from '@/components/og';
import { useFlow, type FlowSpec } from '@/components/admin/flow';
import { ActBtn, ContractGate, Frame, PageState, type FrameProps } from '@/components/admin/page';
import { Box, Kv, PCard, Tag, Time } from '@/components/admin/primitives';
import { useToast } from '@/components/admin/overlay';
import { VersionTimeline } from '@/components/admin/detail';
import { useMode, useProvisional, useTransport, useUrlQuery } from '@/core/data';
import { useI18n, type TKey } from '@/core/prefs';

/** Page frame + contract gate + state matrix around a fixture-backed read. */
export function ProvPage<D>({
  fixture,
  params,
  children,
  ...frame
}: Omit<FrameProps, 'children' | 'onRefresh' | 'refreshing' | 'updatedAt'> & { fixture: string; params?: Record<string, unknown>; children: (d: D) => ReactNode }) {
  const q = useProvisional<D>(fixture, params);
  return (
    <Frame {...frame} onRefresh={() => void q.refetch()} refreshing={q.isFetching} updatedAt={q.dataUpdatedAt || undefined}>
      <ContractGate>
        <PageState q={q}>{children}</PageState>
      </ContractGate>
    </Frame>
  );
}

/** Mutation button for an uncontracted operation: disabled in Live with the reason. */
export function PBtn(p: Omit<Parameters<typeof ActBtn>[0], 'connected'>) {
  const connected = useMode() === 'mock';
  return <ActBtn {...p} connected={connected} />;
}

export interface ProvFlowSpec extends Omit<FlowSpec, 'run' | 'action'> {
  op: string;
  /** Extra input for the mock handler (state transition). */
  input?: Record<string, unknown>;
}

/** Opens the sensitive-action flow and sends it through provisional.mutate. */
export function useProvFlow(): (s: ProvFlowSpec) => void {
  const flow = useFlow();
  const tr = useTransport();
  const qc = useQueryClient();
  return (s) =>
    flow({
      ...s,
      action: s.op,
      run: async (v) => {
        const o = await tr.provisional.mutate(s.op, s.targetId ?? (typeof s.target === 'string' ? s.target : s.op), { ...s.input, ...v.values, reason: v.reason, note: v.note });
        return { kind: o.status, reference: o.reference };
      },
      onDone: (o) => {
        void qc.invalidateQueries({ queryKey: ['provisional'] });
        s.onDone?.(o);
      },
    });
}

/** Simple (no-reason) provisional mutation with toast feedback, e.g. "Save draft". */
export function useProvAction(): (op: string, target: string, done?: TKey, input?: Record<string, unknown>) => Promise<void> {
  const tr = useTransport();
  const qc = useQueryClient();
  const toast = useToast();
  const { t } = useI18n();
  return async (op, target, done = 'Saved as draft', input) => {
    try {
      const o = await tr.provisional.mutate(op, target, input);
      void qc.invalidateQueries({ queryKey: ['provisional'] });
      toast(o.status === 'confirmed' ? `${t(done)} · ${t('Audit')} ${o.reference}` : `${t(o.status === 'pending_approval' ? 'Pending approval' : o.status === 'queued' ? 'Queued, not completed' : 'Scheduled')} · ${o.reference}`, o.status === 'confirmed' ? undefined : 'info');
    } catch (e) {
      toast((e as Error).message, 'danger');
    }
  };
}

/** URL-synced client-side filtering for fixture lists (Mock only; Live never loads them). */
export function useFilteredRows<R extends object>(rows: R[] | undefined, keys: string[], searchKeys: string[] = []): { rows: R[]; filtered: boolean; reset: () => void } {
  const { q, reset } = useUrlQuery();
  return useMemo(() => {
    let out = rows ?? [];
    let filtered = false;
    for (const k of keys) {
      const v = q[k];
      if (v && v !== 'all') {
        filtered = true;
        out = out.filter((r) => String((r as Record<string, unknown>)[k]).toLowerCase() === v.toLowerCase());
      }
    }
    const s = q.search?.trim().toLowerCase();
    if (s) {
      filtered = true;
      out = out.filter((r) => (searchKeys.length ? searchKeys : Object.keys(r)).some((k) => JSON.stringify((r as Record<string, unknown>)[k] ?? '').toLowerCase().includes(s)));
    }
    return { rows: out, filtered, reset: () => reset() };
  }, [rows, keys, searchKeys, q, reset]);
}

export interface PolicyVersion {
  v: string;
  state: string;
  actor: string;
  at: string;
  note?: TKey;
}

/** PolicyEditor: draft → validate → simulate → publish (approval) + immutable version history. */
export function PolicyEditor({
  name,
  op,
  base = 'v7',
  approval,
  versions,
  body,
  impact,
}: {
  name: TKey;
  op: string;
  base?: string;
  approval?: boolean;
  versions: PolicyVersion[];
  body: ReactNode;
  impact?: ReactNode;
}) {
  const { t, tf } = useI18n();
  const [simmed, setSimmed] = useState(false);
  const [valid, setValid] = useState(false);
  const pflow = useProvFlow();
  const act = useProvAction();
  const draft = versions.find((x) => x.state === 'draft')?.v ?? 'draft';
  const prev = versions.filter((x) => x.state === 'superseded')[0]?.v;
  const next = `v${Math.max(...versions.map((x) => Number(x.v.replace(/\D/g, '')) || 0)) + 1}`;
  return (
    <div className="split">
      <div className="col" style={{ gap: 16 }}>
        {body}
        <PCard
          title="Impact preview"
          sub={t('Simulated against current data before publishing')}
          actions={
            <PBtn
              label="Run simulation"
              icon="play"
              onClick={async () => {
                await act(`${op}.simulate`, name, 'Simulation finished · read-only, nothing changed');
                setSimmed(true);
              }}
            />
          }
        >
          {simmed && impact ? impact : <Box tone="info">{t('Run a simulation to see what this draft would change.')}</Box>}
        </PCard>
      </div>
      <div className="col" style={{ gap: 16 }}>
        <PCard title="Draft status">
          <Kv
            pairs={[
              ['Editing', <Tag key="e" label="Draft" dot />],
              ['Based on', `${t('Version')} ${base} (${t('published')})`],
              ['Validation', valid ? <Tag key="v" label="Passed" tone="ok" dot /> : <Tag key="v" label="Not run" />],
              ['Approval', approval ? <Tag key="a" label="Second approval required" tone="warn" /> : <Tag key="a" label="Not required" />],
            ]}
          />
          <div className="row wrap" style={{ gap: 8 }}>
            <PBtn
              label="Validate"
              onClick={async () => {
                await act(`${op}.validate`, name, 'Validation passed');
                setValid(true);
              }}
            />
            <PBtn label="Save draft" onClick={() => void act(`${op}.saveDraft`, name)} />
            <PBtn
              label={approval ? 'Submit for approval' : 'Publish'}
              variant="primary"
              onClick={() =>
                pflow({
                  title: 'Publish new version',
                  op: `${op}.publish`,
                  target: `${t(name)} ${draft}`,
                  impact: [tf('A new immutable version is created; {v} becomes superseded', { v: base }), 'Change applies only from the effective date; it is never backdated', 'Cache invalidation is triggered and audited'],
                  approval,
                  mfa: true,
                  confirm: approval ? 'Submit for approval' : 'Publish',
                  publicReason: false,
                })
              }
            />
          </div>
        </PCard>
        <PCard title="Version history" sub={t('Published versions are immutable. Rollback creates a new version.')}>
          <VersionTimeline versions={versions} />
          {prev ? (
            <PBtn
              label={tf('Roll back to {v} as new version', { v: prev }) as TKey}
              variant="ghost"
              icon="undo"
              onClick={() =>
                pflow({
                  title: 'Roll back as new version',
                  op: `${op}.rollback`,
                  target: `${prev} → ${next}`,
                  impact: [tf('History is preserved: {next} copies the values of {prev}', { next, prev })],
                  publicReason: false,
                  confirm: 'Create rollback version',
                })
              }
            />
          ) : null}
        </PCard>
      </div>
    </div>
  );
}

export function WhenTime({ iso }: { iso?: string | null }) {
  return iso ? <Time iso={iso} /> : <>—</>;
}

export { Button };
