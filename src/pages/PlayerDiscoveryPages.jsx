import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import WorkspaceFrame from '../components/WorkspaceFrame';
import { Button, Card, Field } from '../components/ui';
import { useAuth } from '../auth/AuthContext';
import { apiRequest } from '../services/apiClient';
import '../discovery.css';

const blankFilters = { q: '', city: '', sport: '', indoorOutdoor: '', amenities: [], minPricePKR: '', maxPricePKR: '', minRating: '', sort: 'rating' };
const money = value => `PKR ${Number(value || 0).toLocaleString()}`;
const dateToday = () => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; };
function queryString(filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (Array.isArray(value) ? value.length : value !== '' && value != null) params.set(key, Array.isArray(value) ? value.join(',') : value);
  }
  return params.toString();
}
function ErrorNotice({ message, retry }) { return <div className="form-message form-message-error" role="alert">{message} {retry && <button className="text-button" type="button" onClick={retry}>Try again</button>}</div>; }
function Rating({ average, count }) { return <span className="venue-rating" aria-label={`${Number(average || 0).toFixed(1)} out of 5 from ${count || 0} reviews`}>★ {Number(average || 0).toFixed(1)} <span>({count || 0})</span></span>; }

export function PlayerDiscoveryPage() {
  const [filters, setFilters] = useState(blankFilters);
  const [draft, setDraft] = useState(blankFilters);
  const [venues, setVenues] = useState([]);
  const [amenities, setAmenities] = useState([]);
  const [sports, setSports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const search = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [items] = await Promise.all([apiRequest(`/venues?${queryString({ ...filters, limit: 50 })}`, { auth: false })]);
      setVenues(Array.isArray(items) ? items : []);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [filters]);
  useEffect(() => { search(); }, [search]);
  useEffect(() => {
    let alive = true;
    Promise.all([apiRequest('/amenities', { auth: false }), apiRequest('/sports', { auth: false })])
      .then(([a, s]) => { if (alive) { setAmenities(Array.isArray(a) ? a : []); setSports(Array.isArray(s) ? s : []); } })
      .catch(() => { /* Catalogs are optional for reading results; filters remain usable. */ });
    return () => { alive = false; };
  }, []);
  function change(key, value) { setDraft(current => ({ ...current, [key]: value })); }
  function submit(event) { event.preventDefault(); setFilters({ ...draft }); }
  function reset() { setDraft(blankFilters); setFilters(blankFilters); }

  return <WorkspaceFrame role="player"><section className="discovery-page">
    <header className="discovery-heading"><div><p className="account-kicker">Player discovery</p><h1>Find a place to play</h1><p className="account-subtitle">Search published venues and compare their facilities, courts and prices.</p></div></header>
    <div className="discovery-layout">
      <Card as="form" className="filter-panel" onSubmit={submit}>
        <div className="filter-title"><h2>Search &amp; filters</h2><button type="button" className="text-button" onClick={reset}>Reset</button></div>
        <Field id="venue-search" label="Venue or area" placeholder="Name, address or location note" value={draft.q} onChange={e => change('q', e.target.value)} />
        <Field id="venue-city" label="City" placeholder="e.g. Lahore" value={draft.city} onChange={e => change('city', e.target.value)} />
        <label className="discovery-field" htmlFor="venue-sport">Sport<select id="venue-sport" value={draft.sport} onChange={e => change('sport', e.target.value)}><option value="">All sports</option>{sports.map(item => <option key={item.id} value={item.code}>{item.name}</option>)}</select></label>
        <label className="discovery-field" htmlFor="venue-type">Court setting<select id="venue-type" value={draft.indoorOutdoor} onChange={e => change('indoorOutdoor', e.target.value)}><option value="">Any</option><option value="INDOOR">Indoor</option><option value="OUTDOOR">Outdoor</option></select></label>
        <fieldset className="amenity-filters"><legend>Facilities <small>(all selected)</small></legend>{amenities.length ? amenities.map(item => <label key={item.id}><input type="checkbox" checked={draft.amenities.includes(item.name)} onChange={e => change('amenities', e.target.checked ? [...draft.amenities, item.name] : draft.amenities.filter(name => name !== item.name))} />{item.name}</label>) : <span className="field-hint">Facility filters are unavailable until the catalog loads.</span>}</fieldset>
        <div className="filter-two"><Field id="min-price" label="Min price / hour" type="number" min="0" value={draft.minPricePKR} onChange={e => change('minPricePKR', e.target.value)} /><Field id="max-price" label="Max price / hour" type="number" min="0" value={draft.maxPricePKR} onChange={e => change('maxPricePKR', e.target.value)} /></div>
        <div className="filter-two"><Field id="min-rating" label="Min rating" type="number" min="0" max="5" step="0.1" value={draft.minRating} onChange={e => change('minRating', e.target.value)} /><label className="discovery-field" htmlFor="venue-sort">Sort by<select id="venue-sort" value={draft.sort} onChange={e => change('sort', e.target.value)}><option value="rating">Rating</option><option value="price">Lowest price</option><option value="name">Name</option><option value="newest">Newest</option></select></label></div>
        <Button type="submit" disabled={loading}>{loading ? 'Searching…' : 'Apply filters'}</Button>
      </Card>
      <section className="venue-results" aria-labelledby="results-heading"><div className="results-heading"><h2 id="results-heading">Venues</h2><span>{loading ? 'Loading…' : `${venues.length} found`}</span></div>
        {error && <ErrorNotice message={error} retry={search} />}
        {loading && <p className="loading-inline" aria-live="polite">Loading venues…</p>}
        {!loading && !error && venues.length === 0 && <Card className="empty-card"><h3>No venues match those filters</h3><p>Try a different search or clear some filters.</p><Button variant="secondary" onClick={reset}>Clear filters</Button></Card>}
        <div className="venue-grid">{venues.map(venue => <VenueCard key={venue.id} venue={venue} />)}</div>
      </section>
    </div>
  </section></WorkspaceFrame>;
}

function VenueCard({ venue }) {
  const photo = venue.media?.find(item => item.kind === 'PHOTO' && item.url)?.url;
  const prices = (venue.grounds || []).filter(item => item.isActive).map(item => Number(item.hourlyPricePKR));
  return <Card className="venue-card"><Link to={`/player/venues/${venue.id}`} className="venue-card-link">
    {photo ? <img className="venue-card-image" src={photo} alt={`${venue.name} venue`} /> : <div className="venue-card-image venue-card-placeholder" aria-label="No venue photo">PLAYSPOT</div>}
    <div className="venue-card-copy"><div className="venue-card-title"><h3>{venue.name}</h3><Rating average={venue.ratingAverage} count={venue.ratingCount} /></div>
      <p className="venue-place">{venue.city} · {venue.address}</p><p className="venue-sports">{venue.sports?.join(' · ') || 'Sports venue'}</p>
      <div className="venue-card-bottom"><span>{prices.length ? `From ${money(Math.min(...prices))} / hr` : 'Ask venue for pricing'}</span><span>{venue.grounds?.filter(ground => ground.isActive).length || 0} courts</span></div>
    </div></Link></Card>;
}

export function VenueDetailPage() {
  const { venueId } = useParams();
  const [venue, setVenue] = useState(null);
  const [reviews, setReviews] = useState(null);
  const [completedBookings, setCompletedBookings] = useState([]);
  const [bookingLoadError, setBookingLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [detail, reviewData] = await Promise.all([
        apiRequest(`/venues/${venueId}`, { auth: false }),
        apiRequest(`/venues/${venueId}/reviews`, { auth: false }),
      ]);
      setVenue(detail); setReviews(reviewData);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [venueId]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    let alive = true;
    apiRequest('/bookings/me?limit=50').then(data => {
      const items = Array.isArray(data) ? data : data?.items || [];
      if (alive) { setCompletedBookings(items.filter(item => item.venueId === venueId && item.status === 'COMPLETED')); setBookingLoadError(''); }
    }).catch(e => { if (alive) { setCompletedBookings([]); setBookingLoadError(e.message); } });
    return () => { alive = false; };
  }, [venueId]);
  if (loading) return <WorkspaceFrame role="player"><p className="loading-inline">Loading venue…</p></WorkspaceFrame>;
  if (error || !venue) return <WorkspaceFrame role="player"><section className="discovery-page"><ErrorNotice message={error || 'Venue not found.'} retry={load} /><Button as={Link} to="/player/venues" variant="secondary">Back to venues</Button></section></WorkspaceFrame>;
  const photos = (venue.media || []).filter(item => item.kind === 'PHOTO' && item.url);
  const activeCourts = (venue.grounds || []).filter(court => court.isActive);
  return <WorkspaceFrame role="player"><section className="discovery-page venue-detail">
    <Link className="back-link" to="/player/venues">← All venues</Link>
    <header className="detail-heading"><div><p className="account-kicker">{venue.city} · {venue.sports?.join(' / ')}</p><h1>{venue.name}</h1><p className="account-subtitle">{venue.address}{venue.locationNote ? ` · ${venue.locationNote}` : ''}</p><Rating average={venue.ratingAverage} count={venue.ratingCount} /></div><Button as="a" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venue.name} ${venue.address} ${venue.city}`)}`} target="_blank" rel="noreferrer" variant="secondary">Open location</Button></header>
    <div className="detail-photo-grid">{photos.length ? photos.slice(0, 4).map(photo => <img key={photo.id} src={photo.url} alt={`${venue.name} photo`} />) : <div className="detail-no-photo">Venue photos have not been added.</div>}</div>
    <div className="detail-columns"><div className="detail-main">
      <Card className="detail-section"><h2>About this venue</h2><p>{venue.description || 'No venue description has been provided.'}</p><div className="detail-tags">{venue.facilities?.map(facility => <span key={facility}>{facility}</span>)}{venue.parkingAvailable && <span>Parking available{venue.parkingSpaces ? ` · ${venue.parkingSpaces} spaces` : ''}</span>}</div></Card>
      <section className="detail-section courts-section"><div className="section-heading"><div><p className="account-kicker">Choose a court to book</p><h2>Courts &amp; availability</h2></div></div>{activeCourts.length ? activeCourts.map(court => <CourtBooking key={court.id} court={court} equipment={venue.equipment || []} />) : <Card className="empty-card"><p>No active courts are listed at this venue.</p></Card>}</section>
      <ReviewsSection venueId={venue.id} reviews={reviews} completedBookings={completedBookings} bookingLoadError={bookingLoadError} onReviewAdded={load} />
    </div><aside className="detail-aside"><Card className="detail-section"><h2>Venue details</h2><p><strong>Location</strong><br />{venue.address}, {venue.city}</p><p><strong>Typical court hours</strong><br />See each court for its schedule</p><p className="map-note">Location preview uses the venue’s saved address. This web view does not show a live map or GPS position.</p></Card><Card className="detail-section"><h2>Equipment</h2>{venue.equipment?.length ? <ul className="equipment-list">{venue.equipment.map(item => <li key={item.id}><span>{item.name}{item.sport ? ` · ${item.sport}` : ''}</span><span>{item.priceMode === 'rental' ? `${money(item.unitPricePKR)} / item` : `${money(item.unitPricePKR)} · sale`}</span></li>)}</ul> : <p>No equipment is currently listed.</p>}</Card></aside></div>
  </section></WorkspaceFrame>;
}

function CourtBooking({ court, equipment }) {
  const [date, setDate] = useState(dateToday);
  const [availability, setAvailability] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [slot, setSlot] = useState(null);
  const [addOns, setAddOns] = useState({});
  const [paymentMode, setPaymentMode] = useState('ONLINE');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const rentable = useMemo(() => equipment.filter(item => item.active && item.priceMode === 'rental' && item.quantityAvailable > 0 && (!item.sport || item.sport.toLowerCase() === court.sport.toLowerCase())), [equipment, court.sport]);
  const loadAvailability = useCallback(async (preserveError = false) => {
    setLoading(true); if (!preserveError) setError(''); setSlot(null); setAvailability(null);
    try { setAvailability(await apiRequest(`/courts/${court.id}/availability?date=${encodeURIComponent(date)}`)); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [court.id, date]);
  useEffect(() => { loadAvailability(); }, [loadAvailability]);
  const selected = availability?.slots?.find(item => item.startTime === slot);
  const duration = selected ? (Number(selected.endTime.slice(0, 2)) * 60 + Number(selected.endTime.slice(3))) - (Number(selected.startTime.slice(0, 2)) * 60 + Number(selected.startTime.slice(3))) : court.slotDurationMinutes;
  const estimate = Math.round(Number(court.hourlyPricePKR) * duration / 60) + rentable.reduce((sum, item) => sum + Number(item.unitPricePKR) * Number(addOns[item.id] || 0), 0);
  async function book(event) {
    event.preventDefault(); if (!selected?.available) return;
    setSubmitting(true); setError(''); setNotice('');
    const body = { courtId: court.id, date, startTime: selected.startTime, endTime: selected.endTime, addOns: Object.entries(addOns).filter(([, quantity]) => Number(quantity) > 0).map(([equipmentId, quantity]) => ({ equipmentId, quantity: Number(quantity) })), paymentMode };
    try {
      const result = await apiRequest('/bookings', { method: 'POST', body });
      const booking = result?.booking;
      if (!booking?.id) throw new Error('The server response did not include a booking confirmation. Refresh your bookings before retrying.');
      setNotice(`Booking ${booking.id} created · ${booking.status.replaceAll('_', ' ')} · ${money(booking.totalPKR)} total. Payment: ${booking.paymentStatus.replaceAll('_', ' ').toLowerCase()}.`);
      setSlot(null); await loadAvailability();
    } catch (e) { setError(e.message); await loadAvailability(true); }
    finally { setSubmitting(false); }
  }
  return <Card className="court-booking"><div className="court-title"><div><h3>{court.name}</h3><p>{court.sport} · {court.indoorOutdoor} · {court.surface} · {court.conditionRating}/5 condition</p></div><strong>{money(court.hourlyPricePKR)}<small> / hour</small></strong></div>
    <div className="court-meta"><span>{court.openingTime}–{court.closingTime}</span><span>{court.slotDurationMinutes} min slots</span><span>{court.availableDays?.join(', ')}</span></div>
    <div className="booking-controls"><Field id={`date-${court.id}`} label="Date" type="date" min={dateToday()} value={date} onChange={e => setDate(e.target.value)} /><Button variant="secondary" type="button" disabled={loading} onClick={loadAvailability}>{loading ? 'Checking…' : 'Check availability'}</Button></div>
    {error && <ErrorNotice message={error} retry={loadAvailability} />}{availability && <><p className="slot-caption">{availability.isOpen ? `Available times for ${date} · venue time ${availability.timeZone}` : 'This court is closed on the selected day.'}</p>{availability.isOpen && <div className="slot-list">{availability.slots?.map(item => <button type="button" key={item.startTime} disabled={!item.available} aria-pressed={slot === item.startTime} className={`slot-option${slot === item.startTime ? ' selected' : ''}${!item.available ? ' unavailable' : ''}`} title={item.reason || item.status} onClick={() => setSlot(item.startTime)}>{item.startTime}–{item.endTime}{!item.available && <small> · Unavailable</small>}</button>)}</div>}{availability.isOpen && availability.slots?.length === 0 && <p>No future slots for this date.</p>}</>}
    {slot && <form className="booking-form" onSubmit={book}><h4>Booking options</h4>{rentable.length > 0 && <div className="addon-list"><strong>Equipment rental</strong>{rentable.map(item => <label key={item.id}><span>{item.name} · {money(item.unitPricePKR)} each <small>({item.quantityAvailable} listed)</small></span><input type="number" min="0" max={Math.min(100, item.quantityAvailable)} value={addOns[item.id] || 0} onChange={e => setAddOns(current => ({ ...current, [item.id]: e.target.value }))} aria-label={`${item.name} quantity`} /></label>)}</div>}<label className="discovery-field" htmlFor={`payment-${court.id}`}>Payment option<select id={`payment-${court.id}`} value={paymentMode} onChange={e => setPaymentMode(e.target.value)}><option value="ONLINE">Online payment (pending until paid)</option><option value="PAY_AT_VENUE">Pay at venue (amount due there)</option><option value="BANK_TRANSFER">Bank transfer (proof and vendor review required)</option></select></label><p className="estimate-note">Estimate {money(estimate)} · final price is calculated by PlaySpot when you book.</p><Button type="submit" disabled={submitting}>{submitting ? 'Sending booking…' : 'Confirm booking request'}</Button></form>}
    {notice && <div className="form-message form-message-success" role="status">{notice} <Link to="/player/bookings">View bookings</Link></div>}
  </Card>;
}

function ReviewsSection({ venueId, reviews, completedBookings, bookingLoadError, onReviewAdded }) {
  const [bookingId, setBookingId] = useState('');
  const [stars, setStars] = useState('5');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  async function submit(event) {
    event.preventDefault(); setError(''); setSuccess(''); setBusy(true);
    try {
      await apiRequest(`/venues/${venueId}/reviews`, { method: 'POST', body: { bookingId, stars: Number(stars), comment: comment.trim() } });
      setSuccess('Your review was submitted.'); setBookingId(''); setComment(''); await onReviewAdded();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return <section className="detail-section reviews-section"><div className="section-heading"><div><p className="account-kicker">Player feedback</p><h2>Reviews <Rating average={reviews?.ratingAverage} count={reviews?.ratingCount} /></h2></div></div>
    {reviews?.items?.length ? <div className="review-list">{reviews.items.map(review => <Card className="review-card" key={review.id}><div className="review-heading"><strong>{review.playerName}</strong><span>{'★'.repeat(review.stars)}{'☆'.repeat(5 - review.stars)}</span><time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString()}</time></div><p>{review.comment}</p></Card>)}</div> : <p>{reviews ? 'No reviews yet. Completed PlaySpot bookings can leave the first one.' : 'Reviews could not be loaded.'}</p>}
    <Card className="review-form-card"><h3>Write a review</h3><p>Only a completed booking made by your account is eligible. Reviews must be at least 8 characters.</p>{bookingLoadError ? <ErrorNotice message={`Could not check your completed bookings: ${bookingLoadError}`} /> : completedBookings.length ? <form className="review-form" onSubmit={submit}><label className="discovery-field" htmlFor={`review-booking-${venueId}`}>Completed booking<select id={`review-booking-${venueId}`} required value={bookingId} onChange={e => setBookingId(e.target.value)}><option value="">Select a booking</option>{completedBookings.map(item => <option key={item.id} value={item.id}>{item.date} · {item.groundName || item.courtName || 'Court'} · {item.id.slice(0, 8)}</option>)}</select></label><label className="discovery-field" htmlFor={`review-stars-${venueId}`}>Rating<select id={`review-stars-${venueId}`} value={stars} onChange={e => setStars(e.target.value)}>{[5, 4, 3, 2, 1].map(value => <option key={value} value={value}>{value} stars</option>)}</select></label><label className="discovery-field" htmlFor={`review-comment-${venueId}`}>Your review<textarea id={`review-comment-${venueId}`} minLength={8} maxLength={2000} rows={4} value={comment} onChange={e => setComment(e.target.value)} required /></label><Button type="submit" disabled={busy || comment.trim().length < 8 || !bookingId}>{busy ? 'Submitting…' : 'Submit review'}</Button></form> : <p className="field-hint">No completed booking for this venue is available on your account. The API requires one to submit a review.</p>}{error && <ErrorNotice message={error} />}{success && <div role="status" className="form-message form-message-success">{success}</div>}</Card>
  </section>;
}
