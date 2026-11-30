import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import WorkspaceFrame from '../components/WorkspaceFrame';
import { Button, Card } from '../components/ui';
import { apiRequest } from '../services/apiClient';
import { uploadPaymentReceipt } from '../services/uploads';
import { useAuth } from '../auth/AuthContext';

const money = value => `PKR ${((Number(value) || 0) / 100).toLocaleString('en-PK', { maximumFractionDigits: 0 })}`;
const date = value => value ? new Date(value).toLocaleString() : 'Time not available';
const statusText = value => String(value || 'UNKNOWN').replaceAll('_', ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase());

function useLoad(path) {
  const [data, setData] = useState(null); const [error, setError] = useState(''); const [loading, setLoading] = useState(true);
  const load = useCallback(async () => { setLoading(true); setError(''); try { setData(await apiRequest(path)); } catch (e) { setError(e.message); } finally { setLoading(false); } }, [path]);
  useEffect(() => {
    load();
    const onFocus = () => { if (document.visibilityState === 'visible') load(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);
  return { data, setData, error, loading, load };
}

export function PlayerBookingsPage() {
  const bookings = useLoad('/bookings/me?limit=50'); const tournaments = useLoad('/tournaments/me'); const { user } = useAuth();
  const courtRows = Array.isArray(bookings.data) ? bookings.data : bookings.data?.bookings || [];
  const tournamentRows = (Array.isArray(tournaments.data) ? tournaments.data : []).flatMap(item => {
    const participant = (item.participants || []).find(row => row.userId === user?.id);
    return participant ? [{ ...item, participant, isTournament: true }] : [];
  });
  const rows = [...courtRows.map(item => ({ ...item, isTournament: false })), ...tournamentRows].sort((a, b) => String(b.startsAt || '').localeCompare(String(a.startsAt || '')));
  const loading = bookings.loading || tournaments.loading; const error = [bookings.error, tournaments.error].filter(Boolean).join(' ');
  const refresh = () => Promise.all([bookings.load(), tournaments.load()]);
  return <WorkspaceFrame role="player"><section className="feature-page"><div className="feature-heading"><div><p className="account-kicker">Your activity</p><h1>My bookings</h1><p className="account-subtitle">Court reservations and tournament registrations from PlaySpot.</p></div><Button variant="secondary" onClick={refresh} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</Button></div>
    {loading ? <Card className="feature-card">Loading bookings and tournament registrations…</Card> : error ? <Card className="feature-card"><div className="form-message form-message-error" role="alert">{error}</div><Button onClick={refresh}>Try again</Button></Card> : !rows.length ? <Card className="feature-card feature-empty"><h2>No bookings yet</h2><p>Court reservations and tournament entries will appear here.</p><div className="button-row"><Button as={Link} to="/player/venues">Find a venue</Button><Button as={Link} to="/player/tournaments" variant="secondary">Browse tournaments</Button></div></Card> : <div className="feature-list">{rows.map(item => item.isTournament ? <Card key={`tournament-${item.id}`} className="feature-card booking-row"><div><p className="account-kicker">Tournament registration · {statusText(item.status)}</p><h2>{item.title}</h2><p>{item.venue?.name || 'Venue'} · {date(item.startsAt)}</p><p>{item.participant.teamName ? `Team · ${item.participant.teamName}` : 'Individual entry'} · Payment: {statusText(item.participant.paymentStatus)}</p></div><div className="booking-row-side"><strong>{money(item.participant.totalEntryFeePaisa)}</strong><Button as={Link} to={`/player/tournaments/${item.id}`} variant="secondary">View tournament</Button></div></Card> : <Card key={item.id} className="feature-card booking-row"><div><h2>{item.venue?.name || item.venueName || 'Venue booking'}</h2><p>{item.court?.name || item.courtName || item.groundName || 'Court'} · {date(item.startsAt || item.startAt)}</p><p>{statusText(item.status)} · Payment: {statusText(item.paymentStatus)}</p></div><div className="booking-row-side"><strong>{money(item.totalPaisa ?? item.totalPKR * 100)}</strong><Button as={Link} to={`/player/bookings/${item.id}`} variant="secondary">View booking</Button></div></Card>)}</div>}</section></WorkspaceFrame>;
}

function PaymentActions({ payment, booking, onRefresh }) {
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState(''); const [error, setError] = useState('');
  const [instructions, setInstructions] = useState(null); const [freshPayment,setFreshPayment]=useState(payment);
  useEffect(()=>{let active=true;const refresh=()=>apiRequest(`/payments/${payment.id}`).then(result=>{if(active)setFreshPayment(result.payment||result);}).catch(()=>{});refresh();window.addEventListener('focus',refresh);return()=>{active=false;window.removeEventListener('focus',refresh);};},[payment.id,payment.status]);
  if (!payment) return <p>No payment record was returned for this booking.</p>;
  const current=freshPayment||payment;
  async function run(action) { setBusy(true); setError(''); setMessage(''); try { const result = await action(); setMessage(result); const latest=await apiRequest(`/payments/${payment.id}`);setFreshPayment(latest.payment||latest);await onRefresh(); } catch (e) { setError(e.message); } finally { setBusy(false); } }
  async function online() { const checkout = await apiRequest(`/payments/${payment.id}/checkout`, { method: 'POST', body: {} }); if (checkout.checkoutUrl) { window.location.assign(checkout.checkoutUrl); return 'Opening checkout. Payment status remains controlled by the server.'; } if (checkout.simulation) return 'Development simulation only: no real payment was made.'; return 'The provider did not return a hosted checkout URL.'; }
  async function simulate(result) { await apiRequest(`/payments/${payment.id}/simulate`, { method: 'POST', body: { result } }); return `Development simulation recorded: ${result}.`; }
  async function showInstructions() { const result = await apiRequest(`/bookings/${booking.id}/payment-instructions`); setInstructions(result); }
  async function upload(event) { event.preventDefault(); const formElement = event.currentTarget; const file = formElement.elements.receipt.files?.[0]; if (!file) return; await run(async () => { await uploadPaymentReceipt(payment.id, file); return 'Receipt submitted for venue review. This does not mark payment as paid.'; }); formElement.reset(); }
  return <div className="payment-actions"><p><strong>{statusText(current.method)} · {statusText(current.status)}</strong> · {money(current.amountPaisa)}</p>
    {current.method === 'ONLINE' && current.status === 'PENDING' && <Button disabled={busy} onClick={() => run(online)}>Continue to checkout</Button>}
    {current.method === 'ONLINE' && current.provider === 'DEVELOPMENT_MOCK' && ['PENDING','FAILED','CANCELLED'].includes(current.status) && <div className="button-row"><Button variant="secondary" disabled={busy} onClick={() => run(() => simulate('succeeded'))}>Simulate success (development)</Button><Button variant="secondary" disabled={busy} onClick={() => run(() => simulate('failed'))}>Simulate failure</Button></div>}
    {current.method === 'BANK_TRANSFER' && ['PENDING','AWAITING_TRANSFER','FAILED'].includes(current.status) && <><Button variant="secondary" disabled={busy} onClick={() => run(async () => { await showInstructions(); return 'Transfer instructions loaded.'; })}>View transfer instructions</Button><form className="receipt-form" onSubmit={upload}><label>Upload transfer receipt (PDF, JPG or PNG, max 5 MB)<input name="receipt" type="file" accept="application/pdf,image/jpeg,image/png" required /></label><Button disabled={busy}>Submit receipt</Button></form></>}
    {current.method === 'PAY_AT_VENUE' && <p className="feature-note">Payment remains due at the venue until an authorized vendor records collection.</p>}
    {instructions && <div className="feature-note">{Object.entries(instructions).map(([key,value]) => <p key={key}><strong>{key}:</strong> {typeof value === 'string' || typeof value === 'number' ? value : JSON.stringify(value)}</p>)}</div>}
    {message && <p role="status" className="form-message form-message-success">{message}</p>}{error && <p role="alert" className="form-message form-message-error">{error}</p>}
  </div>;
}

export function PlayerBookingDetailPage() {
  const { bookingId } = useParams(); const navigate = useNavigate(); const { data, setData, error, loading, load } = useLoad(`/bookings/${bookingId}`); const [actionError,setActionError]=useState(''); const [busy,setBusy]=useState(false); const [chatBusy,setChatBusy]=useState(false);
  const booking = data?.booking || data;
  async function cancel() { if (!window.confirm('Cancel this booking? Any settled amount may become refund pending.')) return; setBusy(true); setActionError(''); try { const result=await apiRequest(`/bookings/${bookingId}/cancel`,{method:'POST',body:{}}); setData(result.booking); } catch(e) { setActionError(e.message); } finally {setBusy(false);} }
  async function chatWithVendor() { if (!booking?.venueId) return; setChatBusy(true); setActionError(''); try { const conversations=await apiRequest('/conversations'); const existing=conversations.find(item=>item.venueId===booking.venueId&&String(item.kind).toUpperCase()==='VENUE_VENDOR'); const conversation=existing||await apiRequest(`/venues/${booking.venueId}/conversations`,{method:'POST',body:{}}); navigate(`/player/chat/${conversation.id}`); } catch(e) { setActionError(e.message); } finally { setChatBusy(false); } }
  return <WorkspaceFrame role="player"><section className="feature-page"><Link className="back-link" to="/player/bookings">← My bookings</Link>{loading ? <Card className="feature-card">Loading booking…</Card> : error ? <Card className="feature-card"><p role="alert">{error}</p><Button onClick={load}>Try again</Button></Card> : booking ? <><div className="feature-heading"><div><p className="account-kicker">Booking details</p><h1>{booking.venue?.name || booking.venueName || 'Court reservation'}</h1><p className="account-subtitle">{booking.court?.name || booking.courtName || booking.groundName || 'Court'} · {date(booking.startsAt || booking.startAt)}</p></div><span className="status-pill">{statusText(booking.status)}</span></div><div className="feature-columns"><Card className="feature-card"><h2>Reservation summary</h2><dl className="feature-dl"><dt>Booking reference</dt><dd>{booking.id}</dd><dt>Payment status</dt><dd>{statusText(booking.paymentStatus)}</dd><dt>Total</dt><dd>{money(booking.totalPaisa ?? booking.totalPKR * 100)}</dd></dl><Button type="button" variant="secondary" disabled={chatBusy} onClick={chatWithVendor}>{chatBusy ? 'Opening chat…' : 'Chat with vendor'}</Button>{['PENDING_PAYMENT','CONFIRMED'].includes(booking.status) && new Date(booking.startsAt || booking.startAt)>new Date() && <Button variant="secondary" disabled={busy} onClick={cancel}>{busy?'Cancelling…':'Cancel booking'}</Button>}{actionError && <p role="alert" className="form-message form-message-error">{actionError}</p>}</Card><Card className="feature-card"><h2>Payment</h2>{(booking.payments || []).length ? booking.payments.map(payment=><PaymentActions key={payment.id} payment={payment} booking={booking} onRefresh={load}/>) : <p>Payment information is not available in this booking response.</p>}</Card></div></> : null}</section></WorkspaceFrame>;
}
