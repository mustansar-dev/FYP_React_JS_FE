import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import WorkspaceFrame from '../../components/WorkspaceFrame';
import { Button } from '../../components/ui';
import { useDialog } from '../../components/Dialog';
import { useAuth } from '../../auth/AuthContext';
import { apiRequest } from '../../services/apiClient';
import { RefundForm } from './RefundsPage';
import { backendUrl, dateTime, formatError, methodLabel, money, rowsOf, statusLabel, useLoad } from './shared';
import Icon, { addOnIcon } from '../../components/Icon';

const shortDate = value => value ? new Date(value).toLocaleDateString([], { day: 'numeric', month: 'short' }) : '';
const shortTime = value => value ? new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
const tone = value => ({ CONFIRMED: 'good', COMPLETED: 'done', PAID: 'good', SUCCEEDED: 'good', PENDING_PAYMENT: 'warn', PENDING: 'warn', DUE_AT_VENUE: 'warn', PARTIALLY_PAID: 'warn', AWAITING_TRANSFER: 'warn', PROOF_SUBMITTED: 'warn', REFUND_PENDING: 'warn', CANCELLED: 'bad', EXPIRED: 'bad', FAILED: 'bad', REJECTED: 'bad', REFUNDED: 'done', CASH_REFUNDED: 'done' })[String(value || '').toUpperCase()] || 'neutral';
const Pill = ({ value }) => <span className={`bk-pill tone-${tone(value)}`}>{statusLabel(value)}</span>;
const SOURCE_ICON_NAME = { player: 'user', 'walk-in': 'store', tournament: 'trophy' };
const SOURCE_ICON = Object.fromEntries(Object.entries(SOURCE_ICON_NAME).map(([key, name]) => [key, <Icon key={key} name={name} size={15} />]));
const lastKey = userId => `playspot-web.vendor-last-booking.${userId}`;
function readLast(userId) { try { return window.localStorage.getItem(lastKey(userId)) || ''; } catch { return ''; } }
function writeLast(userId, value) { try { if (value) window.localStorage.setItem(lastKey(userId), value); else window.localStorage.removeItem(lastKey(userId)); } catch { /* optional */ } }

const FILTERS = [['UPCOMING', 'Upcoming'], ['ALL', 'All'], ['PLAYER', 'Players'], ['WALK_IN', 'Walk-ins'], ['TOURNAMENT', 'Tournaments'], ['ATTENTION', 'Needs action'], ['CANCELLED', 'Cancelled']];
const isUpcoming = item => new Date(item.startsAt).getTime() >= Date.now() && ['PENDING_PAYMENT', 'CONFIRMED'].includes(item.status);
const needsAction = item => (item.payments || []).some(payment => ['DUE_AT_VENUE', 'PROOF_SUBMITTED', 'REFUND_PENDING'].includes(payment.status))
  || (item.status === 'CONFIRMED' && new Date(item.endsAt) < new Date());

function PaneHeader({ onBack, title, subtitle, status, onRefresh, refreshing }) {
  return <header className="wa-pane-header bk-pane-header">
    <button type="button" className="wa-icon-button wa-back" onClick={onBack} aria-label="Back to bookings list"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5 8 12l7 7"/></svg></button>
    <div className="wa-pane-title"><strong>{title}</strong><span>{subtitle}</span></div>
    {status && <Pill value={status} />}
    <button type="button" className="wa-icon-button" onClick={onRefresh} disabled={refreshing} aria-label="Refresh booking" title="Refresh booking"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/></svg></button>
  </header>;
}

function VendorBookingDetail({ bookingId, notice: initialNotice, onChanged, onBack }) {
  const navigate = useNavigate();
  const dialog = useDialog();
  const result = useLoad(`/bookings/${bookingId}`);
  const booking = result.data?.booking || result.data;
  const [busy, setBusy] = useState(''); const [error, setError] = useState(''); const [notice, setNotice] = useState(initialNotice || ''); const [proofs, setProofs] = useState({});
  const reload = result.load;
  const refresh = useCallback(async () => { await reload(); onChanged(); }, [reload, onChanged]);

  useEffect(() => {
    let active = true;
    const pending = (booking?.payments || []).filter(payment => payment.method === 'BANK_TRANSFER' && payment.status === 'PROOF_SUBMITTED');
    if (!pending.length) return undefined;
    Promise.all(pending.map(async payment => { try { return [payment.id, await apiRequest(`/payments/${payment.id}/receipt`)]; } catch { return [payment.id, null]; } }))
      .then(entries => { if (active) setProofs(Object.fromEntries(entries)); });
    return () => { active = false; };
  }, [booking?.id, booking?.payments]);

  async function run(key, action, success) {
    setBusy(key); setError(''); setNotice('');
    try { const done = await action(); if (done === false) return; setNotice(success); await refresh(); }
    catch (requestError) { setError(formatError(requestError)); }
    finally { setBusy(''); }
  }
  const markCash = payment => run(`${payment.id}:cash`, () => apiRequest(`/vendors/me/payments/${payment.id}/mark-cash-received`, { method: 'POST', body: { amountPaisa: payment.amountPaisa } }), 'Cash payment recorded.');
  const approve = payment => run(`${payment.id}:approve`, () => apiRequest(`/vendors/me/payments/${payment.id}/approve-transfer`, { method: 'POST', body: {} }), 'Bank transfer approved.');
  const reject = payment => run(`${payment.id}:reject`, async () => {
    const reason = await dialog.prompt({ title: 'Reject this transfer receipt?', message: 'The player sees your reason and can upload a new receipt.', label: 'Reason', placeholder: 'For example: amount does not match, or receipt is unreadable', minLength: 5, confirmLabel: 'Reject receipt', tone: 'danger' });
    if (reason === null) return false;
    return apiRequest(`/vendors/me/payments/${payment.id}/reject-transfer`, { method: 'POST', body: { reason } });
  }, 'Transfer receipt rejected. The player was asked for a new one.');
  const complete = () => run('complete', () => apiRequest(`/vendors/me/bookings/${bookingId}/complete`, { method: 'POST', body: {} }), 'Booking marked completed. The player can now review your venue.');
  const cancel = () => run('cancel', async () => {
    const reason = await dialog.prompt({ title: 'Cancel this booking?', message: 'The court time is released. Any amount already paid goes to your refund queue so you can return it.', label: 'Reason for the player (optional)', placeholder: 'For example: court maintenance', minLength: 0, confirmLabel: 'Cancel booking', cancelLabel: 'Keep booking', tone: 'danger' });
    if (reason === null) return false;
    return apiRequest(`/bookings/${bookingId}/cancel`, { method: 'POST', body: reason ? { reason } : {} });
  }, 'Booking cancelled and the court time released.');
  async function chat() {
    setBusy('chat'); setError('');
    try { const conversation = await apiRequest(`/vendors/me/bookings/${bookingId}/conversation`, { method: 'POST', body: {} }); navigate(`/vendor/chat/${conversation.id}`); }
    catch (requestError) { setError(formatError(requestError)); }
    finally { setBusy(''); }
  }

  const name = booking ? booking.playerName || booking.customerName || 'Customer' : 'Loading booking…';
  const canCancel = booking && ['PENDING_PAYMENT', 'CONFIRMED'].includes(booking.status) && new Date(booking.startsAt) > new Date() && booking.source !== 'tournament';
  return <>
    <PaneHeader onBack={onBack} title={name} subtitle={booking ? `${booking.groundName} · ${dateTime(booking.startsAt)}` : ''} status={booking?.status} onRefresh={refresh} refreshing={result.loading} />
    <div className="bk-pane-body">
      {notice && <p className="form-message form-message-success" role="status">{notice}</p>}
      {error && <p className="form-message form-message-error" role="alert">{error}</p>}
      {result.loading && !booking ? <p className="bk-note">Loading booking…</p> : result.error && !booking ? <div className="form-message form-message-error" role="alert">{result.error} <button type="button" className="text-button" onClick={result.load}>Try again</button></div> : booking ? <>
        <section className="bk-section"><h2>Booking</h2>
          <dl className="feature-dl">
            <dt>Customer</dt><dd>{name} <span className="bk-source">{SOURCE_ICON[booking.source]} {statusLabel(booking.source)}</span></dd>
            <dt>Phone</dt><dd>{booking.customerPhone ? <a href={`tel:${booking.customerPhone}`}>{booking.customerPhone}</a> : 'Not shared'}</dd>
            <dt>Court</dt><dd>{booking.venueName} · {booking.groundName}</dd>
            <dt>Date and time</dt><dd>{booking.date} · {booking.startTime}–{booking.endTime} <small>({booking.timeZone})</small></dd>
            <dt>Payment</dt><dd><Pill value={booking.paymentStatus} /></dd>
            {booking.addOns?.length > 0 && <><dt>Add-ons</dt><dd><span className="addon-chips">{booking.addOns.map(item => <span key={item.equipmentId || item.name} className="addon-chip"><Icon name={addOnIcon(item.name)} size={16} />{item.name} × {item.quantity}</span>)}</span> <small>{money(booking.addOnsTotalPKR)}</small></dd></>}
            <dt>Total</dt><dd><strong>{money(booking.totalPKR)}</strong></dd>
            {booking.participants?.length > 1 && <><dt>Players</dt><dd>{booking.participants.map(item => item.name).join(', ')}</dd></>}
            <dt>Reference</dt><dd className="bk-reference">{booking.id}</dd>
          </dl>
          <div className="button-row">
            {booking.customerUserId && booking.source === 'player' && <Button type="button" disabled={Boolean(busy)} onClick={chat}>{busy === 'chat' ? 'Opening chat…' : 'Chat with customer'}</Button>}
            {booking.status === 'CONFIRMED' && new Date(booking.endsAt) < new Date() && <Button type="button" variant="secondary" disabled={Boolean(busy)} onClick={complete}>{busy === 'complete' ? 'Completing…' : 'Mark completed'}</Button>}
            {canCancel && <Button type="button" variant="quiet" className="bk-danger" disabled={Boolean(busy)} onClick={cancel}>{busy === 'cancel' ? 'Cancelling…' : 'Cancel booking'}</Button>}
          </div>
          {booking.source === 'walk-in' && <p className="bk-note">Walk-in customers don’t have a PlaySpot account{booking.customerPhone ? ', so call them on the number above.' : '.'}</p>}
        </section>
        <section className="bk-section"><h2>Payments</h2>{booking.payments?.length ? booking.payments.map(payment => <article className="vendor-payment-row" key={payment.id}>
          <div><strong>{statusLabel(payment.method)} <Pill value={payment.status} /></strong><p>{money(Number(payment.amountPaisa || 0) / 100)} · {statusLabel(payment.purpose)}</p>
            {payment.status === 'REFUNDED' && payment.refundMethod && <small>Refunded via {methodLabel(payment.refundMethod)}{payment.refundReference ? ` · ref ${payment.refundReference}` : ''}</small>}</div>
          {payment.status === 'DUE_AT_VENUE' && <Button type="button" variant="secondary" disabled={Boolean(busy)} onClick={() => markCash(payment)}>Record cash received</Button>}
          {payment.status === 'PROOF_SUBMITTED' && <div className="button-row">{proofs[payment.id]?.signedUrl && <a className="button button-secondary" href={backendUrl(proofs[payment.id].signedUrl)} target="_blank" rel="noreferrer">View receipt</a>}<Button type="button" disabled={Boolean(busy)} onClick={() => approve(payment)}>Approve transfer</Button><Button type="button" variant="secondary" disabled={Boolean(busy)} onClick={() => reject(payment)}>Reject</Button></div>}
          {payment.status === 'REFUND_PENDING' && <div className="vendor-span"><p className="bk-note">This payment needs to go back to the player.</p><RefundForm compact payment={payment} onDone={() => { setNotice('Refund recorded. The player has been notified.'); refresh(); }} /></div>}
        </article>) : <p className="empty-inline">No payment records for this booking.</p>}</section>
      </> : null}
    </div>
  </>;
}

export function VendorBookingsPage() {
  const { bookingId } = useParams();
  const { state } = useLocation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [filter, setFilter] = useState('UPCOMING');
  const [query, setQuery] = useState('');
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const params = new URLSearchParams({ limit: '50' }); if (from) params.set('from', from); if (to) params.set('to', to);
  const result = useLoad(`/vendors/me/bookings?${params}`, []);

  useEffect(() => {
    if (!user?.id) return;
    if (bookingId) { writeLast(user.id, bookingId); return; }
    const last = readLast(user.id);
    if (last) navigate(`/vendor/bookings/${last}`, { replace: true });
  }, [bookingId, user?.id, navigate]);

  const all = useMemo(() => rowsOf(result.data, 'bookings').slice().sort((a, b) => {
    const au = isUpcoming(a); const bu = isUpcoming(b);
    if (au !== bu) return au ? -1 : 1;
    return au ? new Date(a.startsAt) - new Date(b.startsAt) : new Date(b.startsAt) - new Date(a.startsAt);
  }), [result.data]);
  const rows = all.filter(item => {
    if (filter === 'UPCOMING' && !isUpcoming(item)) return false;
    if (filter === 'PLAYER' && item.source !== 'player') return false;
    if (filter === 'WALK_IN' && item.source !== 'walk-in') return false;
    if (filter === 'TOURNAMENT' && item.source !== 'tournament') return false;
    if (filter === 'CANCELLED' && !['CANCELLED', 'EXPIRED'].includes(item.status)) return false;
    if (filter === 'ATTENTION' && !needsAction(item)) return false;
    const text = query.trim().toLowerCase();
    return !text || `${item.playerName || ''} ${item.customerName || ''} ${item.customerPhone || ''} ${item.groundName} ${item.venueName}`.toLowerCase().includes(text);
  });
  const attention = all.filter(needsAction).length;
  function close() { if (user?.id) writeLast(user.id, ''); navigate('/vendor/bookings'); }
  const missing = bookingId && !result.loading && all.length > 0 && !all.some(item => item.id === bookingId);

  return <WorkspaceFrame role="vendor" mainClassName="workspace-main-flush">
    <section className={`wa-shell bk-shell${bookingId ? ' has-selection' : ''}`} aria-label="Bookings">
      <aside className="wa-sidebar" aria-label="Bookings list">
        <header className="wa-sidebar-header"><div><h1>Bookings</h1><span className="wa-unread-total">{all.filter(isUpcoming).length} upcoming{attention ? ` · ${attention} need action` : ''}</span></div>
          <div className="button-row"><Link className="wa-icon-button" to="/vendor/bookings/new" aria-label="Record a walk-in" title="Record a walk-in"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></Link>
            <button type="button" className="wa-icon-button" onClick={result.load} disabled={result.loading} aria-label="Refresh bookings" title="Refresh bookings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/></svg></button></div>
        </header>
        <div className="wa-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m16 16 4.5 4.5"/></svg><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search name, phone or court" aria-label="Search bookings" /></div>
        <div className="wa-filters" role="group" aria-label="Filter bookings">{FILTERS.map(([value, label]) => <button key={value} type="button" className={filter === value ? 'selected' : ''} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}{value === 'ATTENTION' && attention ? ` (${attention})` : ''}</button>)}</div>
        <details className="bk-date-filter"><summary>Date range{from || to ? `: ${from || '…'} – ${to || '…'}` : ''}</summary><div><label>From<input type="date" value={from} onChange={event => setFrom(event.target.value)} /></label><label>To<input type="date" value={to} min={from || undefined} onChange={event => setTo(event.target.value)} /></label>{(from || to) && <button type="button" className="text-button" onClick={() => { setFrom(''); setTo(''); }}>Clear</button>}</div></details>
        <div className="wa-list">
          {result.error && <div className="wa-list-note is-error" role="alert">{result.error} <button type="button" className="text-button" onClick={result.load}>Try again</button></div>}
          {result.loading && !all.length ? <p className="wa-list-note">Loading bookings…</p> : rows.length ? rows.map(item => {
            const active = item.id === bookingId;
            return <button type="button" key={item.id} className={`wa-row bk-row${active ? ' is-active' : ''}`} aria-current={active ? 'true' : undefined} onClick={() => navigate(`/vendor/bookings/${item.id}`)}>
              <span className={`bk-date${isUpcoming(item) ? ' is-upcoming' : ''}`} aria-hidden="true"><b>{shortDate(item.startsAt).split(' ')[0]}</b><small>{shortDate(item.startsAt).split(' ').slice(1).join(' ')}</small></span>
              <span className="wa-row-copy">
                <span className="wa-row-top"><strong>{item.playerName || item.customerName || 'Customer'}</strong><time dateTime={item.startsAt}>{shortTime(item.startsAt)}</time></span>
                <span className="wa-row-bottom"><span className="wa-row-preview">{SOURCE_ICON[item.source]} {item.groundName} · {item.venueName}</span><span className="bk-amount">{money(item.totalPKR)}</span></span>
                <span className="wa-row-context"><Pill value={item.status} />{item.paymentStatus !== 'PAID' && <Pill value={item.paymentStatus} />}{needsAction(item) && <span className="bk-pill tone-warn">Needs action</span>}</span>
              </span>
            </button>;
          }) : <div className="wa-list-empty">{all.length ? <><strong>Nothing in this filter</strong><p>Try another filter, search or date range.</p></> : <><strong>No bookings yet</strong><p>Player bookings, walk-ins and tournament reservations appear here.</p><Button as={Link} to="/vendor/bookings/new">Record a walk-in</Button></>}</div>}
        </div>
      </aside>
      <section className="wa-pane bk-pane" aria-label="Booking details">
        {bookingId && !missing ? <VendorBookingDetail key={bookingId} bookingId={bookingId} notice={state?.notice} onChanged={result.load} onBack={close} />
          : missing ? <div className="wa-placeholder"><h2>Booking not in this list</h2><p>It may be outside the selected dates. Clear the date range or open it from a notification.</p><VendorBookingFallback bookingId={bookingId} onBack={close} /></div>
          : <div className="wa-placeholder"><span className="wa-placeholder-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></svg></span><h2>Your bookings</h2><p>Select a booking to see the customer, take payments, chat with them, or record a refund.</p></div>}
      </section>
    </section>
  </WorkspaceFrame>;
}

function VendorBookingFallback({ bookingId, onBack }) {
  const [open, setOpen] = useState(false);
  if (open) return <div className="bk-fallback"><VendorBookingDetail bookingId={bookingId} onChanged={() => {}} onBack={onBack} /></div>;
  return <div className="button-row"><Button type="button" onClick={() => setOpen(true)}>Open it anyway</Button><Button type="button" variant="secondary" onClick={onBack}>Back to bookings</Button></div>;
}

export const VendorBookingDetailPage = VendorBookingsPage;
