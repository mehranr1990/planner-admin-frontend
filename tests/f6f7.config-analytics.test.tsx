import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useMutationBlock } from '@/components/admin/page';
import { setMaintenanceMode } from '@/core/maintenance';
import { EvaluatorPage, FlagsPage, MaintenancePage } from '@/views/configuration';
import { RetentionPage, RevenueAnalysisPage } from '@/views/analytics';
import { renderPage, resetMock, signInMock } from './utils';

beforeEach(() => {
  resetMock();
  setMaintenanceMode('off');
});

function Probe() {
  const why = useMutationBlock({});
  return <span>block:{why || 'none'}</span>;
}

describe('Feature flags', () => {
  it('kill switch requires recent-MFA confirmation and flips the flag', async () => {
    const user = userEvent.setup();
    await signInMock();
    renderPage(<FlagsPage />, { routePath: '/feature-flags' });
    const table = await screen.findByRole('table');
    await user.click(within(table).getAllByRole('button', { name: 'Emergency off' })[0]);
    const d = screen.getByRole('dialog');
    expect(within(d).getByText('Recent MFA required')).toBeTruthy();
    await user.type(within(d).getByRole('textbox', { name: /Reason/ }), 'Error spike');
    await user.click(within(d).getByRole('button', { name: 'Turn off now' }));
    await waitFor(() => expect(within(screen.getByRole('table')).getAllByText('Kill switch').length).toBeGreaterThan(1));
  });

  it('evaluator is read-only and needs a target', async () => {
    await signInMock();
    renderPage(<EvaluatorPage />, { routePath: '/feature-flags/evaluator' });
    expect(((await screen.findByRole('button', { name: 'Evaluate' })) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Evaluation is read-only and never changes the flag.')).toBeTruthy();
  });
});

describe('Maintenance', () => {
  it('reopen is health-gated and read-only maintenance disables admin mutations', async () => {
    const user = userEvent.setup();
    await signInMock();
    renderPage(
      <>
        <MaintenancePage />
        <Probe />
      </>,
      { routePath: '/settings/maintenance' },
    );
    expect(await screen.findByText('block:none')).toBeTruthy();
    setMaintenanceMode('readonly');
    expect(await screen.findByText(/block:Disabled: read-only maintenance/)).toBeTruthy();
    setMaintenanceMode('off');
    await user.click(await screen.findByRole('button', { name: 'Activate now' }));
    expect(within(screen.getByRole('dialog')).getByText('Never reopens automatically at the ETA')).toBeTruthy();
  });
});

describe('Analytics privacy and currency rules', () => {
  it('redacts cohorts under 20 users', async () => {
    await signInMock();
    renderPage(<RetentionPage />, { routePath: '/analytics/retention' });
    expect(await screen.findByText('Redacted')).toBeTruthy();
  });

  it('revenue analysis is per currency with no conversion', async () => {
    const user = userEvent.setup();
    await signInMock();
    renderPage(<RevenueAnalysisPage />, { routePath: '/analytics/revenue' });
    expect(await screen.findByText('MRR (EUR)')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'IRR' }));
    expect(await screen.findByText('MRR (IRR)')).toBeTruthy();
    expect(screen.getByText('No automatic currency conversion is applied.')).toBeTruthy();
  });
});
