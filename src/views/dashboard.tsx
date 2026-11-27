'use client';
/** 02 Dashboard (P1) — GET /api/v1/admin/dashboard (+ /export). */
import Link from 'next/link';
import { useState } from 'react';
import { Button, Icon } from '@/components/og';
import { BarChart, LineChart } from '@/components/admin/charts';
import { ExportAction } from '@/components/admin/detail';
import { Fld, Inp, Seg } from '@/components/admin/forms';
import { Frame, GoBtn, PageState } from '@/components/admin/page';
import { Eyebrow, Kpis, Kv, Ltr, PCard, Tag, Time } from '@/components/admin/primitives';
import type { DashboardQuery } from '@/api/types';
import { useAdminQuery, useTransport } from '@/core/data';
import { useI18n, usePrefs } from '@/core/prefs';
import { formatDayLabel, zonedLocalToUtc } from '@/lib/format';

type Range = NonNullable<DashboardQuery['range']>;

export function DashboardPage() {
  const { t, tf, n, fmt } = useI18n();
  const { prefs } = usePrefs();
  const tr = useTransport();
  const [range, setRange] = useState<Range>('30d');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [applied, setApplied] = useState<{ from?: string; until?: string }>({});
  const query: DashboardQuery = range === 'custom' ? { range, ...applied } : { range };
  const ready = range !== 'custom' || (!!applied.from && !!applied.until);
  const q = useAdminQuery(['dashboard', query], (signal) => tr.dashboard.get(query, { signal }), { enabled: ready });
  const dayLabel = (d: string) => formatDayLabel(fmt, new Date(`${d}T12:00:00Z`));

  return (
    <Frame
      onRefresh={() => void q.refetch()}
      refreshing={q.isFetching}
      updatedAt={q.dataUpdatedAt || undefined}
      actions={
        <>
          <Seg
            label="Date range"
            value={range}
            onValue={(v) => setRange(v as Range)}
            opts={[
              ['today', 'Today'],
              ['7d', '7 days'],
              ['30d', '30 days'],
              ['90d', '90 days'],
              ['custom', 'Custom'],
            ]}
          />
          <ExportAction name="Dashboard metrics" perm="admin.dashboard.export" scope={`/dashboard?range=${range}`} cols="day, registrations, workspaces" run={() => tr.dashboard.exportCsv(query)} fileName={`dashboard-${range}.csv`} />
        </>
      }
    >
      {range === 'custom' ? (
        <PCard>
          <form
            className="row wrap"
            style={{ gap: 10, alignItems: 'flex-end' }}
            onSubmit={(e) => {
              e.preventDefault();
              const f = zonedLocalToUtc(`${from}T00:00`, prefs.tz);
              const u = zonedLocalToUtc(`${to}T00:00`, prefs.tz);
              if (f && u) setApplied({ from: f, until: new Date(new Date(u).getTime() + 86400e3).toISOString() });
            }}
          >
            <Fld label="From">
              <Inp type="date" value={from} onValue={setFrom} ltr required />
            </Fld>
            <Fld label="To">
              <Inp type="date" value={to} onValue={setTo} ltr required />
            </Fld>
            <span className="sub" dir="ltr">
              {prefs.tz}
            </span>
            <Button type="submit" variant="primary" disabled={!from || !to || from > to}>
              {t('Apply range')}
            </Button>
          </form>
        </PCard>
      ) : null}
      {!ready ? null : (
        <PageState q={q}>
          {(d) => {
            const inv = (s: string) => d.workspaces?.invitations?.find((x) => x.state === s)?._count;
            const labels = (d.users?.registrations ?? []).map((x) => dayLabel(x.day));
            return (
              <>
                <div className="row wrap metaline">
                  <span className="tag info">{t('Snapshot')}</span>
                  <span>
                    {t('User and Workspace totals are as of')} <Time iso={new Date(q.dataUpdatedAt).toISOString()} />
                  </span>
                  <span className="tag">{t('Time window')}</span>
                  <span>
                    {t('Growth charts cover the selected period')} · <Ltr>[{d.range.from.slice(0, 16)}Z, {d.range.until.slice(0, 16)}Z)</Ltr>
                  </span>
                </div>
                <Eyebrow>Users</Eyebrow>
                <Kpis
                  items={[
                    { icon: 'users', label: 'Total users (snapshot)', value: d.users ? n(d.users.total) : null, href: '/users', def: 'All registered accounts, any status' },
                    { icon: 'checkc', label: 'Active users (snapshot)', value: d.users ? n(d.users.active) : null, href: '/users?status=ACTIVE' },
                    { icon: 'pause', label: 'Inactive (snapshot)', value: d.users ? n(d.users.inactive) : null, href: '/users?status=INACTIVE' },
                    { icon: 'lock', label: 'Suspended (snapshot)', value: d.users ? n(d.users.suspended) : null, href: '/users?status=SUSPENDED' },
                  ]}
                />
                <Eyebrow>Workspaces & memberships</Eyebrow>
                <Kpis
                  items={[
                    { icon: 'users', label: 'Personal Workspaces', value: d.workspaces ? n(d.workspaces.personal) : null, href: '/workspaces?type=PERSONAL' },
                    { icon: 'layers', label: 'Teams (all, including Company-owned)', value: d.workspaces ? n(d.workspaces.team) : null, href: '/workspaces?type=TEAM' },
                    { icon: 'branch', label: 'Teams (Company-owned)', na: 'Source does not separate Company-owned Teams', def: 'Logical child scopes of Companies' },
                    { icon: 'grid', label: 'Companies', value: d.workspaces ? n(d.workspaces.company) : null, href: '/workspaces?type=COMPANY' },
                    { icon: 'branch', label: 'Active memberships', value: d.workspaces?.activeMemberships != null ? n(d.workspaces.activeMemberships) : null, href: '/memberships' },
                    { icon: 'mail', label: 'Pending invitations', value: inv('PENDING') != null ? n(inv('PENDING')) : null, href: '/memberships/invitations' },
                    { icon: 'send', label: 'Invitation delivery rate', na: true, def: 'Delivery provider metrics not connected' },
                    { icon: 'clock', label: 'Expired invitations', value: inv('EXPIRED') != null ? n(inv('EXPIRED')) : null },
                  ]}
                />
                <div className="grid g2">
                  <PCard title="User registrations" sub={t('New accounts per day · selected period · UTC day boundaries')}>
                    {labels.length ? <LineChart labels={labels} series={[{ name: 'Registrations', data: d.users!.registrations.map((x) => x.count) }]} label="User registrations" /> : <span className="sub">{t('Unavailable')}</span>}
                  </PCard>
                  <PCard title="Workspace growth" sub={t('New Workspaces per day · all types (the API does not split by type)')}>
                    {d.workspaces?.growth.length ? (
                      <BarChart labels={d.workspaces.growth.map((x) => dayLabel(x.day))} series={[{ name: 'New Workspaces', data: d.workspaces.growth.map((x) => x.count) }]} label="Workspace growth" legend />
                    ) : (
                      <span className="sub">{t('Unavailable')}</span>
                    )}
                  </PCard>
                </div>
                <div className="grid g2">
                  <PCard title="Security warnings" actions={<GoBtn label="Open Security" href="/security" variant="ghost" />}>
                    {d.securityWarnings ? (
                      <Link className="row" href="/audit" style={{ gap: 10, color: 'inherit' }}>
                        <Tag label={d.securityWarnings.deniedAdminRequests > 0 ? 'Watch' : 'Info'} tone={d.securityWarnings.deniedAdminRequests > 0 ? 'warn' : 'info'} dot />
                        <span className="f1">{tf('{count} denied admin requests in the selected period', { count: n(d.securityWarnings.deniedAdminRequests) })}</span>
                        <Icon name="right" size="sm" className="flip mut" />
                      </Link>
                    ) : (
                      <span className="sub">{t('Unavailable')}</span>
                    )}
                  </PCard>
                  <PCard title="Operational warnings" actions={<GoBtn label="Open System Health" href="/operations/health" variant="ghost" />}>
                    <Link className="row" href="/operations/jobs" style={{ gap: 10, color: 'inherit' }}>
                      <Tag label={d.operationalWarnings.failedAdministrativeDeliveries > 0 ? 'Failing' : 'Healthy'} tone={d.operationalWarnings.failedAdministrativeDeliveries > 0 ? 'dng' : 'ok'} dot />
                      <span className="f1">{tf('{count} failed administrative deliveries in the selected period', { count: n(d.operationalWarnings.failedAdministrativeDeliveries) })}</span>
                      <Icon name="right" size="sm" className="flip mut" />
                    </Link>
                    {!d.usage.available ? (
                      <span className="sub">
                        <Icon name="info" size="sm" /> {t('Usage')}: {t('Unavailable')} · <span dir="auto">{d.usage.reason}</span>
                      </span>
                    ) : null}
                  </PCard>
                </div>
                <PCard title="Metric definitions">
                  <details className="def">
                    <summary>{t('Show how each metric is calculated')}</summary>
                    <Kv
                      pairs={[
                        ['Active users', t('Accounts with status Active at snapshot time. Not based on activity; see Product Analytics for DAU/MAU.')],
                        ['Teams (independent)', t('Physical Team Spaces. Company-owned Teams are logical scopes and counted separately.')],
                        ['Unavailable', t('Shown when a source does not respond or is not connected. Never displayed as zero.')],
                        ['CSV export', t('Requires admin.dashboard.export. Cells are protected against formula injection.')],
                      ]}
                    />
                  </details>
                </PCard>
              </>
            );
          }}
        </PageState>
      )}
    </Frame>
  );
}
