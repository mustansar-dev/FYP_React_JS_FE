import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, Field } from '../../components/ui';
import { apiRequest } from '../../services/apiClient';
import { EmptyCard, ErrorCard, VendorPage, money, rowsOf, statusLabel, todayKey } from './shared';

export function VendorAvailabilityPage() {
  const [venues, setVenues] = useState([]); const [venueId, setVenueId] = useState(''); const [courts, setCourts] = useState([]); const [courtId, setCourtId] = useState('');
  const [date, setDate] = useState(todayKey()); const [availability, setAvailability] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const loadVenues = useCallback(async () => {
    setLoading(true); setError('');
    try { const data = await apiRequest('/vendors/me/venues'); const list = rowsOf(data, 'venues'); setVenues(list); setVenueId(current => list.some(item => item.id === current) ? current : list[0]?.id || ''); }
    catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { loadVenues(); }, [loadVenues]);
  useEffect(() => {
    let active = true; const venue = venues.find(item => item.id === venueId);
    const list = (venue?.grounds || []).filter(item => item.isActive !== false);
    setCourts(list); setCourtId(current => list.some(item => item.id === current) ? current : list[0]?.id || '');
    if (active) setAvailability(null);
    return () => { active = false; };
  }, [venueId, venues]);
  const refresh = useCallback(async () => {
    if (!courtId || !date) return;
    setLoading(true); setError('');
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
  return <VendorPage title="Court availability" subtitle="Availability is calculated by the backend and shared with player bookings, tournaments and walk-ins." actions={<Button as={Link} to="/vendor/bookings/new">Record a walk-in</Button>}>
    <ErrorCard error={error} retry={refresh} />
    {loading && !venues.length ? <Card className="vendor-empty">Loading court schedules…</Card> : !venues.length ? <EmptyCard title="Create a venue first"><p>Availability appears when a venue has at least one active court.</p></EmptyCard> : <Card className="vendor-panel">
      <div className="vendor-form three-up"><label className="vendor-field" htmlFor="availability-venue">Venue<select id="availability-venue" value={venueId} onChange={event => setVenueId(event.target.value)}>{venues.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="vendor-field" htmlFor="availability-court">Court<select id="availability-court" value={courtId} onChange={event => setCourtId(event.target.value)}>{courts.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><Field id="availability-date" label="Date" type="date" min={todayKey()} value={date} onChange={event => setDate(event.target.value)} /></div>
      {!courts.length ? <p className="empty-inline">This venue has no active courts.</p> : loading ? <p>Checking the shared schedule…</p> : availability && <><div className="vendor-availability-summary"><strong>{availability.isOpen ? 'Court is open' : 'Court is closed'}</strong><span>{date} · venue time {availability.timeZone}</span></div><div className="availability-grid">{(availability.slots || []).map(slot => <div className={`availability-slot ${slot.available ? 'is-open' : 'is-taken'}`} key={`${slot.startTime}-${slot.endTime}`}><strong>{slot.startTime}–{slot.endTime}</strong><span>{slot.available ? 'Available' : statusLabel(slot.status || slot.reason || 'Unavailable')}</span></div>)}</div>{availability.isOpen && !(availability.slots || []).length && <p>No future slots are available for this date.</p>}</>}
    </Card>}
  </VendorPage>;
}
