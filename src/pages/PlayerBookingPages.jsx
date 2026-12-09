import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import WorkspaceFrame from '../components/WorkspaceFrame';
import { Button } from '../components/ui';
import { apiRequest } from '../services/apiClient';
import { uploadPaymentReceipt } from '../services/uploads';
import { useAuth } from '../auth/AuthContext';
import { useDialog } from '../components/Dialog';
import Icon, { SportLabel, addOnIcon } from '../components/Icon';

const money = value => `PKR ${((Number(value) || 0) / 100).toLocaleString('en-PK', { maximumFractionDigits: 0 })}`;
const date = value => value ? new Date(value).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'Time not available';
const shortDate = value => value ? new Date(value).toLocaleDateString([], { day: 'numeric', month: 'short' }) : '';
const shortTime = value => value ? new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
const statusText = value => String(value || 'UNKNOWN').replaceAll('_', ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase());
const statusTone = value => ({ CONFIRMED: 'good', COMPLETED: 'done', PAID: 'good', SUCCEEDED: 'good', REGISTERED: 'good', ACTIVE: 'good', UPCOMING: 'good', PENDING_PAYMENT: 'warn', PENDING: 'warn', DUE_AT_VENUE: 'warn', AWAITING_TRANSFER: 'warn', PROOF_SUBMITTED: 'warn', CANCELLED: 'bad', EXPIRED: 'bad', FAILED: 'bad', REJECTED: 'bad' })[String(value || '').toUpperCase()] || 'neutral';

const lastBookingKey = userId => `playspot-web.last-booking.${userId}`;
function readLastBooking(userId) { try { return window.localStorage.getItem(lastBookingKey(userId)) || ''; } catch { return ''; } }
function writeLastBooking(userId, value) {
  try { if (value) window.localStorage.setItem(lastBookingKey(userId), value); else window.localStorage.removeItem(lastBookingKey(userId)); }
  catch { /* Browser storage is optional; the URL still selects the booking. */ }
}

function useLoad(path) {
  const [data, setData] = useState(null); const [error, setError] = useState(''); const [loading, setLoading] = useState(Boolean(path));
  const load = useCallback(async () => {
    if (!path) return;
    setLoading(true); setError('');
    try { setData(await apiRequest(path)); } catch (e) { setError(e.message); } finally { setLoading(false); }
  }, [path]);
  useEffect(() => {
    setData(null);
    load();
    const onFocus = () => { if (document.visibilityState === 'visible') load(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);
  return { data, setData, error, loading, load };
}

async function openVenueChat(venueId) {
  const conversations = await apiRequest('/conversations');
  const existing = (Array.isArray(conversations) ? conversations : []).find(item => item.venueId === venueId && String(item.kind).toUpperCase() === 'VENUE_VENDOR');
  return existing || apiRequest(`/venues/${venueId}/conversations`, { method: 'POST', body: {} });
}

function BankInstructions({ instructions }) {
  const rows = [['Bank', instructions.bankName], ['Account title', instructions.accountTitle], ['IBAN', instructions.iban], ['Account number', instructions.accountNumber], ['Amount', instructions.amountPaisa !== undefined ? money(instructions.amountPaisa) : null]].filter(([, value]) => value);
  return <div className="feature-note bank-instructions">
    <dl className="feature-dl">{rows.map(([label, value]) => <Fragment key={label}><dt>{label}</dt><dd>{value}</dd></Fragment>)}</dl>
    {instructions.instructions && <p>{instructions.instructions}</p>}
  </div>;
}

function PaymentActions({ payment, booking, onRefresh }) {
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState(''); const [error, setError] = useState('');
  const [instructions, setInstructions] = useState(null); const [freshPayment, setFreshPayment] = useState(payment);
  useEffect(() => {
    let active = true;
    const refresh = () => apiRequest(`/payments/${payment.id}`).then(result => { if (active) setFreshPayment(result.payment || result); }).catch(() => {});
    refresh(); window.addEventListener('focus', refresh);
    return () => { active = false; window.removeEventListener('focus', refresh); };
  }, [payment.id, payment.status]);
  const current = freshPayment || payment;
  async function run(action) {
    setBusy(true); setError(''); setMessage('');
    try { const result = await action(); setMessage(result); const latest = await apiRequest(`/payments/${payment.id}`); setFreshPayment(latest.payment || latest); await onRefresh(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function online() { const checkout = await apiRequest(`/payments/${payment.id}/checkout`, { method: 'POST', body: {} }); if (checkout.checkoutUrl) { window.location.assign(checkout.checkoutUrl); return 'Opening checkout. Payment status remains controlled by the server.'; } if (checkout.simulation) return 'Development simulation only: no real payment was made.'; return 'The provider did not return a hosted checkout URL.'; }
  async function simulate(result) { await apiRequest(`/payments/${payment.id}/simulate`, { method: 'POST', body: { result } }); return `Development simulation recorded: ${result}.`; }
  async function showInstructions() { setInstructions(await apiRequest(`/bookings/${booking.id}/payment-instructions`)); }
  async function upload(event) { event.preventDefault(); const formElement = event.currentTarget; const file = formElement.elements.receipt.files?.[0]; if (!file) return; await run(async () => { await uploadPaymentReceipt(payment.id, file); return 'Receipt submitted for venue review. This does not mark payment as paid.'; }); formElement.reset(); }
  return <div className="payment-actions"><p><strong>{statusText(current.method)}</strong> <span className={`bk-pill tone-${statusTone(current.status)}`}>{statusText(current.status)}</span> · {money(current.amountPaisa)}</p>
    {current.method === 'ONLINE' && current.status === 'PENDING' && <Button disabled={busy} onClick={() => run(online)}>Continue to checkout</Button>}
    {current.method === 'ONLINE' && current.provider === 'DEVELOPMENT_MOCK' && ['PENDING', 'FAILED', 'CANCELLED'].includes(current.status) && <div className="button-row"><Button variant="secondary" disabled={busy} onClick={() => run(() => simulate('succeeded'))}>Simulate success (development)</Button><Button variant="secondary" disabled={busy} onClick={() => run(() => simulate('failed'))}>Simulate failure</Button></div>}
    {current.method === 'BANK_TRANSFER' && ['PENDING', 'AWAITING_TRANSFER', 'FAILED', 'REJECTED'].includes(current.status) && <><Button variant="secondary" disabled={busy} onClick={() => run(async () => { await showInstructions(); return 'Transfer instructions loaded.'; })}>View transfer instructions</Button><form className="receipt-form" onSubmit={upload}><label>Upload transfer receipt (PDF, JPG or PNG, max 5 MB)<input name="receipt" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required /></label><Button type="submit" disabled={busy}>Submit receipt</Button></form></>}
    {current.method === 'PAY_AT_VENUE' && current.status === 'DUE_AT_VENUE' && <p className="feature-note">Payment remains due at the venue until the venue records collection.</p>}
    {current.status === 'REFUND_PENDING' && <p className="feature-note refund-note">Refund on its way: the venue has been asked to return {money(current.amountPaisa)}. You will get a notification when it is sent.</p>}
    {current.status === 'REFUNDED' && <p className="feature-note refund-note is-done">Refunded{current.refundMethod ? ` via ${statusText(current.refundMethod === 'ORIGINAL_METHOD' ? 'original payment method' : current.refundMethod)}` : ''}{current.refundReference ? ` · ref ${current.refundReference}` : ''}{current.refundedAt ? ` on ${new Date(current.refundedAt).toLocaleDateString()}` : ''}.</p>}
    {instructions && <BankInstructions instructions={instructions} />}
    {message && <p role="status" className="form-message form-message-success">{message}</p>}{error && <p role="alert" className="form-message form-message-error">{error}</p>}
  </div>;
}

function BookingDetail({ bookingId, onChanged, onBack }) {
  const navigate = useNavigate();
  const dialog = useDialog();
  const { data, setData, error, loading, load } = useLoad(`/bookings/${bookingId}`);
  const [actionError, setActionError] = useState(''); const [busy, setBusy] = useState(false); const [chatBusy, setChatBusy] = useState(false);
  const booking = data?.booking || data;
  const refresh = useCallback(async () => { await load(); onChanged(); }, [load, onChanged]);
  async function cancel() {
    if (!await dialog.confirm({ title: 'Cancel this booking?', message: 'The court time is released. If you already paid, the venue is asked to refund you, and you will be notified when it is done.', confirmLabel: 'Cancel booking', cancelLabel: 'Keep booking', tone: 'danger' })) return;
    setBusy(true); setActionError('');
    try { const result = await apiRequest(`/bookings/${bookingId}/cancel`, { method: 'POST', body: {} }); setData(result.booking); onChanged(); }
    catch (e) { setActionError(e.message); }
    finally { setBusy(false); }
  }
  async function chatWithVendor() {
    if (!booking?.venueId) return;
    setChatBusy(true); setActionError('');
    try { const conversation = await openVenueChat(booking.venueId); navigate(`/player/chat/${conversation.id}`); }
    catch (e) { setActionError(e.message); }
    finally { setChatBusy(false); }
  }
  const title = booking?.venue?.name || booking?.venueName || 'Court reservation';
  const canCancel = booking && ['PENDING_PAYMENT', 'CONFIRMED'].includes(booking.status) && new Date(booking.startsAt || booking.startAt) > new Date();
  return <>
    <PaneHeader onBack={onBack} title={loading && !booking ? 'Loading booking…' : title} subtitle={booking ? `${booking.court?.name || booking.courtName || booking.groundName || 'Court'} · ${date(booking.startsAt || booking.startAt)}` : ''} status={booking?.status} onRefresh={refresh} refreshing={loading} />
    <div className="bk-pane-body">
      {loading && !booking ? <p className="bk-note">Loading booking…</p> : error && !booking ? <div className="form-message form-message-error" role="alert">{error} <button type="button" className="text-button" onClick={load}>Try again</button></div> : booking ? <>
        <section className="bk-section"><h2>Reservation summary</h2>
          <dl className="feature-dl">
            <dt>Venue</dt><dd>{title}</dd>
            <dt>Court</dt><dd>{booking.court?.name || booking.courtName || booking.groundName || 'Court'}</dd>
            <dt>Date and time</dt><dd>{booking.date && booking.startTime ? `${booking.date} · ${booking.startTime}–${booking.endTime}` : date(booking.startsAt || booking.startAt)}</dd>
            <dt>Status</dt><dd><span className={`bk-pill tone-${statusTone(booking.status)}`}>{statusText(booking.status)}</span></dd>
            <dt>Payment status</dt><dd><span className={`bk-pill tone-${statusTone(booking.paymentStatus)}`}>{statusText(booking.paymentStatus)}</span></dd>
            {booking.addOns?.length > 0 && <><dt>Add-ons</dt><dd><span className="addon-chips">{booking.addOns.map(item => <span key={item.equipmentId || item.name} className="addon-chip"><Icon name={addOnIcon(item.name)} size={16} />{item.name} × {item.quantity}</span>)}</span></dd></>}
            <dt>Total</dt><dd><strong>{money(booking.totalPaisa ?? booking.totalPKR * 100)}</strong></dd>
            <dt>Booking reference</dt><dd className="bk-reference">{booking.id}</dd>
          </dl>
          <div className="button-row">
            <Button type="button" variant="secondary" disabled={chatBusy} onClick={chatWithVendor}>{chatBusy ? 'Opening chat…' : 'Chat with venue'}</Button>
            {booking.venueId && <Button as={Link} to={`/player/venues/${booking.venueId}`} variant="quiet">View venue</Button>}
            {canCancel && <Button variant="quiet" className="bk-danger" disabled={busy} onClick={cancel}>{busy ? 'Cancelling…' : 'Cancel booking'}</Button>}
          </div>
          {actionError && <p role="alert" className="form-message form-message-error">{actionError}</p>}
        </section>
        <section className="bk-section"><h2>Payment</h2>{(booking.payments || []).length ? booking.payments.map(payment => <PaymentActions key={payment.id} payment={payment} booking={booking} onRefresh={refresh} />) : <p className="bk-note">No payment record was returned for this booking.</p>}</section>
      </> : null}
    </div>
  </>;
}

function TournamentEntryDetail({ entry, onBack, onRefresh, refreshing }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function openChat() {
    setBusy(true); setError('');
    try {
      const conversations = await apiRequest('/conversations');
      const chat = (Array.isArray(conversations) ? conversations : []).find(item => item.tournament?.id === entry.id);
      if (!chat) throw new Error('The tournament group chat is not available for your account yet.');
      navigate(`/player/chat/${chat.id}`);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  const participant = entry.participant;
  return <>
    <PaneHeader onBack={onBack} title={entry.title} subtitle={`${entry.venue?.name || 'Venue'} · ${date(entry.startsAt)}`} status={entry.status} onRefresh={onRefresh} refreshing={refreshing} />
    <div className="bk-pane-body">
      <section className="bk-section"><h2>Tournament registration</h2>
        <dl className="feature-dl">
          <dt>Sport</dt><dd>{entry.sport?.name ? <SportLabel sport={entry.sport} /> : 'Tournament'}</dd>
          <dt>Venue</dt><dd>{entry.venue?.name || 'Venue'}</dd>
          <dt>Starts</dt><dd>{date(entry.startsAt)}</dd>
          <dt>Ends</dt><dd>{date(entry.endsAt)}</dd>
          <dt>Tournament status</dt><dd><span className={`bk-pill tone-${statusTone(entry.status)}`}>{statusText(entry.status)}</span></dd>
          <dt>Team</dt><dd>{participant.teamName || 'Individual entry'}</dd>
          {participant.teamMemberNames?.length > 0 && <><dt>Teammates</dt><dd>{participant.teamMemberNames.join(', ')}</dd></>}
          <dt>Entry payment</dt><dd><span className={`bk-pill tone-${statusTone(participant.paymentStatus)}`}>{statusText(participant.paymentStatus)}</span></dd>
          <dt>Team entry fee</dt><dd><strong>{money(participant.totalEntryFeePaisa)}</strong></dd>
          {entry.winnerTeamName && <><dt>Winner</dt><dd>{entry.winnerTeamName}</dd></>}
        </dl>
        <div className="button-row"><Button as={Link} to={`/player/tournaments/${entry.id}`}>Open tournament</Button><Button type="button" variant="secondary" disabled={busy} onClick={openChat}>{busy ? 'Opening…' : 'Tournament group chat'}</Button></div>
        {error && <p role="alert" className="form-message form-message-error">{error}</p>}
      </section>
    </div>
  </>;
}

function PaneHeader({ onBack, title, subtitle, status, onRefresh, refreshing }) {
  return <header className="wa-pane-header bk-pane-header">
    <button type="button" className="wa-icon-button wa-back" onClick={onBack} aria-label="Back to bookings list"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5 8 12l7 7"/></svg></button>
    <div className="wa-pane-title"><strong>{title}</strong><span>{subtitle}</span></div>
    {status && <span className={`bk-pill tone-${statusTone(status)}`}>{statusText(status)}</span>}
    <button type="button" className="wa-icon-button" onClick={onRefresh} disabled={refreshing} aria-label="Refresh details" title="Refresh details"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/></svg></button>
  </header>;
}

const FILTERS = [['ALL', 'All'], ['UPCOMING', 'Upcoming'], ['PAST', 'Past'], ['CANCELLED', 'Cancelled']];
const isClosed = status => ['CANCELLED', 'EXPIRED'].includes(String(status || '').toUpperCase());

export function PlayerBookingsPage() {
  const { bookingId, tournamentId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const userId = user?.id;
  const selectedKey = bookingId ? `b:${bookingId}` : tournamentId ? `t:${tournamentId}` : '';
  const bookings = useLoad('/bookings/me?limit=50');
  const tournaments = useLoad('/tournaments/me');
  const [filter, setFilter] = useState('ALL');
  const [query, setQuery] = useState('');

  // Reopen the booking that was last selected, as the Chats page does.
  useEffect(() => {
    if (!userId) return;
    if (bookingId) { writeLastBooking(userId, bookingId); return; }
    if (tournamentId) { writeLastBooking(userId, `tournament/${tournamentId}`); return; }
    const last = readLastBooking(userId);
    if (last) navigate(`/player/bookings/${last}`, { replace: true });
  }, [bookingId, tournamentId, userId, navigate]);

  const rows = useMemo(() => {
    const now = Date.now();
    const courtRows = (Array.isArray(bookings.data) ? bookings.data : bookings.data?.bookings || []).map(item => ({
      key: `b:${item.id}`, path: item.id, kind: 'court', id: item.id,
      title: item.venue?.name || item.venueName || 'Venue booking',
      subtitle: item.court?.name || item.courtName || item.groundName || 'Court',
      startsAt: item.startsAt || item.startAt, status: item.status, amount: item.totalPaisa ?? item.totalPKR * 100, raw: item,
    }));
    const tournamentRows = (Array.isArray(tournaments.data) ? tournaments.data : []).flatMap(item => {
      const participant = (item.participants || []).find(row => row.userId === userId);
      return participant ? [{
        key: `t:${item.id}`, path: `tournament/${item.id}`, kind: 'tournament', id: item.id,
        title: item.title, subtitle: `${item.venue?.name || 'Venue'} · ${participant.teamName || 'Team entry'}`,
        startsAt: item.startsAt, status: item.status, amount: participant.totalEntryFeePaisa, raw: { ...item, participant },
      }] : [];
    });
    return [...courtRows, ...tournamentRows].map(item => ({ ...item, upcoming: new Date(item.startsAt).getTime() >= now && !isClosed(item.status) && item.status !== 'COMPLETED' }))
      .sort((a, b) => (a.upcoming === b.upcoming ? 0 : a.upcoming ? -1 : 1) || (a.upcoming ? String(a.startsAt).localeCompare(String(b.startsAt)) : String(b.startsAt).localeCompare(String(a.startsAt))));
  }, [bookings.data, tournaments.data, userId]);

  const visibleRows = rows.filter(item => {
    if (filter === 'UPCOMING' && !item.upcoming) return false;
    if (filter === 'PAST' && (item.upcoming || isClosed(item.status))) return false;
    if (filter === 'CANCELLED' && !isClosed(item.status)) return false;
    const text = query.trim().toLowerCase();
    return !text || `${item.title} ${item.subtitle}`.toLowerCase().includes(text);
  });
  const loading = bookings.loading || tournaments.loading;
  const error = [bookings.error, tournaments.error].filter(Boolean).join(' ');
  const loadBookings = bookings.load; const loadTournaments = tournaments.load;
  const refreshList = useCallback(() => { loadBookings(); loadTournaments(); }, [loadBookings, loadTournaments]);
  const selectedTournament = rows.find(item => item.key === selectedKey && item.kind === 'tournament');
  const tournamentMissing = Boolean(tournamentId) && !tournaments.loading && !selectedTournament;

  function closeDetail() {
    if (userId) writeLastBooking(userId, '');
    navigate('/player/bookings');
  }

  return <WorkspaceFrame role="player" mainClassName="workspace-main-flush">
    <section className={`wa-shell bk-shell${selectedKey ? ' has-selection' : ''}`} aria-label="My bookings">
      <aside className="wa-sidebar" aria-label="Bookings list">
        <header className="wa-sidebar-header"><div><h1>My bookings</h1><span className="wa-unread-total">{rows.filter(item => item.upcoming).length} upcoming</span></div>
          <button type="button" className="wa-icon-button" onClick={refreshList} disabled={loading} aria-label="Refresh bookings" title="Refresh bookings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/></svg></button>
        </header>
        <div className="wa-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m16 16 4.5 4.5"/></svg><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search venue, court or tournament" aria-label="Search bookings" /></div>
        <div className="wa-filters" role="group" aria-label="Filter bookings">{FILTERS.map(([value, label]) => <button key={value} type="button" className={filter === value ? 'selected' : ''} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}</div>
        <div className="wa-list">
          {error && <div className="wa-list-note is-error" role="alert">{error} <button type="button" className="text-button" onClick={refreshList}>Try again</button></div>}
          {loading && !rows.length ? <p className="wa-list-note">Loading bookings…</p> : visibleRows.length ? visibleRows.map(item => {
            const active = item.key === selectedKey;
            return <button type="button" key={item.key} className={`wa-row bk-row${active ? ' is-active' : ''}`} aria-current={active ? 'true' : undefined} onClick={() => navigate(`/player/bookings/${item.path}`)}>
              <span className={`bk-date${item.upcoming ? ' is-upcoming' : ''}`} aria-hidden="true"><b>{shortDate(item.startsAt).split(' ')[0]}</b><small>{shortDate(item.startsAt).split(' ').slice(1).join(' ')}</small></span>
              <span className="wa-row-copy">
                <span className="wa-row-top"><strong>{item.title}</strong><time dateTime={item.startsAt}>{shortTime(item.startsAt)}</time></span>
                <span className="wa-row-bottom"><span className="wa-row-preview">{item.kind === 'tournament' && <Icon name="trophy" size={14} />}{item.subtitle}</span><span className="bk-amount">{money(item.amount)}</span></span>
                <span className="wa-row-context"><span className={`bk-pill tone-${statusTone(item.status)}`}>{statusText(item.status)}</span></span>
              </span>
            </button>;
          }) : <div className="wa-list-empty">{rows.length ? <><strong>Nothing in this filter</strong><p>Try another filter or search.</p></> : <><strong>No bookings yet</strong><p>Court reservations and tournament entries will appear here.</p><div className="button-row"><Button as={Link} to="/player/venues">Find a venue</Button><Button as={Link} to="/player/tournaments" variant="secondary">Browse tournaments</Button></div></>}</div>}
        </div>
      </aside>
      <section className="wa-pane bk-pane" aria-label="Booking details">
        {bookingId ? <BookingDetail key={bookingId} bookingId={bookingId} onChanged={refreshList} onBack={closeDetail} />
          : tournamentId ? (selectedTournament ? <TournamentEntryDetail entry={selectedTournament.raw} onBack={closeDetail} onRefresh={refreshList} refreshing={loading} />
            : tournamentMissing ? <div className="wa-placeholder"><h2>Registration not found</h2><p>You are no longer registered for this tournament.</p><button type="button" className="button button-secondary" onClick={closeDetail}>Back to bookings</button></div>
              : <div className="wa-placeholder"><p>Loading tournament entry…</p></div>)
          : <div className="wa-placeholder">
            <span className="wa-placeholder-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></svg></span>
            <h2>Your bookings</h2><p>Select a booking from the list to see its payment, cancel it, or chat with the venue.</p>
          </div>}
      </section>
    </section>
  </WorkspaceFrame>;
}
