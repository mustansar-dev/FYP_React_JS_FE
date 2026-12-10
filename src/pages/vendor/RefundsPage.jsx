import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card } from '../../components/ui';
import { apiRequest } from '../../services/apiClient';
import { EmptyCard, ErrorCard, REFUND_METHODS, VendorPage, dateTime, formatError, methodLabel, money, statusLabel, useLoad } from './shared';

/** Records how a pending refund was returned; used here and on booking and tournament details. */
export function RefundForm({ payment, onDone, compact = false }) {
  const [method, setMethod] = useState(payment.method === 'PAY_AT_VENUE' ? 'CASH' : payment.method === 'BANK_TRANSFER' ? 'BANK_TRANSFER' : 'ORIGINAL_METHOD');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const result = await apiRequest(`/vendors/me/payments/${payment.id}/refund`, { method: 'POST', body: {
        method, ...(reference.trim() ? { reference: reference.trim() } : {}), ...(note.trim() ? { note: note.trim() } : {}),
      } });
      onDone?.(result);
    } catch (requestError) { setError(formatError(requestError)); }
    finally { setBusy(false); }
  }
  return <form className={`refund-form${compact ? ' is-compact' : ''}`} onSubmit={submit}>
    <label className="vendor-field" htmlFor={`refund-method-${payment.id}`}>Returned by<select id={`refund-method-${payment.id}`} value={method} onChange={event => setMethod(event.target.value)}>{REFUND_METHODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    <label className="vendor-field" htmlFor={`refund-ref-${payment.id}`}>Reference (optional)<input id={`refund-ref-${payment.id}`} value={reference} maxLength={120} onChange={event => setReference(event.target.value)} placeholder={method === 'CASH' ? 'Receipt number' : 'Transaction ID'} /></label>
    {!compact && <label className="vendor-field vendor-span" htmlFor={`refund-note-${payment.id}`}>Note (optional)<input id={`refund-note-${payment.id}`} value={note} maxLength={500} onChange={event => setNote(event.target.value)} /></label>}
    {error && <p className="form-message form-message-error vendor-span" role="alert">{error}</p>}
    <div className="vendor-form-actions vendor-span"><Button type="submit" disabled={busy}>{busy ? 'Saving…' : `Mark ${money(payment.amountPaisa / 100)} refunded`}</Button></div>
  </form>;
}

function RefundCard({ item, onDone }) {
  const payment = item.payment;
  const context = item.booking
    ? `${item.booking.venueName} · ${item.booking.courtName} · ${dateTime(item.booking.startsAt)} · booking ${statusLabel(item.booking.status)}`
    : item.tournament ? `${item.tournament.title}${item.tournament.teamName ? ` · ${item.tournament.teamName}` : ''} · ${item.tournament.teamStatus === 'WITHDRAWN' ? 'team withdrew' : `tournament ${statusLabel(item.tournament.status)}`}` : 'Payment';
  return <Card className="vendor-panel refund-card">
    <div className="vendor-panel-heading"><div><h2>{item.payer?.name || item.booking?.customerName || 'Customer'}</h2><p>{context}</p></div><strong className="refund-amount">{money(payment.amountPaisa / 100)}</strong></div>
    <p className="vendor-note">Paid by {statusLabel(payment.method)}{payment.settledAt ? ` on ${dateTime(payment.settledAt)}` : ''}. {payment.method === 'ONLINE' ? 'Return it from your payment gateway dashboard, then record it here.' : 'Return the money to the player, then record it here so they are notified.'}</p>
    {payment.status === 'REFUND_PENDING' ? <RefundForm payment={payment} onDone={onDone} /> : <p className="refund-done">Refunded via {methodLabel(payment.refundMethod)}{payment.refundReference ? ` · ref ${payment.refundReference}` : ''} · {dateTime(payment.refundedAt)}</p>}
    <div className="button-row">{item.booking && <Button as={Link} to={`/vendor/bookings/${item.booking.id}`} variant="quiet">Open booking</Button>}{item.tournament && <Button as={Link} to={`/vendor/tournaments/${item.tournament.id}`} variant="quiet">Open tournament</Button>}</div>
  </Card>;
}

export function VendorRefundsPage() {
  const [tab, setTab] = useState('pending');
  const result = useLoad(`/vendors/me/payments/refunds?status=${tab}&limit=50`, []);
  const [notice, setNotice] = useState('');
  const rows = Array.isArray(result.data) ? result.data : [];
  return <VendorPage title="Refunds" subtitle="Money owed back to players after cancellations and withdrawals. Online test payments refund automatically." actions={<Button as={Link} to="/vendor/venues" variant="secondary">Back to Venue</Button>}>
    <div className="analytics-presets" role="group" aria-label="Refund status">{[['pending', 'Waiting'], ['completed', 'Completed']].map(([value, label]) => <button key={value} type="button" className={tab === value ? 'selected' : ''} aria-pressed={tab === value} onClick={() => { setTab(value); setNotice(''); }}>{label}{value === 'pending' && tab === 'pending' && rows.length ? ` (${result.meta?.total ?? rows.length})` : ''}</button>)}</div>
    {notice && <div className="form-message form-message-success" role="status">{notice}</div>}
    <ErrorCard error={result.error} retry={result.load} />
    {result.loading && !rows.length ? <Card className="vendor-empty">Loading refunds…</Card> : rows.length ? <div className="vendor-review-list">{rows.map(item => <RefundCard key={item.payment.id} item={item} onDone={() => { setNotice('Refund recorded. The player has been notified.'); result.load(); }} />)}</div>
      : <EmptyCard title={tab === 'pending' ? 'No refunds waiting' : 'No refunds yet'}><p>{tab === 'pending' ? 'When a paid booking or tournament entry is cancelled, it appears here until you record the refund.' : 'Recorded refunds appear here.'}</p></EmptyCard>}
  </VendorPage>;
}
