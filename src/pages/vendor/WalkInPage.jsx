import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, Field } from '../../components/ui';
import { apiRequest } from '../../services/apiClient';
import { EmptyCard, ErrorCard, VendorPage, formatError, money, rowsOf, todayKey, useLoad } from './shared';

export function VendorWalkInPage() {
  const navigate = useNavigate(); const venuesResult = useLoad('/vendors/me/venues', []); const venues = rowsOf(venuesResult.data, 'venues');
  const idempotencyKey = useRef('');
  const [venueId, setVenueId] = useState(''); const [courtId, setCourtId] = useState(''); const [date, setDate] = useState(todayKey()); const [availability, setAvailability] = useState(null);
  const [customerName, setCustomerName] = useState(''); const [customerPhone, setCustomerPhone] = useState(''); const [slot, setSlot] = useState(''); const [loading, setLoading] = useState(false); const [saving, setSaving] = useState(false); const [error, setError] = useState('');
  useEffect(() => { if (!venueId && venues[0]) setVenueId(venues[0].id); }, [venueId, venues]);
  const venue = venues.find(item => item.id === venueId); const courts = (venue?.grounds || []).filter(item => item.isActive !== false);
  useEffect(() => { if (!courts.some(item => item.id === courtId)) setCourtId(courts[0]?.id || ''); }, [venueId, venue?.grounds, courtId]);
  const refresh = useCallback(async () => {
    if (!courtId) return; setLoading(true); setError(''); setSlot('');
    try { setAvailability(await apiRequest(`/courts/${courtId}/availability?date=${encodeURIComponent(date)}`)); }
    catch (requestError) { setAvailability(null); setError(requestError.message); }
    finally { setLoading(false); }
  }, [courtId, date]);
  useEffect(() => {
    if (courtId) refresh();
    const onFocus = () => { if (courtId && document.visibilityState === 'visible') refresh(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh, courtId]);
  async function submit(event) {
    event.preventDefault(); if (!slot) return;
    setSaving(true); setError(''); const selected = availability?.slots?.find(item => item.startTime === slot);
    try {
      if (!idempotencyKey.current) idempotencyKey.current = globalThis.crypto?.randomUUID?.() || `web-walkin-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const result = await apiRequest('/vendors/me/bookings/walk-in', { method: 'POST', headers: { 'Idempotency-Key': idempotencyKey.current }, body: {
        courtId, date, startTime: selected.startTime, endTime: selected.endTime, addOns: [],
        customerName: customerName.trim(), ...(customerPhone.trim() ? { customerPhone: customerPhone.trim() } : {}),
      } });
      const booking = result.booking || result;
      if (!booking.id) throw new Error('The server did not return a walk-in booking record. Refresh bookings before retrying.');
      navigate(`/vendor/bookings/${booking.id}`, { replace: true, state: { notice: 'Walk-in booking recorded by PlaySpot.' } });
    } catch (requestError) { setError(formatError(requestError)); await refresh(); }
    finally { setSaving(false); }
  }
  return <VendorPage title="Record a walk-in" subtitle="The backend reserves the same court schedule used by player bookings." actions={<Button as={Link} to="/vendor/bookings" variant="secondary">Back to bookings</Button>}>
    <ErrorCard error={error || venuesResult.error} retry={refresh} />
    {!venues.length ? <EmptyCard title="No venue is available"><p>Create a venue and active court before recording a walk-in.</p></EmptyCard> : <Card className="vendor-panel"><form className="vendor-form" onSubmit={submit}>
      <label className="vendor-field" htmlFor="walkin-venue">Venue<select id="walkin-venue" value={venueId} onChange={event => { idempotencyKey.current = ''; setVenueId(event.target.value); }}><option value="">Select venue</option>{venues.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label className="vendor-field" htmlFor="walkin-court">Court<select id="walkin-court" value={courtId} onChange={event => { idempotencyKey.current = ''; setCourtId(event.target.value); }}><option value="">Select court</option>{courts.map(item => <option key={item.id} value={item.id}>{item.name} · {money(item.hourlyPricePKR)}/hour</option>)}</select></label>
      <Field id="walkin-customer" label="Customer name" value={customerName} onChange={event => { idempotencyKey.current = ''; setCustomerName(event.target.value); }} maxLength={120} required />
      <Field id="walkin-phone" label="Phone (optional)" type="tel" value={customerPhone} onChange={event => { idempotencyKey.current = ''; setCustomerPhone(event.target.value); }} maxLength={32} />
      <Field id="walkin-date" label="Date" type="date" min={todayKey()} value={date} onChange={event => { idempotencyKey.current = ''; setDate(event.target.value); }} required />
      <div className="vendor-span"><div className="vendor-panel-heading"><h3>Available time slots</h3><Button type="button" variant="secondary" onClick={refresh} disabled={loading}>{loading ? 'Checking…' : 'Refresh slots'}</Button></div>
        {loading ? <p>Checking the live schedule…</p> : (availability?.slots || []).filter(item => item.available).length ? <div className="slot-list">{availability.slots.filter(item => item.available).map(item => <button type="button" key={item.startTime} aria-pressed={slot === item.startTime} className={`slot-option${slot === item.startTime ? ' selected' : ''}`} onClick={() => { idempotencyKey.current = ''; setSlot(item.startTime); }}>{item.startTime}–{item.endTime}</button>)}</div> : <p className="empty-inline">No available time slots for this court and date.</p>}
      </div>
      {slot && <p className="vendor-note vendor-span">Selected time is revalidated by the backend when the walk-in is saved. Payment is not collected by this form.</p>}
      <div className="vendor-form-actions vendor-span"><Button disabled={saving || loading || !slot}>{saving ? 'Saving walk-in…' : 'Confirm walk-in booking'}</Button></div>
    </form></Card>}
  </VendorPage>;
}
