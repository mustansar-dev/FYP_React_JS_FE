import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Button, Card, Field } from '../../components/ui';
import { apiRequest } from '../../services/apiClient';
import { backendUrl, EmptyCard, ErrorCard, VendorPage, formatError, money, rowsOf, statusLabel, useLoad } from './shared';

export function VendorBookingsPage() {
  const [filter, setFilter] = useState('ALL'); const [status, setStatus] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const query = new URLSearchParams({ limit: '50' }); if (from) query.set('from', from); if (to) query.set('to', to); if (status) query.set('status', status);
  const result = useLoad(`/vendors/me/bookings?${query.toString()}&refresh=${refreshKey}`, []);
  const all = rowsOf(result.data, 'bookings');
  const rows = all.filter(item => filter === 'ALL' || (filter === 'PLAYER' && item.source === 'player') || (filter === 'WALK_IN' && item.source === 'walk-in') || (filter === 'TOURNAMENT' && item.source === 'tournament') || (filter === 'CANCELLED' && item.status === 'CANCELLED')).sort((a, b) => {
    const now = Date.now();
    const aUpcoming = new Date(a.startsAt).getTime() >= now && ['PENDING_PAYMENT', 'CONFIRMED'].includes(a.status);
    const bUpcoming = new Date(b.startsAt).getTime() >= now && ['PENDING_PAYMENT', 'CONFIRMED'].includes(b.status);
    if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;
    if (aUpcoming) return new Date(a.startsAt) - new Date(b.startsAt);
    return new Date(b.createdAt || b.startsAt) - new Date(a.createdAt || a.startsAt);
  });
  return <VendorPage title="Bookings" subtitle="Player names, walk-ins and hosted tournament reservations from your venues." actions={<><Button as={Link} to="/vendor/bookings/new" variant="secondary">Record a walk-in</Button><Button variant="secondary" onClick={() => setRefreshKey(value => value + 1)}>Refresh</Button></>}>
    <div className="vendor-filter-bar"><label className="vendor-field" htmlFor="booking-source">Type<select id="booking-source" value={filter} onChange={event => setFilter(event.target.value)}><option value="ALL">All bookings</option><option value="PLAYER">Player</option><option value="TOURNAMENT">Tournament</option><option value="WALK_IN">Walk-in</option><option value="CANCELLED">Cancelled</option></select></label><label className="vendor-field" htmlFor="booking-status">Status<select id="booking-status" value={status} onChange={event => setStatus(event.target.value)}><option value="">All statuses</option>{['PENDING_PAYMENT', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'EXPIRED'].map(value => <option key={value} value={value}>{statusLabel(value)}</option>)}</select></label><Field id="booking-from" label="From" type="date" value={from} onChange={event => setFrom(event.target.value)} /><Field id="booking-to" label="To" type="date" value={to} onChange={event => setTo(event.target.value)} /></div>
    <ErrorCard error={result.error} retry={result.load} />
    {result.loading ? <Card className="vendor-empty">Loading bookings…</Card> : rows.length ? <div className="vendor-booking-list">{rows.map(item => <Card className="vendor-booking-row" key={item.id}>
      <div><div className="vendor-inline-tags"><span className="status-pill">{statusLabel(item.source)}</span><span className="status-pill">{statusLabel(item.status)}</span></div><h2>{item.playerName || item.customerName || 'Player name unavailable'}</h2><p>{item.venueName} · {item.groundName} · {item.date} · {item.startTime}–{item.endTime}</p><small>Payment {statusLabel(item.paymentStatus)} · {item.id.slice(0, 8)}</small></div><div className="vendor-booking-side"><strong>{money(item.totalPKR)}</strong><Button as={Link} to={`/vendor/bookings/${item.id}`} variant="secondary">View booking</Button></div>
    </Card>)}</div> : <EmptyCard title="No bookings match"><p>Try a different date or filter. New player bookings and walk-ins will appear here.</p></EmptyCard>}
  </VendorPage>;
}

export function VendorBookingDetailPage() {
  const { bookingId } = useParams(); const { state } = useLocation(); const result = useLoad(`/bookings/${bookingId}`); const [busy, setBusy] = useState(''); const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [proofs, setProofs] = useState({});
  const booking = result.data?.booking || result.data;
  useEffect(() => {
    let active = true;
    const pending = (booking?.payments || []).filter(payment => payment.method === 'BANK_TRANSFER' && payment.status === 'PROOF_SUBMITTED');
    if (!pending.length) return undefined;
    Promise.all(pending.map(async payment => {
      try { const response = await apiRequest(`/payments/${payment.id}/receipt`); return [payment.id, response]; }
      catch { return [payment.id, null]; }
    })).then(entries => { if (active) setProofs(Object.fromEntries(entries)); });
    return () => { active = false; };
  }, [booking?.id, booking?.payments]);
  async function paymentAction(payment, action) {
    setBusy(`${payment.id}:${action}`); setError(''); setNotice('');
    try {
      if (action === 'cash') await apiRequest(`/vendors/me/payments/${payment.id}/mark-cash-received`, { method: 'POST', body: { amountPaisa: payment.amountPaisa } });
      if (action === 'approve') await apiRequest(`/vendors/me/payments/${payment.id}/approve-transfer`, { method: 'POST', body: {} });
      if (action === 'reject') {
        const reason = window.prompt('Reason for rejecting this transfer receipt (at least 5 characters):');
        if (reason === null) return;
        if (reason.trim().length < 5) throw new Error('Enter a rejection reason of at least 5 characters.');
        await apiRequest(`/vendors/me/payments/${payment.id}/reject-transfer`, { method: 'POST', body: { reason: reason.trim() } });
      }
      setNotice(action === 'cash' ? 'Cash collection recorded by PlaySpot.' : action === 'approve' ? 'Bank transfer approved.' : 'Transfer receipt rejected.'); await result.load();
    } catch (requestError) { setError(formatError(requestError)); }
    finally { setBusy(''); }
  }
  async function complete() {
    setBusy('complete'); setError('');
    try { await apiRequest(`/vendors/me/bookings/${bookingId}/complete`, { method: 'POST', body: {} }); setNotice('Booking marked completed.'); await result.load(); }
    catch (requestError) { setError(requestError.message); }
    finally { setBusy(''); }
  }
  return <VendorPage title="Booking details" subtitle="The player and payment states are returned by PlaySpot." actions={<Button as={Link} to="/vendor/bookings" variant="secondary">Back to bookings</Button>}>
    {state?.notice && <div className="form-message form-message-success" role="status">{state.notice}</div>}{notice && <div className="form-message form-message-success" role="status">{notice}</div>}<ErrorCard error={error || result.error} retry={result.load} />
    {result.loading ? <Card className="vendor-empty">Loading booking…</Card> : booking && <div className="vendor-columns"><Card className="vendor-panel"><div className="vendor-panel-heading"><div><p className="account-kicker">{statusLabel(booking.source)}</p><h2>{booking.playerName || booking.customerName || 'Player booking'}</h2></div><span className="status-pill">{statusLabel(booking.status)}</span></div>
      <dl className="vendor-dl"><dt>Venue</dt><dd>{booking.venueName}</dd><dt>Court</dt><dd>{booking.groundName}</dd><dt>Date and time</dt><dd>{booking.date} · {booking.startTime}–{booking.endTime} ({booking.timeZone})</dd><dt>Player contact</dt><dd>{booking.customerPhone || 'Not shared'}</dd><dt>Total</dt><dd>{money(booking.totalPKR)}</dd><dt>Booking payment state</dt><dd>{statusLabel(booking.paymentStatus)}</dd></dl>
      {booking.addOns?.length > 0 && <><h3>Add-ons</h3><ul>{booking.addOns.map(item => <li key={item.equipmentId}>{item.name} × {item.quantity} · {money(item.lineTotalPKR)}</li>)}</ul></>}
      {booking.status === 'CONFIRMED' && new Date(booking.endsAt) < new Date() && <Button onClick={complete} disabled={Boolean(busy)}>{busy === 'complete' ? 'Completing…' : 'Mark booking completed'}</Button>}
    </Card><Card className="vendor-panel"><h2>Payments</h2>{booking.payments?.length ? booking.payments.map(payment => <article className="vendor-payment-row" key={payment.id}><div><strong>{statusLabel(payment.method)} · {statusLabel(payment.status)}</strong><p>{money(Number(payment.amountPaisa || 0) / 100)} · {statusLabel(payment.purpose)}</p></div>
      {payment.status === 'DUE_AT_VENUE' && <Button type="button" variant="secondary" disabled={Boolean(busy)} onClick={() => paymentAction(payment, 'cash')}>Record cash received</Button>}
      {payment.status === 'PROOF_SUBMITTED' && <div className="button-row">{proofs[payment.id]?.signedUrl && <a className="button button-secondary" href={backendUrl(proofs[payment.id].signedUrl)} target="_blank" rel="noreferrer">View receipt</a>}<Button type="button" disabled={Boolean(busy) || !proofs[payment.id]?.signedUrl} onClick={() => paymentAction(payment, 'approve')}>Approve transfer</Button><Button type="button" variant="secondary" disabled={Boolean(busy) || !proofs[payment.id]?.signedUrl} onClick={() => paymentAction(payment, 'reject')}>Reject</Button></div>}
      {payment.status === 'PROOF_SUBMITTED' && !proofs[payment.id] && <p className="vendor-note">Receipt preview could not be loaded. Approval and rejection still use the vendor-authorized API.</p>}
    </article>) : <p className="empty-inline">No payment records were returned.</p>}</Card></div>}
  </VendorPage>;
}
