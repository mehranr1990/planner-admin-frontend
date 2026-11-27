'use client';
/**
 * 18 Billing (P5) — no approved contract (G-13). Rules enforced in the UI:
 * currencies are never merged or converted, gifts are never revenue, issued or
 * paid invoices are corrected only by a new version + linked adjustment, and
 * online charging stays locked off.
 */
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/og';
import { BarChart, HBars, LineChart } from '@/components/admin/charts';
import { DetailHeader, ExportAction, VersionTimeline } from '@/components/admin/detail';
import { Fld, Inp, RadioCards, Sel, Seg, Sw } from '@/components/admin/forms';
import { Dialog } from '@/components/admin/overlay';
import { GoBtn, useConnected, usePage } from '@/components/admin/page';
import { Box, Empty, IdCopy, Kpis, Kv, Ltr, Money, PCard, St, Tag, Time, Timeline } from '@/components/admin/primitives';
import { DTable, Table } from '@/components/admin/table';
import { useMode, useTransport } from '@/core/data';
import { useI18n } from '@/core/prefs';
import { formatMonthLabel } from '@/lib/format';
import { Filtered, MonetizationGate, WsLiteCell } from './commerce';
import { PBtn, ProvPage, useProvAction, useProvFlow } from './prov';

type WsLite = Parameters<typeof WsLiteCell>[0]['w'];
const CURS = ['EUR', 'USD', 'IRR'];

function CurrencySeg({ value, onValue, all = true }: { value: string; onValue: (v: string) => void; all?: boolean }) {
  return <Seg label="Currency" value={value} onValue={onValue} opts={[...(all ? [['all', 'All currencies'] as [string, string]] : []), ...CURS]} />;
}

function useExport(name: Parameters<typeof ExportAction>[0]['name'], cols: string) {
  const connected = useConnected();
  const tr = useTransport();
  return <ExportAction name={name} perm="admin.billing.read" connected={connected} cols={cols} run={async () => ({ queued: (await tr.provisional.mutate('billing.export', String(name))).reference })} />;
}

interface Overview {
  perCurrency: Array<{ cur: string; receivables: number; paid30: number; pending: number; refunds30: number }>;
  credits: Array<[string, number]>;
  approvals: { payments: number; corrections: number; writeoffs: number };
  gifts30: number;
}

export function BillingPage() {
  const { t, n } = useI18n();
  const [cur, setCur] = useState('all');
  const exp = useExport('Billing overview', 'currency, receivables, paid_30d, pending_external, refunds_30d (one row per currency)');
  return (
    <ProvPage<Overview>
      fixture="billing.overview"
      actions={
        <>
          <CurrencySeg value={cur} onValue={setCur} />
          {exp}
        </>
      }
    >
      {(d) => (
        <>
          <MonetizationGate />
          {d.perCurrency
            .filter((c) => cur === 'all' || c.cur === cur)
            .map((c) => (
              <div key={c.cur} className="col" style={{ gap: 10 }}>
                <span className="eyebrow">
                  <Ltr>{c.cur}</Ltr>
                </span>
                <Kpis
                  items={[
                    { icon: 'doc', label: 'Receivables (open invoices)', value: <Money amount={c.receivables} currency={c.cur} />, href: '/billing/invoices?status=issued' },
                    { icon: 'checkc', label: 'Paid invoices (30d)', value: <Money amount={c.paid30} currency={c.cur} />, href: '/billing/invoices?status=paid' },
                    { icon: 'dollar', label: 'External payments pending', value: n(c.pending), href: '/billing/payments?status=pending' },
                    { icon: 'undo', label: 'Refunds recorded (30d)', value: <Money amount={c.refunds30} currency={c.cur} />, href: '/billing/refunds' },
                  ]}
                />
              </div>
            ))}
          <div className="grid g3">
            <PCard title="Credit balances">
              <Kv pairs={d.credits.map(([c, a]) => [c, <Money key={c} amount={a} currency={c} />])} />
            </PCard>
            <PCard title="Pending approvals">
              <Kv pairs={[['Payment confirmations', <Ltr key="p">{n(d.approvals.payments)}</Ltr>], ['Invoice corrections', <Ltr key="c">{n(d.approvals.corrections)}</Ltr>], ['Write-offs', <Ltr key="w">{n(d.approvals.writeoffs)}</Ltr>]]} />
            </PCard>
            <PCard title="Revenue metrics">
              <Kv pairs={[['Recognized revenue', <Tag key="r" label="Undefined — no recognition model" />], ['Complimentary grants (30d)', <><Ltr>{n(d.gifts30)}</Ltr> · <Tag label="not revenue" tone="ai" /></>]]} />
              <GoBtn label="Financial reports" href="/billing/reports" variant="ghost" />
            </PCard>
          </div>
          <span className="sub">{t('Amounts are never summed across currencies.')}</span>
        </>
      )}
    </ProvPage>
  );
}

interface Invoice {
  id: string;
  ws: WsLite;
  cur: string;
  amount: number;
  balance: number;
  status: string;
  created: string;
  issued: string | null;
  due: string | null;
  ver: number;
}

function InvoiceDraftDrawer({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const act = useProvAction();
  const [ws, setWs] = useState('');
  return (
    <Dialog
      open
      onClose={onClose}
      title={t('Create invoice draft')}
      footer={
        <>
          <Button onClick={onClose}>{t('Cancel')}</Button>
          <PBtn label="Save draft" variant="primary" size="md" disabled={!ws.trim()} onClick={async () => { await act('billing.invoice.draft', ws); onClose(); }} />
        </>
      }
    >
      <Fld label="Customer Workspace" req>
        <Inp mono ph="Workspace reference" value={ws} onValue={setWs} />
      </Fld>
      <Fld label="Currency" help="Fixed for this document once issued.">
        <Sel raw opts={CURS} />
      </Fld>
      <Fld label="Line item">
        <Inp defaultValue="Team Pro v3 · 1 month" />
      </Fld>
      <Fld label="Amount">
        <Inp type="number" defaultValue="12.00" ltr />
      </Fld>
      <Fld label="Due date">
        <Inp type="date" ltr />
      </Fld>
    </Dialog>
  );
}

export function InvoicesPage() {
  const [draft, setDraft] = useState(false);
  const exp = useExport('Invoices', 'number, customer_ref, status, currency, amount, balance, issued_at, due_at');
  return (
    <ProvPage<Invoice[]>
      fixture="billing.invoices"
      actions={
        <>
          <PBtn label="Create draft" variant="primary" icon="plus" size="md" onClick={() => setDraft(true)} />
          {exp}
        </>
      }
    >
      {(rows) => (
        <>
          <MonetizationGate />
          <Filtered rows={rows} keys={['status', 'cur']} search={['id']}>
            {(f) => (
              <DTable
                rows={f.rows}
                total={f.rows.length}
                filtered={f.filtered}
                onClear={f.reset}
                filters={[
                  { t: 'search', k: 'search', ph: 'Invoice number or customer' },
                  { k: 'status', l: 'Status', o: [['draft', 'Draft'], ['issued', 'Issued'], ['paid', 'Paid'], ['voided', 'Voided']] },
                  { k: 'cur', l: 'Currency', o: CURS },
                ]}
                cols={[
                  { k: 'id', l: 'Number', r: (v) => (<span className="row wrap" style={{ gap: 4 }}><IdCopy id={v.id} href={`/billing/invoices/${v.id}`} />{v.ver > 1 ? <Tag label={`v${v.ver}`} tone="info" raw /> : null}</span>) },
                  { k: 'customer', l: 'Customer / Workspace', r: (v) => <WsLiteCell w={v.ws} /> },
                  { k: 'status', l: 'Status', r: (v) => <St s={v.status} /> },
                  { k: 'cur', l: 'Currency', r: (v) => <Ltr>{v.cur}</Ltr> },
                  { k: 'amount', l: 'Amount', num: true, r: (v) => <Money amount={v.amount} currency={v.cur} /> },
                  { k: 'balance', l: 'Balance', num: true, r: (v) => <Money amount={v.balance} currency={v.cur} /> },
                  { k: 'issued', l: 'Issued', r: (v) => (v.issued ? <Time iso={v.issued} mode="d" /> : '—') },
                  { k: 'due', l: 'Due', r: (v) => (v.due ? <Time iso={v.due} mode="d" /> : '—') },
                ]}
                actions={(v) => <GoBtn label="Open" href={`/billing/invoices/${v.id}`} />}
              />
            )}
          </Filtered>
          {draft ? <InvoiceDraftDrawer onClose={() => setDraft(false)} /> : null}
        </>
      )}
    </ProvPage>
  );
}

interface Payment {
  id: string;
  inv: string;
  method: string;
  ref: string;
  amount: number;
  cur: string;
  evidence: string;
  status: string;
  by: string | null;
  at: string;
}

export function InvoicePage() {
  const { t, n, money } = useI18n();
  const { params } = usePage();
  const mode = useMode();
  const act = useProvAction();
  const pflow = useProvFlow();
  const [unavailable, setUnavailable] = useState(false);
  return (
    <ProvPage<{ invoice: Invoice | null; payments: Payment[]; adjustments: Array<{ t: string; amount: number; cur: string }>; versions: Array<{ v: string; state: string; actor: string; at: string; note?: string }> }>
      fixture="billing.invoice"
      params={{ id: params.invoiceId }}
      title={
        <>
          {t('Invoice')} <span dir="ltr">{params.invoiceId}</span>
        </>
      }
    >
      {(d) => {
        const v = d.invoice;
        if (!v) return <Empty title="This admin page does not exist" />;
        const settled = v.status !== 'draft';
        const correct = () => {
          if (mode === 'live') {
            setUnavailable(true);
            return;
          }
          pflow({
            title: 'Correct issued invoice',
            op: 'billing.invoice.correct',
            targetId: v.id,
            target: `${v.id} v${v.ver} → v${v.ver + 1}`,
            diff: [['Line: Team Pro v3', money(v.amount * 0.8, v.cur), money(v.amount * 0.8 - 1.6, v.cur)], ['Total', money(v.amount, v.cur), money(v.amount - 1.6, v.cur)], ['Balance', money(v.balance, v.cur), money(v.balance, v.cur)]],
            current: [
              ['Linked adjustment', t('Credit note to customer credit (same currency)')],
              ['Accounting effect', t('Receivable unchanged; customer credit increases; ledger balanced')],
              ['Original', t('Original version kept immutable with its payment history')],
            ],
            impact: ['A new version is issued and referenced to the original', 'No in-place edit of settled history'],
            approval: true,
            mfa: true,
            publicReason: false,
            confirm: 'Submit correction',
          });
        };
        return (
          <>
            <MonetizationGate />
            <DetailHeader
              title={<span dir="ltr">{v.id}</span>}
              id={v.id}
              state={
                <>
                  <St s={v.status} />
                  <Tag label={`v${v.ver}`} tone="info" raw />
                  <Tag label={v.cur} raw />
                </>
              }
              actions={
                settled ? (
                  <>
                    <PBtn label="Correct invoice" variant="primary" icon="edit" size="md" onClick={correct} />
                    <PBtn label="Download PDF" icon="download" size="md" onClick={() => void act('billing.invoice.pdf', v.id, 'PDF downloaded')} />
                  </>
                ) : (
                  <>
                    <PBtn label="Edit draft" icon="edit" size="md" onClick={() => void act('billing.invoice.edit', v.id)} />
                    <PBtn label="Issue invoice" variant="primary" size="md" onClick={() => void act('billing.invoice.issue', v.id, 'Invoice issued')} />
                  </>
                )
              }
            />
            {settled ? (
              <Box tone="info" icon="lock">
                {t('This invoice is issued. It cannot be edited in place; corrections create a new version with a linked financial adjustment. The original stays unchanged.')}
              </Box>
            ) : null}
            <div className="split">
              <div className="col" style={{ gap: 16 }}>
                <PCard
                  title="Line items (snapshot)"
                  flush
                  foot={
                    <>
                      <span>{t('Total')}</span>
                      <b>
                        <Money amount={v.amount} currency={v.cur} />
                      </b>
                    </>
                  }
                >
                  <Table
                    rows={[['Team Pro v3 · 1 month', 1, v.amount * 0.8], ['Storage +100 GB add-on', 1, v.amount * 0.2]].map((x, i) => ({ id: String(i), d: x[0] as string, q: x[1] as number, a: x[2] as number }))}
                    cols={[
                      { k: 'd', l: 'Description', r: (x) => t(x.d) },
                      { k: 'q', l: 'Qty', num: true, r: (x) => <Ltr>{n(x.q)}</Ltr> },
                      { k: 'a', l: 'Amount', num: true, r: (x) => <Money amount={x.a} currency={v.cur} /> },
                    ]}
                  />
                </PCard>
                <PCard title="Linked payments">
                  {d.payments.length ? (
                    d.payments.map((x) => (
                      <Link key={x.id} className="row" href={`/billing/payments/${x.id}`} style={{ gap: 10, color: 'inherit' }}>
                        <IdCopy id={x.id} />
                        <span className="f1">{t(x.method)}</span>
                        <Money amount={x.amount} currency={x.cur} />
                        <St s={x.status} />
                      </Link>
                    ))
                  ) : (
                    <span className="sub">{t('No payment recorded yet.')}</span>
                  )}
                </PCard>
                <PCard title="Adjustments, credits & write-offs">
                  {d.adjustments.length ? <Timeline items={d.adjustments.map((a) => ({ t: a.t, tone: 'info' as const, m: <><Ltr>{money(a.amount, a.cur)}</Ltr> · {t('credit note')}</> }))} /> : <span className="sub">{t('None.')}</span>}
                </PCard>
              </div>
              <div className="col" style={{ gap: 16 }}>
                <PCard title="Invoice">
                  <Kv
                    pairs={[
                      ['Customer', <WsLiteCell key="c" w={v.ws} />],
                      ['Currency', <><Ltr>{v.cur}</Ltr> <Tag label="fixed" /></>],
                      ['Balance', <Money key="b" amount={v.balance} currency={v.cur} />],
                      ['Created', <Time key="c2" iso={v.created} />],
                      ['Issued', v.issued ? <Time key="i" iso={v.issued} /> : '—'],
                      ['Due', v.due ? <Time key="d" iso={v.due} /> : '—'],
                    ]}
                  />
                </PCard>
                <PCard title="Version timeline">
                  <VersionTimeline versions={d.versions} />
                </PCard>
              </div>
            </div>
            <Dialog open={unavailable} kind="modal" onClose={() => setUnavailable(false)} title={t('Correction not available')} footer={<Button onClick={() => setUnavailable(false)}>{t('Close')}</Button>}>
              <Box tone="warning">{t('The ledger correction contract is missing. A working correction confirmation is not shown.')}</Box>
            </Dialog>
          </>
        );
      }}
    </ProvPage>
  );
}

function usePaymentActions() {
  const pflow = useProvFlow();
  const { money } = useI18n();
  return {
    confirm: (x: Payment) => pflow({ title: 'Confirm payment', op: 'billing.payment.confirm', targetId: x.id, target: `${x.ref} · ${money(x.amount, x.cur)}`, impact: ['Invoice becomes Paid', 'This confirms an external record; no money is captured by the platform'], publicReason: false, mfa: true, confirm: 'Confirm payment' }),
    deny: (x: Payment) => pflow({ title: 'Deny payment', op: 'billing.payment.deny', targetId: x.id, target: `${x.ref} · ${money(x.amount, x.cur)}`, impact: ['The record stays as evidence; the invoice stays unpaid'], publicReason: false, mfa: true, confirm: 'Deny', danger: true }),
  };
}

function RecordPaymentDrawer({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const act = useProvAction();
  const [ref, setRef] = useState('');
  const [amount, setAmount] = useState('');
  return (
    <Dialog
      open
      onClose={onClose}
      title={t('Record external payment')}
      footer={
        <>
          <Button onClick={onClose}>{t('Cancel')}</Button>
          <PBtn label="Submit record" variant="primary" size="md" disabled={!ref.trim() || !amount} onClick={async () => { await act('billing.payment.record', ref, 'Server confirmed'); onClose(); }} />
        </>
      }
    >
      <Fld label="Method">
        <Sel opts={['Bank transfer', 'Manual (cash)', 'Crypto (manual)', 'External provider']} />
      </Fld>
      <Fld label="Reference" req>
        <Inp mono ph="Bank or transaction reference" value={ref} onValue={setRef} />
      </Fld>
      <div className="row" style={{ gap: 10 }}>
        <Fld label="Amount" req style={{ flex: 1 }}>
          <Inp type="number" ltr value={amount} onValue={setAmount} />
        </Fld>
        <Fld label="Currency" style={{ flex: 1 }}>
          <Sel raw opts={CURS} />
        </Fld>
      </div>
      <Fld label="Invoice">
        <Inp mono ph="INV-2026-…" />
      </Fld>
      <Fld label="Evidence" group>
        <div className="row" style={{ gap: 8 }}>
          <PBtn label="Attach" icon="upload" />
          <span className="sub">{t('Optional · PDF/PNG ≤ 10 MB')}</span>
        </div>
      </Fld>
      <Box tone="info">{t('Recorded as Pending. A user with the payment-confirmation privilege must confirm it. Duplicate references are rejected.')}</Box>
    </Dialog>
  );
}

export function PaymentsPage() {
  const { t } = useI18n();
  const acts = usePaymentActions();
  const [rec, setRec] = useState(false);
  return (
    <ProvPage<Payment[]> fixture="billing.payments" actions={<PBtn label="Record external payment" variant="primary" icon="plus" size="md" onClick={() => setRec(true)} />}>
      {(rows) => (
        <>
          <MonetizationGate />
          <Filtered rows={rows} keys={['status', 'method', 'cur']}>
            {(f) => (
              <DTable
                rows={f.rows}
                total={f.rows.length}
                filtered={f.filtered}
                onClear={f.reset}
                filters={[
                  { k: 'status', l: 'Status', o: [['pending', 'Pending'], ['confirmed', 'Confirmed'], ['rejected', 'Rejected']] },
                  { k: 'method', l: 'Method', o: ['Bank transfer', 'Manual (cash)', 'External provider', 'Crypto (manual)'] },
                  { k: 'cur', l: 'Currency', o: CURS },
                ]}
                cols={[
                  { k: 'id', l: 'Payment', r: (x) => <IdCopy id={x.id} href={`/billing/payments/${x.id}`} /> },
                  { k: 'method', l: 'Method', r: (x) => t(x.method) },
                  { k: 'ref', l: 'Reference', r: (x) => <code className="mono" dir="ltr">{x.ref}</code> },
                  { k: 'amount', l: 'Amount', num: true, r: (x) => <Money amount={x.amount} currency={x.cur} /> },
                  { k: 'evidence', l: 'Evidence', r: (x) => <Tag label={x.evidence.charAt(0).toUpperCase() + x.evidence.slice(1)} tone={x.evidence === 'verified' ? 'ok' : x.evidence === 'missing' ? '' : 'warn'} /> },
                  { k: 'status', l: 'Status', r: (x) => <St s={x.status} /> },
                  { k: 'by', l: 'Confirmed by', r: (x) => x.by ?? '—' },
                  { k: 'inv', l: 'Invoice', r: (x) => <IdCopy id={x.inv} href={`/billing/invoices/${x.inv}`} /> },
                ]}
                actions={(x) => (
                  <>
                    <GoBtn label="Open" href={`/billing/payments/${x.id}`} />
                    {x.status === 'pending' ? <PBtn label="Confirm" variant="primary" onClick={() => acts.confirm(x)} /> : null}
                  </>
                )}
              />
            )}
          </Filtered>
          {rec ? <RecordPaymentDrawer onClose={() => setRec(false)} /> : null}
        </>
      )}
    </ProvPage>
  );
}

export function PaymentPage() {
  const { t } = useI18n();
  const { params } = usePage();
  const acts = usePaymentActions();
  const act = useProvAction();
  return (
    <ProvPage<{ payment: Payment | null; sub: string; evidenceFile: string }>
      fixture="billing.payment"
      params={{ id: params.paymentId }}
      title={
        <>
          {t('Payment')} <span dir="ltr">{params.paymentId}</span>
        </>
      }
    >
      {(d) => {
        const x = d.payment;
        if (!x) return <Empty title="This admin page does not exist" />;
        return (
          <>
            <MonetizationGate />
            <DetailHeader
              title={<>{t(x.method)} · <Money amount={x.amount} currency={x.cur} /></>}
              id={x.id}
              state={<St s={x.status} />}
              actions={
                x.status === 'pending' ? (
                  <>
                    <PBtn label="Deny" variant="danger" size="md" onClick={() => acts.deny(x)} />
                    <PBtn label="Confirm" variant="primary" size="md" onClick={() => acts.confirm(x)} />
                  </>
                ) : (
                  <>
                    <PBtn label="Mark duplicate" size="md" onClick={() => void act('billing.payment.duplicate', x.id, 'Marked duplicate · credit/refund decision required')} />
                    <PBtn label="Overpayment → credit" size="md" onClick={() => void act('billing.payment.credit', x.id, 'Credit movement created')} />
                  </>
                )
              }
            />
            <div className="grid g2">
              <PCard title="Original record">
                <Kv
                  pairs={[
                    ['Reference', <code key="r" className="mono" dir="ltr">{x.ref}</code>],
                    ['Source', t(x.method)],
                    ['Amount', <Money key="a" amount={x.amount} currency={x.cur} />],
                    ['Received', <Time key="t" iso={x.at} />],
                    ['Evidence', <Tag key="e" label={x.evidence.charAt(0).toUpperCase() + x.evidence.slice(1)} tone={x.evidence === 'verified' ? 'ok' : 'warn'} />],
                    ['Duplicate check', <Tag key="d" label="No duplicate reference" tone="ok" />],
                  ]}
                />
              </PCard>
              <PCard title="Related">
                <Kv pairs={[['Invoice', <IdCopy key="i" id={x.inv} href={`/billing/invoices/${x.inv}`} />], ['Subscription', <IdCopy key="s" id={d.sub} href={`/subscriptions/${d.sub}`} />], ['Credit', '—'], ['Refund', '—']]} />
              </PCard>
            </div>
            <PCard title="History">
              <Timeline items={[{ t: 'Recorded', m: <Time iso={x.at} /> }, { t: 'Evidence attached', m: <span dir="ltr">{d.evidenceFile}</span> }, ...(x.status === 'confirmed' ? [{ t: 'Confirmed (distinct privilege, MFA)', tone: 'ok' as const, m: x.by }] : [])]} />
            </PCard>
          </>
        );
      }}
    </ProvPage>
  );
}

export function RefundsPage() {
  const { t } = useI18n();
  const pflow = useProvFlow();
  const [rec, setRec] = useState(false);
  const [payment, setPayment] = useState('');
  const [amount, setAmount] = useState('');
  return (
    <ProvPage<Array<{ id: string; o: string; a: number; cur: string; s: string; ap: string | null }>> fixture="billing.refunds" actions={<PBtn label="Record manual refund" variant="primary" icon="plus" size="md" onClick={() => setRec(true)} />}>
      {(rows) => (
        <>
          <MonetizationGate />
          <Filtered rows={rows} keys={['cur']}>
            {(f) => (
              <DTable
                nopager
                rows={f.rows}
                filtered={f.filtered}
                onClear={f.reset}
                filters={[{ k: 'cur', l: 'Currency', o: CURS }]}
                cols={[
                  { k: 'id', l: 'Refund', r: (x) => <IdCopy id={x.id} /> },
                  { k: 'o', l: 'Original payment', r: (x) => <code className="mono" dir="ltr">{x.o}</code> },
                  { k: 'a', l: 'Amount', num: true, r: (x) => <Money amount={x.a} currency={x.cur} /> },
                  { k: 's', l: 'Status', r: (x) => <St s={x.s} /> },
                  { k: 'ap', l: 'Approved by', r: (x) => x.ap ?? '—' },
                  { k: 'l', l: 'Ledger impact', r: (x) => (x.s === 'confirmed' ? <Tag label="Posted" tone="ok" /> : <Tag label="Not posted" />) },
                ]}
                actions={(x) => (x.s === 'pending approval' ? <GoBtn label="Review" href="/security/approvals" variant="primary" /> : null)}
              />
            )}
          </Filtered>
          <Dialog
            open={rec}
            onClose={() => setRec(false)}
            title={t('Record manual refund')}
            footer={
              <>
                <Button onClick={() => setRec(false)}>{t('Cancel')}</Button>
                <PBtn
                  label="Submit for approval"
                  variant="primary"
                  size="md"
                  disabled={!payment.trim() || !amount}
                  onClick={() => {
                    setRec(false);
                    pflow({ title: 'Record manual refund', op: 'billing.refund.record', target: payment, impact: ['There is no automated gateway refund. Record only refunds you executed outside the platform.'], approval: true, mfa: true, publicReason: false, confirm: 'Submit for approval' });
                  }}
                />
              </>
            }
          >
            <Fld label="Original payment" req>
              <Inp mono ph="Payment ID" value={payment} onValue={setPayment} />
            </Fld>
            <Fld label="Amount" req help="Same currency as the original payment.">
              <Inp type="number" ltr value={amount} onValue={setAmount} />
            </Fld>
            <Fld label="Executed externally on">
              <Inp type="date" ltr />
            </Fld>
            <Fld label="Evidence of execution" group>
              <div className="row" style={{ gap: 8 }}>
                <PBtn label="Attach" icon="upload" />
                <span className="sub">{t('Required to confirm')}</span>
              </div>
            </Fld>
            <Box tone="warning">{t('There is no automated gateway refund. Record only refunds you executed outside the platform.')}</Box>
          </Dialog>
        </>
      )}
    </ProvPage>
  );
}

export function CreditsPage() {
  const { t } = useI18n();
  const pflow = useProvFlow();
  return (
    <ProvPage<{ balances: Array<WsLite & { c: string; b: number }>; movements: Array<{ id: string; s: string; a: number; c: string; ref: string }> }>
      fixture="billing.credits"
      actions={
        <>
          <PBtn
            label="Apply credit"
            size="md"
            onClick={() =>
              pflow({
                title: 'Apply credit to invoice',
                op: 'billing.credit.apply',
                target: t('Customer credit (same currency only)'),
                fields: (v, set) => (
                  <Fld label="Invoice (same currency only)">
                    <Inp mono value={v.inv ?? ''} onValue={(x) => set('inv', x)} ph="INV-2026-…" />
                  </Fld>
                ),
                impact: ['Invoice balance decreases by the applied credit', 'Credit balance decreases accordingly'],
                publicReason: false,
                confirm: 'Apply credit',
              })
            }
          />
          <PBtn label="Write off debt" variant="danger" size="md" onClick={() => pflow({ title: 'Write off debt', op: 'billing.writeoff', target: t('Open invoice balance'), impact: ['Bounded: max 5% of yearly receivables per customer', 'Posted as a ledger adjustment; invoice stays as issued'], approval: true, publicReason: false, confirm: 'Submit write-off', danger: true })} />
        </>
      }
    >
      {(d) => (
        <>
          <MonetizationGate />
          <DTable
            title="Balances"
            nopager
            rows={d.balances}
            cols={[
              { k: 'w', l: 'Customer', r: (x) => <WsLiteCell w={x} /> },
              { k: 'c', l: 'Currency', r: (x) => <Ltr>{x.c}</Ltr> },
              { k: 'b', l: 'Credit balance', num: true, r: (x) => <Money amount={x.b} currency={x.c} /> },
            ]}
          />
          <DTable
            title="Movements"
            nopager
            rows={d.movements}
            cols={[
              { k: 'id', l: 'Entry', r: (x) => <IdCopy id={x.id} /> },
              { k: 's', l: 'Source', r: (x) => t(x.s) },
              { k: 'a', l: 'Amount', num: true, r: (x) => <Money amount={x.a} currency={x.c} /> },
              { k: 'ref', l: 'Ledger reference', r: (x) => <code className="mono" dir="ltr">{x.ref}</code> },
            ]}
          />
          <span className="sub">{t('Credit is not a cash wallet. Currencies are never netted.')}</span>
        </>
      )}
    </ProvPage>
  );
}

export function PromotionsPage() {
  const { t, n, money } = useI18n();
  const act = useProvAction();
  const [edit, setEdit] = useState(false);
  const [kind, setKind] = useState('pct');
  const [val, setVal] = useState('20');
  const v = Number(val) || 0;
  const after = (amt: number, cur: string) => (kind === 'pct' ? amt * (1 - v / 100) : cur === 'EUR' ? Math.max(0, amt - v) : amt);
  return (
    <ProvPage<Array<{ id: string; c: string; v: string; kind: string; val: number; cur: string | null; el: string; u: number; max: number | null; s: string }>> fixture="billing.promotions" actions={<PBtn label="New promotion" variant="primary" icon="plus" size="md" onClick={() => setEdit(true)} />}>
      {(rows) => (
        <>
          <MonetizationGate />
          <DTable
            nopager
            rows={rows}
            cols={[
              { k: 'c', l: 'Code', r: (x) => <code className="mono" dir="ltr">{x.c}</code> },
              { k: 'v', l: 'Visibility', r: (x) => <Tag label={x.v} /> },
              { k: 'd', l: 'Discount', r: (x) => (x.kind === 'pct' ? <Ltr>{`${n(x.val)}%`}</Ltr> : <><Money amount={x.val} currency={x.cur ?? 'EUR'} /> <span className="sub">{t('EUR only')}</span></>) },
              { k: 'el', l: 'Eligibility', r: (x) => t(x.el) },
              { k: 'u', l: 'Used', num: true, r: (x) => <Ltr>{`${n(x.u)}${x.max ? ` / ${n(x.max)}` : ''}`}</Ltr> },
              { k: 's', l: 'Status', r: (x) => <St s={x.s} /> },
            ]}
            actions={(x) => (
              <>
                <PBtn label="Edit" onClick={() => setEdit(true)} />
                <PBtn label="Archive" variant="ghost" onClick={() => void act('billing.promotion.archive', x.c, 'Archived')} />
              </>
            )}
          />
          <Dialog
            open={edit}
            onClose={() => setEdit(false)}
            title={t('Promotion')}
            footer={
              <>
                <Button onClick={() => setEdit(false)}>{t('Cancel')}</Button>
                <PBtn label="Save" variant="primary" size="md" onClick={async () => { await act('billing.promotion.save', 'promo', 'Server confirmed'); setEdit(false); }} />
              </>
            }
          >
            <Fld label="Code">
              <Inp mono defaultValue="NOWRUZ1406" />
            </Fld>
            <Fld label="Type" group>
              <RadioCards name="pt" value={kind} onValue={setKind} opts={[['pct', 'Percent'], ['fix', 'Fixed amount (one currency)']]} />
            </Fld>
            <Fld label="Value">
              <Inp type="number" ltr value={val} onValue={setVal} />
            </Fld>
            <div className="row" style={{ gap: 10 }}>
              <Fld label="Starts" style={{ flex: 1 }}>
                <Inp type="date" ltr />
              </Fld>
              <Fld label="Ends" style={{ flex: 1 }}>
                <Inp type="date" ltr />
              </Fld>
            </div>
            <Fld label="Combination">
              <Sel opts={['Cannot be combined', 'Combinable with private codes']} />
            </Fld>
            <PCard title="Discount math preview">
              <Kv
                pairs={[
                  ['Team Pro yearly (EUR)', <><Ltr>{money(120, 'EUR')}</Ltr> → <b><Ltr>{money(after(120, 'EUR'), 'EUR')}</Ltr></b></>],
                  ['Team Pro yearly (IRR)', kind === 'pct' ? <><Ltr>{money(49000000, 'IRR')}</Ltr> → <b><Ltr>{money(after(49000000, 'IRR'), 'IRR')}</Ltr></b></> : <Tag label="Not applicable (fixed amount is EUR only)" />],
                  ['Stacked with WELCOME10', <Tag key="s" label="Not allowed" />],
                ]}
              />
            </PCard>
          </Dialog>
        </>
      )}
    </ProvPage>
  );
}

export function BillingPricesPage() {
  const { t, n } = useI18n();
  const pflow = useProvFlow();
  return (
    <ProvPage<{ history: Array<{ id: string; p: string; c: string; o: number; nw: number; at: string }>; negotiated: Array<{ id: string; ws: WsLite; a: number; c: string; term: string }>; notices: Array<{ t: string; notified: string; effective: string; subs: number }> }>
      fixture="billing.prices"
      actions={
        <PBtn
          label="Set renewal price change"
          variant="primary"
          size="md"
          onClick={() =>
            pflow({
              title: 'Schedule renewal price change',
              op: 'billing.renewalPrice',
              target: 'Team Pro · EUR monthly',
              diff: [['Renewal price', '€10.00', '€12.00']],
              fields: (v, set) => (
                <Fld label="Effective for renewals after" help="Must be at least 30 days after notice.">
                  <Inp type="date" ltr value={v.eff ?? ''} onValue={(x) => set('eff', x)} />
                </Fld>
              ),
              validate: (v) => (!v.values.eff || new Date(v.values.eff).getTime() < Date.now() + 30 * 86400e3 ? { eff: 'min30' } : null),
              impact: ['Renewals before the effective date keep the old price', 'Customers are notified with the new price and date'],
              approval: true,
              publicReason: false,
              confirm: 'Submit for approval',
            })
          }
        />
      }
    >
      {(d) => (
        <>
          <MonetizationGate />
          <DTable
            title="Base price history"
            nopager
            rows={d.history}
            cols={[
              { k: 'p', l: 'Price option', r: (x) => x.p },
              { k: 'o', l: 'Previous', num: true, r: (x) => <Money amount={x.o} currency={x.c} /> },
              { k: 'nw', l: 'Current (new purchases)', num: true, r: (x) => <Money amount={x.nw} currency={x.c} /> },
              { k: 'at', l: 'Changed', r: (x) => <Time iso={x.at} mode="d" /> },
            ]}
          />
          <DTable
            title="Negotiated customer prices"
            nopager
            rows={d.negotiated}
            cols={[
              { k: 'w', l: 'Customer', r: (x) => <WsLiteCell w={x.ws} /> },
              { k: 'a', l: 'Amount', num: true, r: (x) => <Money amount={x.a} currency={x.c} /> },
              { k: 't', l: 'Term', r: (x) => t(x.term) },
            ]}
          />
          <PCard title="Renewal price notices">
            <Timeline items={d.notices.map((x) => ({ t: x.t, tone: 'info' as const, m: <>{t('Notified')} <Time iso={x.notified} mode="d" /> · {t('effective for renewals after')} <Time iso={x.effective} mode="d" /> · <Ltr>{n(x.subs)}</Ltr> {t('subscriptions')}</> }))} />
          </PCard>
        </>
      )}
    </ProvPage>
  );
}

interface Report {
  cur: string;
  mrr: number;
  arr: number;
  conversion: number;
  churn: number;
  gifts: number;
  months: string[];
  mrrSeries: number[];
  byPlan: Array<[string, number]>;
  payments: number[];
  refunds: number[];
}

export function BillingReportsPage() {
  const { t, tf, n, pct, fmt } = useI18n();
  const [cur, setCur] = useState('EUR');
  const exp = useExport('Financial report', 'month, currency, mrr_nominal, payments_confirmed, refunds_confirmed (no merged currencies)');
  return (
    <ProvPage<Report>
      fixture="billing.reports"
      params={{ cur }}
      actions={
        <>
          <CurrencySeg value={cur} onValue={setCur} all={false} />
          {exp}
        </>
      }
    >
      {(d) => {
        const labels = d.months.map((m) => formatMonthLabel(fmt, new Date(m)));
        return (
          <>
            <MonetizationGate />
            <Box tone="info">{t('Choose a currency — amounts are never summed across currencies.')}</Box>
            <Kpis
              items={[
                { label: tf('MRR ({cur}, nominal)', { cur: d.cur }), value: <Money amount={d.mrr} currency={d.cur} />, def: 'Sum of active paid-external monthly-normalized prices' },
                { label: tf('ARR ({cur}, nominal)', { cur: d.cur }), value: <Money amount={d.arr} currency={d.cur} />, def: 'MRR × 12' },
                { label: 'Free → paid conversion (30d)', value: <Ltr>{pct(d.conversion)}</Ltr> },
                { label: 'Churn (30d)', value: <Ltr>{pct(d.churn)}</Ltr>, trend: 'down', delta: '+0.2' },
                { label: 'Recognized revenue', na: 'No recognition model defined' },
                { label: 'Complimentary grants', value: n(d.gifts), def: 'Excluded from all revenue metrics' },
              ]}
            />
            <div className="grid g2">
              <PCard title={tf('MRR · {cur}', { cur: d.cur })} sub={t('Nominal · 12 months')}>
                <LineChart labels={labels} series={[{ name: 'MRR', data: d.mrrSeries }]} label="MRR" />
              </PCard>
              <PCard title="By plan & add-on">
                <HBars rows={d.byPlan} />
              </PCard>
            </div>
            <PCard title={tf('Payments vs refunds · {cur}', { cur: d.cur })}>
              <BarChart labels={labels} series={[{ name: 'Payments confirmed', data: d.payments }, { name: 'Refunds', data: d.refunds, c: 'c4' }]} label="Payments" />
            </PCard>
            <PCard title="Metric definitions">
              <details className="def" open>
                <summary>{t('Definitions')}</summary>
                <Kv pairs={[['Nominal', t('Amounts on confirmed paid-external subscriptions and invoices.')], ['Realized', t('Confirmed payments minus confirmed refunds in the period.')], ['Recognized', t('Not defined until an accounting recognition model is approved.')], ['Gifts', t('Complimentary grants are never revenue.')]]} />
              </details>
            </PCard>
          </>
        );
      }}
    </ProvPage>
  );
}

export function BillingSettingsPage() {
  const { t } = useI18n();
  const act = useProvAction();
  return (
    <ProvPage<{ categories: Array<[string, boolean | null]> }> fixture="billing.settings">
      {(d) => (
        <>
          <MonetizationGate />
          <div className="grid g2">
            <PCard title="Payment categories">
              <div className="col" style={{ gap: 10 }}>
                {d.categories.map(([l, on], i) => (
                  <span key={l} style={{ display: 'contents' }}>
                    {i ? <hr className="hr" /> : null}
                    <div className="row" style={{ gap: 10 }}>
                      <span className="f1">{t(l)}</span>
                      {on === null ? <Tag label="Not connected" /> : <Sw label={on ? 'Enabled' : 'Disabled'} on={on} />}
                    </div>
                  </span>
                ))}
              </div>
            </PCard>
            <PCard title="Online charging">
              <div className="row" style={{ gap: 10 }}>
                <b className="f1">{t('Automatic online charging')}</b>
                <Sw label="Off" on={false} dis />
              </div>
              <Box tone="warning" icon="lock">
                {t('Locked off. Turning it on requires explicit owner approval and a connected provider. Provider secrets are never shown here.')}
              </Box>
            </PCard>
            <PCard title="Manual proof policy">
              <Fld label="Evidence required to confirm">
                <Sel opts={['Optional', 'Required for amounts above threshold', 'Always required']} defaultValue="Required for amounts above threshold" />
              </Fld>
              <Fld label="Threshold" help="Per currency">
                <Inp defaultValue="€100 · $110 · IRR 40,000,000" ltr />
              </Fld>
              <PBtn label="Save draft" size="md" onClick={() => void act('billing.settings.save', 'proof')} />
            </PCard>
            <PCard title="Provider connectivity">
              <Kv pairs={[['Card provider', <Tag key="c" label="Not connected" />], ['Webhook endpoint', <Tag key="w" label="Not configured" />], ['Last check', '—']]} />
            </PCard>
          </div>
        </>
      )}
    </ProvPage>
  );
}

