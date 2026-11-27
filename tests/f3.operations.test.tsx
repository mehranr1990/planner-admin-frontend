import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { IncidentPage, JobsPage, PrivateFilesPage, RestorePage, HealthAlertsPage } from '@/views/operations';
import { renderPage, resetMock, signInMock } from './utils';

beforeEach(() => resetMock());

describe('Operations (mock)', () => {
  it('jobs: only allowlisted jobs offer actions; retry shows risk class and idempotency', async () => {
    const user = userEvent.setup();
    await signInMock();
    renderPage(<JobsPage />, { routePath: '/operations/jobs' });
    const table = await screen.findByRole('table');
    expect(within(table).getAllByText('Not allowlisted').length).toBeGreaterThan(0);
    await user.click(within(table).getAllByRole('button', { name: 'Retry' })[0]);
    const d = screen.getByRole('dialog');
    expect(within(d).getByText('Money-changing')).toBeTruthy();
    expect(within(d).getByText('Guaranteed by job key')).toBeTruthy();
    await user.type(within(d).getByRole('textbox', { name: /Reason/ }), 'Provider recovered');
    await user.click(within(d).getByRole('button', { name: 'Retry once' }));
    expect(await screen.findByText(/Queued, not completed/)).toBeTruthy();
  });

  it('incident resolve stays disabled until health evidence passes', async () => {
    const user = userEvent.setup();
    await signInMock();
    renderPage(<IncidentPage />, { routePath: '/operations/health/incidents/[id]', params: { id: 'INC-0193' } });
    await user.click(await screen.findByRole('button', { name: 'Resolve' }));
    const d = screen.getByRole('dialog');
    expect(within(d).getByText(/Resolve stays disabled until all checks pass/)).toBeTruthy();
    expect((within(d).getByRole('button', { name: 'Resolve' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('critical operational alerts cannot be silenced', async () => {
    await signInMock();
    renderPage(<HealthAlertsPage />, { routePath: '/operations/health/alerts' });
    const table = await screen.findByRole('table');
    const silence = within(table).getAllByRole('button', { name: 'Silence' });
    expect(silence.some((b) => (b as HTMLButtonElement).disabled && /cannot be silenced/.test(b.getAttribute('title') ?? ''))).toBe(true);
  });

  it('private files: requires one exact target and a reason; wildcards are rejected', async () => {
    const user = userEvent.setup();
    await signInMock();
    renderPage(<PrivateFilesPage />, { routePath: '/operations/storage/files' });
    const check = await screen.findByRole('button', { name: 'Check authorization' });
    await user.type(screen.getByRole('textbox', { name: /File ID/ }), 'fil_*');
    await user.type(screen.getByRole('textbox', { name: /Access reason/ }), 'TCK-4811');
    expect((check as HTMLButtonElement).disabled).toBe(true);
    await user.clear(screen.getByRole('textbox', { name: /File ID/ }));
    await user.type(screen.getByRole('textbox', { name: /File ID/ }), 'fil_9Q2mK7xP3d');
    await waitFor(() => expect((check as HTMLButtonElement).disabled).toBe(false));
    await user.click(check);
    expect(await screen.findByText('File metadata (minimal)')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'View (audited)' })).toBeTruthy();
  });

  it('restore page never offers a live restore button', async () => {
    await signInMock();
    renderPage(<RestorePage />, { routePath: '/operations/backups/restore' });
    expect(await screen.findByText('There is no button that restores the live database from the browser.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Restore$/ })).toBeNull();
  });
});
