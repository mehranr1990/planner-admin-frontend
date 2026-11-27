import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { ComposePage, TemplatePage, forbiddenVars } from '@/views/communications';
import { AppealsPage, ModerationCasePage, TicketPage } from '@/views/support';
import { renderPage, resetMock, signInMock } from './utils';

beforeEach(() => resetMock());

describe('Communications', () => {
  it('rejects template variables outside the allowlist', () => {
    expect(forbiddenVars('Hi {{user.first_name}} {{user.password}}')).toEqual(['user.password']);
    expect(forbiddenVars('{{ suspension.reason }}')).toEqual([]);
  });

  it('template publish is blocked while a forbidden variable is present', async () => {
    await signInMock();
    renderPage(<TemplatePage />, { routePath: '/communications/templates/[id]', params: { id: 'tpl_3' } });
    const publish = await screen.findByRole('button', { name: 'Publish new version' });
    expect((publish as HTMLButtonElement).disabled).toBe(true);
  });

  it('Push cannot be selected; global broadcast requires second approval', async () => {
    const user = userEvent.setup();
    await signInMock();
    renderPage(<ComposePage />, { routePath: '/communications/compose' });
    expect(((await screen.findByRole('button', { name: 'Push (not configured)' })) as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByRole('radio', { name: /Global/ }));
    await user.click(screen.getByRole('button', { name: 'Submit for approval' }));
    expect(within(screen.getByRole('dialog')).getByText(/Second-operator approval required/)).toBeTruthy();
  });
});

describe('Support', () => {
  it('internal notes are visibly separated from public replies', async () => {
    const user = userEvent.setup();
    await signInMock();
    renderPage(<TicketPage />, { routePath: '/support/[ticketId]', params: { ticketId: 'TCK-4811' } });
    expect(await screen.findByText('Checked metadata only: 10/10 seats, owner is the requester. No bug. Never shown to the customer.')).toBeTruthy();
    expect(screen.getAllByText('Internal note').length).toBeGreaterThan(0);
    await user.click(screen.getByRole('tab', { name: 'Internal note' }));
    expect(screen.getByText(/never included in customer emails/)).toBeTruthy();
    expect((screen.getByRole('checkbox', { name: 'Also send by email' }) as HTMLInputElement).disabled).toBe(true);
  });
});

describe('Moderation', () => {
  it('the reported item is hidden until an audited view is requested', async () => {
    const user = userEvent.setup();
    await signInMock();
    renderPage(<ModerationCasePage />, { routePath: '/moderation/[caseId]', params: { caseId: 'MOD-1188' } });
    const view = await screen.findByRole('button', { name: 'View reported item (audited)' });
    expect(screen.queryByText('Claim your team prize!!!')).toBeNull();
    await user.click(view);
    expect(await screen.findByText('Claim your team prize!!!')).toBeTruthy();
  });

  it('the original reviewer cannot be assigned to the appeal', async () => {
    const user = userEvent.setup();
    await signInMock();
    renderPage(<AppealsPage />, { routePath: '/moderation/appeals' });
    const table = await screen.findByRole('table');
    await user.click(within(table).getAllByRole('button', { name: 'Assign reviewer' })[0]);
    const d = screen.getByRole('dialog');
    const select = within(d).getByRole('combobox');
    const opt = [...(select as HTMLSelectElement).options].find((o) => /not eligible/.test(o.text))!;
    await user.selectOptions(select, opt.value);
    await waitFor(() => expect((within(d).getByRole('button', { name: 'Assign' }) as HTMLButtonElement).disabled).toBe(true));
  });
});
