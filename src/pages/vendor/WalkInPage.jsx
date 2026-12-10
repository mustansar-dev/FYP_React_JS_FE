import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, Field } from '../../components/ui';
import { apiRequest } from '../../services/apiClient';
import { EmptyCard, ErrorCard, VendorPage, formatError, money, rowsOf, todayKey, useLoad } from './shared';
import Icon, { addOnIcon } from '../../components/Icon';

export function VendorWalkInPage() {
  const navigate = useNavigate(); const venuesResult = useLoad('/vendors/me/venues', []); const venues = rowsOf(venuesResult.data, 'venues');
  const idempotencyKey = useRef('');
  const [venueId, setVenueId] = useState(''); const [courtId, setCourtId] = useState(''); const [date, setDate] = useState(todayKey()); const [availability, setAvailability] = useState(null);
  const [customerName, setCustomerName] = useState(''); const [customerPhone, setCustomerPhone] = useState(''); const [slot, setSlot] = useState(''); const [loading, setLoading] = useState(false); const [saving, setSaving] = useState(false); const [error, setError] = useState('');
  const [addOns, setAddOns] = useState({}); const [paymentCollected, setPaymentCollected] = useState(true);
  useEffect(() => { if (!venueId && venues[0]) setVenueId(venues[0].id); }, [venueId, venues]);
  const venue = venues.find(item => item.id === venueId); const courts = useMemo(() => (venue?.grounds || []).filter(item => item.isActive !== false), [venue]);
  const court = courts.find(item => item.id === courtId);
  const equipment = (venue?.equipment || []).filter(item => item.active && item.quantityAvailable > 0 && (!item.sport || !court || item.sport.toLowerCase() === String(court.sport).toLowerCase()));
  useEffect(() => { setAddOns({}); }, [venueId, courtId]);
  const selectedSlot = availability?.slots?.find(item => item.startTime === slot);
  const minutes = selectedSlot ? (new Date(selectedSlot.endsAt) - new Date(selectedSlot.startsAt)) / 60_000 : 0;
  const groundFee = court ? Number(court.hourlyPricePKR || 0) * minutes / 60 : 0;
  const addOnLines = equipment.filter(item => addOns[item.id] > 0).map(item => ({ item, quantity: addOns[item.id], total: Number(item.unitPricePKR) * addOns[item.id] }));
  const total = groundFee + addOnLines.reduce((sum, line) => sum + line.total, 0);
  function setQuantity(item, value) {
    idempotencyKey.current = '';
    const quantity = Math.max(0, Math.min(Number(item.quantityAvailable) || 0, Math.floor(Number(value) || 0)));
    setAddOns(current => ({ ...current, [item.id]: quantity }));
  }
  useEffect(() => { if (!courts.some(item => item.id === courtId)) setCourtId(courts[0]?.id || ''); }, [courts, courtId]);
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
        courtId, date, startTime: selected.startTime, endTime: selected.endTime,
        addOns: addOnLines.map(line => ({ equipmentId: line.item.id, quantity: line.quantity })),
        customerName: customerName.trim(), ...(customerPhone.trim() ? { customerPhone: customerPhone.trim() } : {}),
        paymentCollected: total > 0 && paymentCollected,
      } });
      const booking = result.booking || result;
      if (!booking.id) throw new Error('The server did not return a walk-in booking record. Refresh bookings before retrying.');
      navigate(`/vendor/bookings/${booking.id}`, { replace: true, state: { notice: total > 0 && paymentCollected ? 'Walk-in booked and the payment recorded as received.' : 'Walk-in booked. The payment is due at the venue.' } });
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
      <div className="vendor-span"><div className="vendor-panel-heading"><h3>Available time slots</h3><Button type="button" variant="secondary" onClick={refresh} disabled={loading}><Icon name="clock" size={17} />{loading ? 'Checking…' : 'Refresh slots'}</Button></div>
        {loading ? <p>Checking the live schedule…</p> : (availability?.slots || []).filter(item => item.available).length ? <div className="slot-list">{availability.slots.filter(item => item.available).map(item => <button type="button" key={item.startTime} aria-pressed={slot === item.startTime} className={`slot-option${slot === item.startTime ? ' selected' : ''}`} onClick={() => { idempotencyKey.current = ''; setSlot(item.startTime); }}>{item.startTime}–{item.endTime}</button>)}</div> : <p className="empty-inline">No available time slots for this court and date.</p>}
      </div>
      <fieldset className="vendor-check-group vendor-span walkin-addons"><legend>Add-ons</legend>{equipment.length ? <div className="walkin-addon-list">{equipment.map(item => <label key={item.id} className="walkin-addon"><span className="addon-icon" aria-hidden="true"><Icon name={addOnIcon(item.name, item.sport || court?.sport)} size={20} /></span><span className="walkin-addon-copy"><strong>{item.name}</strong><small>{item.priceMode === 'sale' ? 'For sale' : 'Rental'} · {money(item.unitPricePKR)} each · {item.quantityAvailable} in stock</small></span><span className="quantity-stepper"><button type="button" aria-label={`Fewer ${item.name}`} onClick={() => setQuantity(item, (addOns[item.id] || 0) - 1)} disabled={!addOns[item.id]}>−</button><input type="number" min="0" max={item.quantityAvailable} value={addOns[item.id] || 0} onChange={event => setQuantity(item, event.target.value)} aria-label={`${item.name} quantity`} /><button type="button" aria-label={`More ${item.name}`} onClick={() => setQuantity(item, (addOns[item.id] || 0) + 1)} disabled={(addOns[item.id] || 0) >= item.quantityAvailable}>+</button></span></label>)}</div> : <p className="empty-inline">No active add-ons for this court’s sport. <Link to={`/vendor/add-ons?venueId=${venueId}`}>Manage add-ons</Link></p>}</fieldset>
      {slot && <div className="walkin-summary vendor-span"><dl className="vendor-dl"><dt>Court time</dt><dd>{selectedSlot?.startTime}–{selectedSlot?.endTime} · {money(groundFee)}</dd>{addOnLines.map(line => <Fragment key={line.item.id}><dt>{line.item.name} × {line.quantity}</dt><dd>{money(line.total)}</dd></Fragment>)}<dt><strong>Total</strong></dt><dd><strong>{money(total)}</strong></dd></dl>
        {total > 0 && <div className="walkin-payment" role="radiogroup" aria-label="Payment"><label><input type="radio" name="walkin-payment" checked={paymentCollected} onChange={() => setPaymentCollected(true)} /><Icon name="cash" size={18} /> Paid now at the counter</label><label><input type="radio" name="walkin-payment" checked={!paymentCollected} onChange={() => setPaymentCollected(false)} /><Icon name="clock" size={18} /> Will pay later at the venue</label></div>}
        <p className="vendor-note">The time is checked again when you save, so it cannot be double-booked.</p></div>}
      <div className="vendor-form-actions vendor-span"><Button type="submit" disabled={saving || loading || !slot}><Icon name="calendarCheck" size={18} />{saving ? 'Saving walk-in…' : total > 0 && paymentCollected ? `Book and record ${money(total)} paid` : 'Confirm walk-in booking'}</Button></div>
    </form></Card>}
  </VendorPage>;
}
