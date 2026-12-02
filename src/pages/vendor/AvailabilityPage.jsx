import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Card, Field } from '../../components/ui';
import { useDialog } from '../../components/Dialog';
import { apiRequest } from '../../services/apiClient';
import { EmptyCard, ErrorCard, VendorPage, formatError, rowsOf, statusLabel, todayKey } from './shared';

const REASON_LABEL = { BOOKED: 'Booked', HELD: 'Held for payment', BLOCKED: 'Blocked', PAST: 'Past' };

/** Consecutive slots become one block, so a 3-hour maintenance window is a single entry. */
export function toRanges(list) {
  const ranges = [];
  list.forEach(slot => {
    const last = ranges[ranges.length - 1];
    if (last && last.endTime === slot.startTime) last.endTime = slot.endTime;
    else ranges.push({ startTime: slot.startTime, endTime: slot.endTime });
  });
  return ranges;
}

function localTime(iso, timeZone) {
  return new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
}

export function VendorAvailabilityPage() {
  const dialog = useDialog();
  const [searchParams] = useSearchParams();
  const [venues, setVenues] = useState([]); const [venueId, setVenueId] = useState(searchParams.get('venueId') || ''); const [courtId, setCourtId] = useState('');
  const [date, setDate] = useState(todayKey()); const [availability, setAvailability] = useState(null);
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState([]); const [reason, setReason] = useState(''); const [busy, setBusy] = useState(false);
  const [upcomingBlocks, setUpcomingBlocks] = useState([]);

  const loadVenues = useCallback(async () => {
    setLoading(true); setError('');
    try { const list = rowsOf(await apiRequest('/vendors/me/venues'), 'venues'); setVenues(list); setVenueId(current => list.some(item => item.id === current) ? current : list[0]?.id || ''); }
    catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { loadVenues(); }, [loadVenues]);
  const venue = venues.find(item => item.id === venueId);
  const courts = useMemo(() => (venue?.grounds || []).filter(item => item.isActive !== false), [venue]);
  useEffect(() => { setCourtId(current => courts.some(item => item.id === current) ? current : courts[0]?.id || ''); }, [courts]);

  const refresh = useCallback(async () => {
    if (!courtId || !date) return;
    setLoading(true); setError(''); setSelected([]);
    try {
      const [day, blocks] = await Promise.all([
        apiRequest(`/courts/${courtId}/availability?date=${encodeURIComponent(date)}`),
        apiRequest(`/vendors/me/courts/${courtId}/blocks`),
      ]);
      setAvailability(day); setUpcomingBlocks(Array.isArray(blocks) ? blocks : []);
    } catch (requestError) { setAvailability(null); setError(requestError.message); }
    finally { setLoading(false); }
  }, [courtId, date]);
  useEffect(() => {
    if (courtId) refresh();
    const onFocus = () => { if (courtId && document.visibilityState === 'visible') refresh(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh, courtId]);

  const slots = availability?.slots || [];
  const freeSlots = slots.filter(slot => slot.available);
  function toggle(slot) {
    if (!slot.available) return;
    setNotice('');
    setSelected(current => current.includes(slot.startTime) ? current.filter(item => item !== slot.startTime) : [...current, slot.startTime]);
  }

  const selectedRanges = () => toRanges(slots.filter(slot => selected.includes(slot.startTime)));

  async function createBlocks(ranges, label) {
    setBusy(true); setError(''); setNotice('');
    let created = 0;
    try {
      for (const range of ranges) {
        await apiRequest(`/vendors/me/courts/${courtId}/blocks`, { method: 'POST', body: { date, ...range, ...(reason.trim() ? { reason: reason.trim() } : {}) } });
        created += 1;
      }
      setNotice(`${label} Players can no longer book ${created === 1 ? 'that time' : 'those times'}.`); setReason('');
    } catch (requestError) { setError(`${created ? `${created} block(s) saved, then: ` : ''}${formatError(requestError)}`); }
    finally { setBusy(false); await refresh(); }
  }

  async function blockSelected() {
    const ranges = selectedRanges();
    if (!ranges.length) return;
    await createBlocks(ranges, ranges.length === 1 ? `Blocked ${ranges[0].startTime}–${ranges[0].endTime}.` : `Blocked ${ranges.length} time ranges.`);
  }

  async function blockWholeDay() {
    const court = courts.find(item => item.id === courtId);
    if (!court) return;
    if (slots.some(slot => !slot.available && slot.reason !== 'PAST' && slot.reason !== 'BLOCKED')) {
      if (!await dialog.confirm({ title: 'Block the free times on this day?', message: 'Some times are already booked, so only the free times will be blocked. Cancel those bookings first to close the whole day.', confirmLabel: 'Block free times' })) return;
      await createBlocks(toRanges(freeSlots), 'Blocked the free times on this day.');
      return;
    }
    if (!await dialog.confirm({ title: `Close ${court.name} on ${date}?`, message: 'Every free time on this day will be blocked for players.', confirmLabel: 'Block whole day' })) return;
    await createBlocks(toRanges(freeSlots), 'Blocked the whole day.');
  }

  async function unblock(block) {
    const zone = availability?.timeZone || 'Asia/Karachi';
    if (!await dialog.confirm({ title: 'Unblock this time?', message: `${localTime(block.startsAt, zone)}–${localTime(block.endsAt, zone)}${block.reason ? ` (${block.reason})` : ''} will be open for bookings again.`, confirmLabel: 'Unblock' })) return;
    setBusy(true); setError(''); setNotice('');
    try { await apiRequest(`/vendors/me/courts/${courtId}/blocks/${block.id}`, { method: 'DELETE' }); setNotice('Time unblocked and open for bookings.'); }
    catch (requestError) { setError(formatError(requestError)); }
    finally { setBusy(false); await refresh(); }
  }

  const blockById = new Map([...(availability?.blocks || []), ...upcomingBlocks].map(block => [block.id, block]));
  const zone = availability?.timeZone || 'Asia/Karachi';
  return <VendorPage title="Court availability" subtitle="Tap free times to block them for maintenance or private use. Blocked times disappear from player booking, rooms and tournaments." actions={<Button as={Link} to="/vendor/bookings/new">Record a walk-in</Button>}>
    <ErrorCard error={error} retry={refresh} />
    {notice && <div className="form-message form-message-success" role="status">{notice}</div>}
    {loading && !venues.length ? <Card className="vendor-empty">Loading court schedules…</Card> : !venues.length ? <EmptyCard title="Create a venue first"><p>Availability appears when a venue has at least one active court.</p></EmptyCard> : <Card className="vendor-panel">
      <div className="vendor-form three-up"><label className="vendor-field" htmlFor="availability-venue">Venue<select id="availability-venue" value={venueId} onChange={event => setVenueId(event.target.value)}>{venues.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="vendor-field" htmlFor="availability-court">Court<select id="availability-court" value={courtId} onChange={event => setCourtId(event.target.value)}>{courts.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><Field id="availability-date" label="Date" type="date" min={todayKey()} value={date} onChange={event => setDate(event.target.value)} /></div>
      {!courts.length ? <p className="empty-inline">This venue has no active courts.</p> : loading && !availability ? <p>Checking the shared schedule…</p> : availability && <>
        <div className="vendor-availability-summary"><strong>{availability.isOpen ? 'Court is open' : 'Court is closed on this day'}</strong><span>{date} · venue time {availability.timeZone}</span><span className="availability-legend"><i className="is-open" /> Free <i className="is-selected" /> Selected <i className="is-blocked" /> Blocked <i className="is-taken" /> Booked</span></div>
        <div className="availability-grid" role="group" aria-label="Time slots">{slots.map(slot => {
          const isSelected = selected.includes(slot.startTime);
          const block = slot.blockId ? blockById.get(slot.blockId) : null;
          const className = slot.available ? (isSelected ? 'is-open is-selected' : 'is-open') : slot.reason === 'BLOCKED' ? 'is-blocked' : 'is-taken';
          return <div className={`availability-slot ${className}`} key={`${slot.startTime}-${slot.endTime}`}>
            {slot.available ? <button type="button" aria-pressed={isSelected} onClick={() => toggle(slot)}><strong>{slot.startTime}–{slot.endTime}</strong><span>{isSelected ? 'Selected' : 'Free'}</span></button>
              : <div><strong>{slot.startTime}–{slot.endTime}</strong><span>{REASON_LABEL[slot.reason] || statusLabel(slot.reason)}{block?.reason ? ` · ${block.reason}` : ''}</span>{slot.reason === 'BLOCKED' && block && <button type="button" className="text-button" disabled={busy} onClick={() => unblock(block)}>Unblock</button>}</div>}
          </div>;
        })}</div>
        {availability.isOpen && !slots.length && <p>No future times remain on this date.</p>}
        {availability.isOpen && slots.length > 0 && <div className="block-toolbar">
          <label className="vendor-field" htmlFor="block-reason">Reason (optional, only you see it)<input id="block-reason" value={reason} maxLength={255} onChange={event => setReason(event.target.value)} placeholder="Maintenance, private event…" /></label>
          <div className="button-row"><Button type="button" disabled={busy || !selected.length} onClick={blockSelected}>{busy ? 'Saving…' : selected.length ? `Block ${selected.length} selected` : 'Select free times to block'}</Button>{selected.length > 0 && <Button type="button" variant="quiet" onClick={() => setSelected([])}>Clear selection</Button>}<Button type="button" variant="secondary" disabled={busy || !freeSlots.length} onClick={blockWholeDay}>Block whole day</Button></div>
        </div>}
      </>}
    </Card>}
    {courtId && upcomingBlocks.length > 0 && <Card className="vendor-panel"><h2>Upcoming blocked times on this court</h2><div className="block-list">{upcomingBlocks.map(block => <article key={block.id}><div><strong>{new Date(block.startsAt).toLocaleDateString([], { timeZone: block.timeZone || zone, weekday: 'short', day: 'numeric', month: 'short' })} · {localTime(block.startsAt, block.timeZone || zone)}–{localTime(block.endsAt, block.timeZone || zone)}</strong><span>{block.reason || 'No reason given'}</span></div><Button type="button" variant="quiet" disabled={busy} onClick={() => unblock(block)}>Unblock</Button></article>)}</div></Card>}
  </VendorPage>;
}
