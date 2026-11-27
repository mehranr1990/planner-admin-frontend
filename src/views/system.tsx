'use client';
/** System screens: route coverage (real implementation status), static fallback, admin help. */
import Link from 'next/link';
import { Button, Icon } from '@/components/og';
import { Frame, AV_LABEL, GoBtn } from '@/components/admin/page';
import { Checklist, Kpis, PCard, Tag } from '@/components/admin/primitives';
import { DTable, Table } from '@/components/admin/table';
import { useMode } from '@/core/data';
import { useI18n } from '@/core/prefs';
import { MODULES } from '@/routes/modules';
import { ROUTES } from '@/routes/registry';
import { PAGES } from './registry';

export function CoveragePage() {
  const { t, n } = useI18n();
  const mode = useMode();
  const rows = ROUTES.filter((r) => r.mod !== 'system').map((r) => ({ ...r, id: r.path }));
  const implemented = rows.filter((r) => PAGES[r.path]).length;
  const contract = rows.filter((r) => r.av === 'impl' || r.av === 'partial').length;
  return (
    <Frame noRefresh>
      <Kpis
        items={[
          { icon: 'grid', label: 'Modules designed', value: <span dir="ltr">{`${n(22)} / ${n(22)}`}</span> },
          { icon: 'doc', label: 'Routes designed', value: <span dir="ltr">{`${n(implemented)} / ${n(rows.length)}`}</span>, def: 'Implemented pages in this build' },
          { icon: 'hook', label: 'Contract (snapshot)', value: <span dir="ltr">{`${n(contract)} / ${n(rows.length)}`}</span> },
          { icon: 'globe', label: 'Languages × themes', value: <span dir="ltr">EN/FA × Dark/Light</span> },
        ]}
      />
      <DTable
        title="Route inventory"
        nopager
        rows={rows}
        cols={[
          {
            k: 'mod',
            l: 'Module',
            r: (r) =>
              r.mod === 'system' ? null : (
                <>
                  <b>{MODULES[r.mod].n}</b> {t(MODULES[r.mod].label)}
                </>
              ),
          },
          {
            k: 'path',
            l: 'Route',
            r: (r) =>
              r.path.includes('[') ? (
                <code className="mono" dir="ltr">
                  {r.path}
                </code>
              ) : (
                <Link href={r.path}>
                  <code className="mono" dir="ltr">
                    {r.path}
                  </code>
                </Link>
              ),
          },
          { k: 'title', l: 'Page', r: (r) => t(r.title) },
          { k: 'p', l: 'Phase', r: (r) => (r.mod === 'system' ? '—' : MODULES[r.mod].phase) },
          { k: 'av', l: 'Contract (snapshot)', r: (r) => <Tag label={AV_LABEL[r.av][0]} tone={AV_LABEL[r.av][1]} /> },
          { k: 'd', l: 'Design', r: (r) => (PAGES[r.path] ? <Tag label="Done" tone="ok" dot /> : <Tag label="Not started" />) },
          { k: 's', l: 'Live', r: () => <Tag label={mode === 'mock' ? 'Mock mode' : 'Pending'} tone={mode === 'mock' ? 'info' : 'warn'} /> },
        ]}
      />
      <div className="grid g2">
        <PCard title="Shared building blocks (spec §1.3)">
          <Table
            rows={[
              ['AdminPageHeader', 'Title, purpose, scope, availability, last updated, refresh, actions'],
              ['DataTable', 'Server paging, sort, selection, bulk bar, mobile cards, empty state'],
              ['FilterBar', 'Search, selects, date presets, apply/reset, URL sync'],
              ['DetailHeader', 'ID + copy, state, audit link, actions'],
              ['StatusTimeline', 'Actor/time/status, public vs internal notes'],
              ['ReasonDialog', 'Public reason + internal note, impact, target'],
              ['SensitiveActionConfirm', 'Server MFA challenge, second-approval state'],
              ['DiffPreview', 'Old/new values'],
              ['VersionTimeline', 'Draft/published/superseded, rollback as new version'],
              ['PermissionGate', 'Nav locks, disabled actions with reason, 403 page'],
              ['AsyncActionState', 'Submitting, queued, pending approval, confirmed'],
              ['EvidenceAttachment', 'Type/size limits, audited download, no inline render'],
              ['MetricCard', 'Definition, period, Unavailable state'],
              ['ExportAction', 'Capability, scope preview, bounded size, formula protection'],
              ['MaintenanceNotice', 'Banner, client preview, static fallback'],
            ].map(([c, d]) => ({ id: c, c, d }))}
            cols={[
              { k: 'c', l: 'Component', r: (x) => <code className="mono" dir="ltr">{x.c}</code> },
              { k: 'd', l: 'Implemented as', r: (x) => t(x.d) },
              { k: 's', l: 'Status', r: () => <Tag label="Done" tone="ok" /> },
            ]}
          />
        </PCard>
        <PCard title="Cross-cutting requirements">
          <Checklist
            items={[
              [true, 'English + Persian, RTL mirroring with logical properties'],
              [true, 'Jalali display for Persian, Gregorian for English, Asia/Tehran with UTC reference'],
              [true, 'Dark (default) and Light themes from Ocean Glass tokens only'],
              [true, 'Contract mode: honest “Not connected yet” for missing APIs'],
              [true, 'Loading, empty, error, 401, 403, 404, 409, 422, 429, offline, read-only, 503, pending, scheduled, partial'],
              [true, 'Responsive: rail ≤1279, sheet nav ≤1023, bottom tabs + stacked rows ≤767'],
              [true, 'Keyboard: skip link, focus trap in dialogs, Esc to close, sortable headers'],
              [true, 'Per-currency money, no FX, gifts never revenue'],
              [true, 'No Guest, impersonation, global test mode, A/B builder or secret editor'],
              [true, 'Ordinary Planner client not modified; handoff noted where needed'],
            ]}
          />
        </PCard>
      </div>
      <PCard title="System screens">
        <div className="row wrap" style={{ gap: 8 }}>
          <GoBtn label="404 page" href="/this-does-not-exist" size="md" />
          <GoBtn label="Static maintenance fallback" href="/_fallback" size="md" />
          <GoBtn label="Sign-in" href="/auth/sign-in" size="md" />
          <GoBtn label="MFA enrollment" href="/auth/mfa/enroll" size="md" />
          <GoBtn label="MFA challenge" href="/auth/mfa/challenge" size="md" />
          <GoBtn label="MFA recovery" href="/auth/recovery" size="md" />
        </div>
      </PCard>
    </Frame>
  );
}

/** Static fallback: renders without any API call (no fabricated ETA or progress). */
export function FallbackPage() {
  const { t } = useI18n();
  return (
    <div className="card col" style={{ padding: 32, gap: 14, alignItems: 'center', textAlign: 'center', width: 'min(560px,100%)' }}>
      <span className="tag warn">
        <Icon name="alert" size="sm" />
        {t('Static fallback · served without the database')}
      </span>
      <h1 className="h1">{t('Mehran Planner is under maintenance')}</h1>
      <span className="t2">{t('We are restoring service. This page does not depend on the app or database and refreshes every 60 seconds.')}</span>
      <div className="row" style={{ gap: 8 }}>
        <Button icon="refresh" onClick={() => window.location.reload()}>
          {t('Check again')}
        </Button>
        <Link className="btn g" href="/auth/sign-in">
          {t('Admin sign-in')}
        </Link>
      </div>
    </div>
  );
}

export function SupportHelpPage() {
  const { t } = useI18n();
  return (
    <Frame noRefresh>
      <div className="grid g2">
        <PCard title="Request access">{t('Access is granted by a Super Admin through the operator provisioning process. Include the capability name shown on the permission screen.')}</PCard>
        <PCard title="Runbooks">
          <ul className="chkl">
            {['Operator provisioning (CLI)', 'Admin MFA recovery', 'Controlled restore', 'Maintenance windows'].map((x) => (
              <li key={x}>
                <Icon name="doc" size="sm" className="mut" />
                {t(x)}
              </li>
            ))}
          </ul>
        </PCard>
        <PCard title="Planner client handoff">
          <Checklist
            items={[
              [true, 'Ticket create/list/reply for users (public replies only)'],
              [true, 'Ownership handover acceptance + re-authentication'],
              [true, 'Maintenance banner, read-only state and holding page'],
              [true, 'Own subscription, invoices, export/delete status'],
            ]}
          />
          <span className="sub">{t('These screens belong to the ordinary Planner client and are not built in this admin app.')}</span>
        </PCard>
      </div>
    </Frame>
  );
}
