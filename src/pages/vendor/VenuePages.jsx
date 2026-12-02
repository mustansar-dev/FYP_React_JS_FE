import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Button, Card, Field } from '../../components/ui';
import { apiRequest } from '../../services/apiClient';
import { useDialog } from '../../components/Dialog';
import Icon, { FacilityLabel, SportLabel } from '../../components/Icon';
import { DAYS, EmptyCard, ErrorCard, VendorPage, formatError, money, rowsOf, useLoad } from './shared';

export function VendorVenuesPage() {
  const { state } = useLocation();
  const result = useLoad('/vendors/me/venues', []);
  const bank = useLoad('/vendors/me/payment-instructions');
  const reviews = useLoad('/vendors/me/reviews?limit=1');
  const refunds = useLoad('/vendors/me/payments/refunds?limit=1');
  const venues = rowsOf(result.data, 'venues');
  const addOnCount = venues.reduce((sum, venue) => sum + (venue.equipment || []).filter(item => item.active).length, 0);
  const pendingRefunds = Array.isArray(refunds.data) ? refunds.data.length : 0;
  const cards = [
    { to: '/vendor/add-ons', icon: 'addons', glyph: 'package', title: 'Add-ons', body: result.loading ? 'Loading…' : `${addOnCount} active ${addOnCount === 1 ? 'item' : 'items'} for rent or sale` },
    { to: '/vendor/payment-instructions', icon: 'bank', glyph: 'bank', title: 'Bank transfer details', body: bank.loading ? 'Checking…' : bank.data?.configured && bank.data?.active ? `${bank.data.bankName} · active at checkout` : 'Add the account players pay into' },
    { to: '/vendor/reviews', icon: 'reviews', glyph: 'star', title: 'Reviews', body: reviews.loading ? 'Loading…' : reviews.data ? `★ ${Number(reviews.data.ratingAverage || 0).toFixed(1)} from ${reviews.data.ratingCount || 0} · ${reviews.data.unansweredCount || 0} awaiting reply` : 'Read and reply to player reviews', badge: reviews.data?.unansweredCount },
    { to: '/vendor/refunds', icon: 'refunds', glyph: 'refund', title: 'Refunds', body: refunds.loading ? 'Checking…' : pendingRefunds ? 'Players are waiting for money back' : 'No refunds waiting', badge: pendingRefunds ? Number(refunds.meta?.total ?? pendingRefunds) : 0 },
  ];
  return <VendorPage title="Venue" subtitle="Your venues, courts and photos, plus add-ons, bank details, reviews and refunds." actions={<Button as={Link} to="/vendor/venues/new"><Icon name="plus" size={18} />Add venue</Button>}>
    {state?.notice && <div className="form-message form-message-success" role="status">{state.notice}</div>}
    <ErrorCard error={result.error} retry={result.load} />
    <div className="venue-hub-grid">{cards.map(card => <Link key={card.to} to={card.to} className="venue-hub-card"><span className={`venue-hub-icon is-${card.icon}`}><Icon name={card.glyph} size={24} /></span><span className="venue-hub-copy"><strong>{card.title}</strong><small>{card.body}</small></span>{card.badge ? <b className="nav-badge" aria-label={`${card.badge} waiting`}>{card.badge}</b> : <Icon name="chevronRight" size={20} className="venue-hub-arrow" />}</Link>)}</div>
    <div className="vendor-section-heading"><h2>Your venues</h2></div>
    {result.loading ? <Card className="vendor-empty">Loading venues…</Card> : venues.length ? <div className="vendor-card-grid">{venues.map(venue => <Card key={venue.id} className="vendor-venue-card">
      <span className={`status-pill ${venue.published ? 'status-live' : ''}`}>{venue.published ? 'Published' : 'Draft'}</span><h2>{venue.name}</h2><p className="icon-line"><Icon name="mapPin" size={16} />{venue.address} · {venue.city}</p>{(venue.sports || []).length > 0 && <p className="venue-sports">{venue.sports.map(sport => <SportLabel key={sport} sport={sport} />)}</p>}<p className="vendor-venue-stats"><span><Icon name="court" size={16} />{(venue.grounds || []).filter(court => court.isActive !== false).length} active courts</span><span><Icon name="package" size={16} />{(venue.equipment || []).filter(item => item.active).length} add-ons</span></p>
      <div className="button-row"><Button as={Link} to={`/vendor/venues/${venue.id}`}><Icon name="edit" size={17} />Edit venue</Button><Button as={Link} to={`/vendor/add-ons?venueId=${venue.id}`} variant="secondary"><Icon name="package" size={17} />Add-ons</Button><Button as={Link} to={`/vendor/availability?venueId=${venue.id}`} variant="quiet"><Icon name="clock" size={17} />Availability</Button></div>
    </Card>)}</div> : <EmptyCard title="No venues yet"><p>Your venue records will appear here after you create one.</p><Button as={Link} to="/vendor/venues/new">Create venue</Button></EmptyCard>}
  </VendorPage>;
}

const emptyVenue = {
  name: '', description: '', address: '', city: '', locationNote: '', latitude: '', longitude: '',
  timeZone: 'Asia/Karachi', sports: [], facilities: [], parkingAvailable: false, parkingSpaces: '0', published: false,
};
const emptyCourt = {
  name: '', sport: '', widthMeters: '20', lengthMeters: '40', indoorOutdoor: 'INDOOR', surface: '',
  conditionRating: '4', hourlyPricePKR: '', slotDurationMinutes: '60', openingTime: '09:00', closingTime: '22:00', availableDays: [...DAYS],
};
const toVenueForm = venue => ({
  name: venue.name || '', description: venue.description || '', address: venue.address || '', city: venue.city || '',
  locationNote: venue.locationNote || '', latitude: venue.latitude ?? '', longitude: venue.longitude ?? '',
  timeZone: venue.timeZone || 'Asia/Karachi', sports: venue.sports || [], facilities: venue.facilities || [],
  parkingAvailable: Boolean(venue.parkingAvailable), parkingSpaces: String(venue.parkingSpaces || 0), published: Boolean(venue.published),
});

export function VendorVenueEditorPage() {
  const { venueId } = useParams();
  const creating = venueId === 'new';
  const navigate = useNavigate();
  const dialog = useDialog();
  const { user } = useAuth();
  const [venue, setVenue] = useState(null);
  const [, setVenues] = useState([]);
  const [sports, setSports] = useState([]);
  const [amenities, setAmenities] = useState([]);
  const [form, setForm] = useState(emptyVenue);
  const [court, setCourt] = useState(emptyCourt);
  const [editingCourt, setEditingCourt] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [locationBusy, setLocationBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [rows, sportRows, amenityRows] = await Promise.all([
        apiRequest('/vendors/me/venues'), apiRequest('/sports', { auth: false }), apiRequest('/amenities', { auth: false }),
      ]);
      const venueRows = rowsOf(rows, 'venues');
      setVenues(venueRows); setSports(Array.isArray(sportRows) ? sportRows : []); setAmenities(Array.isArray(amenityRows) ? amenityRows : []);
      if (!creating) {
        const found = venueRows.find(item => item.id === venueId);
        if (!found) throw new Error('The venue was not found in your vendor account.');
        setVenue(found); setForm(toVenueForm(found));
      } else { setVenue(null); setForm(emptyVenue); }
    } catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }, [creating, venueId]);
  useEffect(() => { load(); }, [load]);

  function setVenueField(key, value) { setForm(current => ({ ...current, [key]: value })); setNotice(''); }
  function toggleList(field, value) { setForm(current => ({ ...current, [field]: current[field].includes(value) ? current[field].filter(item => item !== value) : [...current[field], value] })); }
  async function saveVenue(event) {
    event.preventDefault(); setError(''); setNotice('');
    const hasLatitude = form.latitude !== '' && form.latitude !== null && form.latitude !== undefined;
    const hasLongitude = form.longitude !== '' && form.longitude !== null && form.longitude !== undefined;
    if (hasLatitude !== hasLongitude) { setError('Enter both latitude and longitude, or clear both fields.'); return; }
    if (hasLatitude && (!Number.isFinite(Number(form.latitude)) || Number(form.latitude) < -90 || Number(form.latitude) > 90)) { setError('Latitude must be between -90 and 90.'); return; }
    if (hasLongitude && (!Number.isFinite(Number(form.longitude)) || Number(form.longitude) < -180 || Number(form.longitude) > 180)) { setError('Longitude must be between -180 and 180.'); return; }
    if (venue && (venue.grounds || []).some(item => item.isActive !== false && !form.sports.includes(item.sport))) { setError('Keep each active court’s sport selected on the venue, or update that court before removing the sport.'); return; }
    const body = {
      name: form.name.trim(), description: form.description.trim() || null, address: form.address.trim(), city: form.city.trim(),
      locationNote: form.locationNote.trim() || null, latitude: hasLatitude ? Number(form.latitude) : null,
      longitude: hasLongitude ? Number(form.longitude) : null, timeZone: form.timeZone,
      sports: form.sports, facilities: form.facilities, parkingAvailable: form.parkingAvailable,
      parkingSpaces: form.parkingAvailable ? Number(form.parkingSpaces || 0) : 0,
      ...(creating || form.published !== venue?.published ? { published: form.published } : {}),
    };
    setSaving(true);
    try {
      const result = creating
        ? await apiRequest('/venues', { method: 'POST', body })
        : await apiRequest(`/venues/${venueId}`, { method: 'PATCH', body });
      if (creating) navigate(`/vendor/venues/${result.id}`, { replace: true, state: { notice: 'Venue created. Add a court and review the draft before publishing.' } });
      else { setVenue(result); setForm(toVenueForm(result)); setNotice('Venue details saved.'); await load(); }
    } catch (requestError) { setError(formatError(requestError)); }
    finally { setSaving(false); }
  }

  function useDeviceLocation() {
    if (!navigator.geolocation) { setError('This browser does not provide device location. Enter coordinates manually.'); return; }
    setLocationBusy(true); setError(''); setNotice('');
    navigator.geolocation.getCurrentPosition(position => {
      setForm(current => ({ ...current, latitude: position.coords.latitude.toFixed(6), longitude: position.coords.longitude.toFixed(6) }));
      setLocationBusy(false); setNotice('Device coordinates filled. Save the venue to update nearby player searches.');
    }, locationError => {
      const message = locationError.code === 1 ? 'Location permission was denied. Allow location in browser settings or enter coordinates manually.' : 'The device location could not be read. Check browser permission and try again.';
      setError(message); setLocationBusy(false);
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  }

  function resetCourt() { setCourt({ ...emptyCourt, sport: form.sports[0] || venue?.sports?.[0] || '' }); setEditingCourt(''); }
  function editCourt(item) {
    setEditingCourt(item.id);
    setCourt({ ...emptyCourt, ...item, widthMeters: String(item.widthMeters), lengthMeters: String(item.lengthMeters), conditionRating: String(item.conditionRating), hourlyPricePKR: String(item.hourlyPricePKR), slotDurationMinutes: String(item.slotDurationMinutes), availableDays: item.availableDays || [...DAYS] });
  }
  function setCourtField(key, value) { setCourt(current => ({ ...current, [key]: value })); }
  function toggleDay(day) { setCourt(current => ({ ...current, availableDays: current.availableDays.includes(day) ? current.availableDays.filter(item => item !== day) : [...current.availableDays, day] })); }
  async function saveCourt(event) {
    event.preventDefault(); if (!venue?.id) { setError('Save the venue details before adding a court.'); return; }
    setError(''); setNotice(''); setSaving(true);
    const body = {
      name: court.name.trim(), sport: court.sport, widthMeters: Number(court.widthMeters), lengthMeters: Number(court.lengthMeters),
      indoorOutdoor: court.indoorOutdoor, surface: court.surface.trim(), conditionRating: Number(court.conditionRating),
      hourlyPricePKR: Number(court.hourlyPricePKR), slotDurationMinutes: Number(court.slotDurationMinutes),
      openingTime: court.openingTime, closingTime: court.closingTime, availableDays: court.availableDays,
    };
    try {
      if (editingCourt) await apiRequest(`/venues/${venue.id}/courts/${editingCourt}`, { method: 'PATCH', body });
      else await apiRequest(`/venues/${venue.id}/courts`, { method: 'POST', body });
      await load(); resetCourt(); setNotice(editingCourt ? 'Court updated.' : 'Court added.');
    } catch (requestError) { setError(formatError(requestError)); }
    finally { setSaving(false); }
  }
  async function removeCourt(item) {
    if (!await dialog.confirm({ title: `Deactivate ${item.name}?`, message: 'Players can no longer book it. Existing bookings stay in your records.', confirmLabel: 'Deactivate court', tone: 'danger' })) return;
    setError('');
    try { await apiRequest(`/venues/${venue.id}/courts/${item.id}`, { method: 'DELETE' }); await load(); setNotice('Court deactivated.'); }
    catch (requestError) { setError(requestError.message); }
  }
  async function uploadMedia(event) {
    const file = event.currentTarget.files?.[0]; event.currentTarget.value = '';
    if (!file || !venue?.id) return;
    const photos = new Set(['image/jpeg', 'image/png', 'image/webp']); const videos = new Set(['video/mp4', 'video/quicktime']);
    const kind = photos.has(file.type) ? 'PHOTO' : videos.has(file.type) ? 'VIDEO' : null;
    if (!kind) { setError('Choose an image or video file.'); return; }
    const maximumBytes = kind === 'PHOTO' ? 10 * 1024 * 1024 : 50 * 1024 * 1024;
    if (file.size <= 0 || file.size > maximumBytes) { setError(kind === 'PHOTO' ? 'Venue photos must be smaller than 10 MB.' : 'Venue videos must be smaller than 50 MB.'); return; }
    setUploading(true); setError(''); setNotice('');
    const metadata = { kind, fileName: file.name, mimeType: file.type, sizeBytes: file.size };
    try {
      const upload = await apiRequest(`/venues/${venue.id}/media/signed-upload`, { method: 'POST', body: metadata });
      const response = await fetch(upload.signedUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
      if (!response.ok) throw new Error(`The file upload failed (${response.status}).`);
      await apiRequest(`/venues/${venue.id}/media/confirm`, { method: 'POST', body: { ...metadata, storagePath: upload.storagePath, position: (venue.media || []).length } });
      await load(); setNotice('Venue media uploaded and confirmed.');
    } catch (requestError) { setError(formatError(requestError)); }
    finally { setUploading(false); }
  }
  async function removeMedia(item) {
    if (!await dialog.confirm({ title: 'Remove this photo or video?', message: `${item.fileName || 'This file'} will be removed from the venue page.`, confirmLabel: 'Remove', tone: 'danger' })) return;
    try { await apiRequest(`/venues/${venue.id}/media/${item.id}`, { method: 'DELETE' }); await load(); setNotice('Venue media removed.'); }
    catch (requestError) { setError(requestError.message); }
  }

  const courts = (venue?.grounds || []).filter(item => item.isActive !== false);
  const media = venue?.media || [];
  const verificationPending = user?.vendorProfile?.verificationStatus === 'PENDING';
  return <VendorPage title={creating ? 'Create a venue' : venue?.name || 'Venue details'} subtitle="Venue coordinates, courts and media feed the player discovery and booking flows." actions={<Button as={Link} to="/vendor/venues" variant="secondary">Back to Venue</Button>}>
    {loading ? <Card className="vendor-empty">Loading venue data…</Card> : <>
      <ErrorCard error={error} retry={load} />
      {notice && <div role="status" className="form-message form-message-success">{notice}</div>}
      <div className="vendor-tabs" role="tablist" aria-label="Venue sections"><a href="#venue-details">Details</a><a href="#venue-courts">Courts &amp; hours</a><a href="#venue-media">Photos and video</a></div>
      <Card id="venue-details" className="vendor-panel"><div className="vendor-panel-heading"><div><h2>Venue details</h2><p>Sports and facilities use the backend catalogs.</p></div>{!creating && <span className={`status-pill ${venue?.published ? 'status-live' : ''}`}>{venue?.published ? 'Published' : 'Draft'}</span>}</div>
        <form className="vendor-form" onSubmit={saveVenue}>
          <Field id="vendor-venue-name" label="Venue name" value={form.name} onChange={event => setVenueField('name', event.target.value)} maxLength={160} required />
          <Field id="vendor-venue-city" label="City" value={form.city} onChange={event => setVenueField('city', event.target.value)} maxLength={100} required />
          <label className="vendor-field vendor-span" htmlFor="vendor-venue-address">Address<input id="vendor-venue-address" value={form.address} onChange={event => setVenueField('address', event.target.value)} maxLength={500} required /></label>
          <Field id="vendor-venue-location-note" label="Area / location note" value={form.locationNote} onChange={event => setVenueField('locationNote', event.target.value)} maxLength={160} />
          <label className="vendor-field vendor-span" htmlFor="vendor-venue-description">Description<textarea id="vendor-venue-description" value={form.description} onChange={event => setVenueField('description', event.target.value)} maxLength={4000} rows={4} /></label>
          <div className="vendor-location-block vendor-span"><div className="vendor-panel-heading"><div><h3>Map coordinates</h3><p>Players use saved coordinates for nearby distance sorting.</p></div><Button type="button" variant="secondary" onClick={useDeviceLocation} disabled={locationBusy}><Icon name="mapPin" size={17} />{locationBusy ? 'Reading location…' : 'Use device location'}</Button></div>
            <div className="vendor-form two-up"><Field id="vendor-venue-latitude" label="Latitude" type="number" step="any" min="-90" max="90" value={form.latitude} onChange={event => setVenueField('latitude', event.target.value)} placeholder="31.530470" /><Field id="vendor-venue-longitude" label="Longitude" type="number" step="any" min="-180" max="180" value={form.longitude} onChange={event => setVenueField('longitude', event.target.value)} placeholder="74.453160" /></div>
            <small>Browser location permission is required. Coordinates remain editable if GPS is unavailable.</small>
          </div>
          <fieldset className="vendor-check-group vendor-span"><legend>Sports</legend>{sports.length ? <div className="vendor-check-list">{sports.map(item => <label key={item.id}><input type="checkbox" checked={form.sports.includes(item.name)} onChange={() => toggleList('sports', item.name)} /><SportLabel sport={item} size={18} /></label>)}</div> : <p>Sports catalog is not available.</p>}</fieldset>
          <fieldset className="vendor-check-group vendor-span"><legend>Facilities</legend><div className="vendor-check-list">{amenities.map(item => <label key={item.id}><input type="checkbox" checked={form.facilities.includes(item.name)} onChange={() => toggleList('facilities', item.name)} /><FacilityLabel name={item.name} size={18} /></label>)}</div></fieldset>
          <label className="vendor-check-control vendor-span"><input type="checkbox" checked={form.parkingAvailable} onChange={event => setVenueField('parkingAvailable', event.target.checked)} /><FacilityLabel name="Parking" size={18}>Parking available</FacilityLabel></label>
          {form.parkingAvailable && <Field id="vendor-parking-spaces" label="Parking spaces" type="number" min="0" max="100000" value={form.parkingSpaces} onChange={event => setVenueField('parkingSpaces', event.target.value)} />}
          <label className="vendor-check-control vendor-span"><input type="checkbox" checked={form.published} disabled={verificationPending && !venue?.published} onChange={event => setVenueField('published', event.target.checked)} /> Publish this venue</label>
          {verificationPending && <p className="vendor-note vendor-span">The backend keeps vendor accounts pending review from publishing. Save a draft while approval is pending.</p>}
          <div className="vendor-form-actions vendor-span"><Button disabled={saving || !form.sports.length}>{saving ? 'Saving venue…' : creating ? 'Create venue' : 'Save venue details'}</Button>{!creating && <Button type="button" variant="secondary" onClick={async () => { if (!await dialog.confirm({ title: 'Delete this venue?', message: 'It will be removed from player discovery. Past bookings stay in your records.', confirmLabel: 'Delete venue', tone: 'danger' })) return; apiRequest(`/venues/${venue.id}`, { method: 'DELETE' }).then(() => navigate('/vendor/venues', { replace: true })).catch(error => setError(error.message)); }}>Delete venue</Button>}</div>
        </form>
      </Card>
      {!creating && <>
        <Card id="venue-courts" className="vendor-panel"><div className="vendor-panel-heading"><div><h2>Courts and booking hours</h2><p>The same schedule is used for player bookings, availability and tournament reservations.</p></div><Button type="button" variant="secondary" onClick={resetCourt}>Add court</Button></div>
          {courts.length ? <div className="vendor-court-list">{courts.map(item => <article className="vendor-court-row" key={item.id}><div><h3>{item.name}</h3><p><SportLabel sport={item.sport} /> · {item.indoorOutdoor} · {item.openingTime}–{item.closingTime} · {money(item.hourlyPricePKR)}/hour</p><small>{(item.availableDays || []).join(', ')} · {item.slotDurationMinutes} minute slots</small></div><div className="button-row"><Button type="button" variant="quiet" onClick={() => editCourt(item)}>Edit</Button><Button type="button" variant="quiet" onClick={() => removeCourt(item)}>Deactivate</Button></div></article>)}</div> : <p className="empty-inline">No active courts yet. Add a court before players can book this venue.</p>}
          <form className="vendor-form court-form" onSubmit={saveCourt}><h3 className="vendor-span">{editingCourt ? 'Edit court' : 'Add court'}</h3>
            <Field id="court-name" label="Court name" value={court.name} onChange={event => setCourtField('name', event.target.value)} maxLength={120} required />
            <label className="vendor-field" htmlFor="court-sport">Sport<select id="court-sport" value={court.sport} onChange={event => setCourtField('sport', event.target.value)} required><option value="">Choose a venue sport</option>{form.sports.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
            <Field id="court-price" label="Hourly price (PKR)" type="number" min="0" max="10000000" value={court.hourlyPricePKR} onChange={event => setCourtField('hourlyPricePKR', event.target.value)} required />
            <Field id="court-width" label="Width (metres)" type="number" min="0.1" step="0.1" value={court.widthMeters} onChange={event => setCourtField('widthMeters', event.target.value)} required />
            <Field id="court-length" label="Length (metres)" type="number" min="0.1" step="0.1" value={court.lengthMeters} onChange={event => setCourtField('lengthMeters', event.target.value)} required />
            <label className="vendor-field" htmlFor="court-type">Setting<select id="court-type" value={court.indoorOutdoor} onChange={event => setCourtField('indoorOutdoor', event.target.value)}><option value="INDOOR">Indoor</option><option value="OUTDOOR">Outdoor</option></select></label>
            <Field id="court-surface" label="Surface" value={court.surface} onChange={event => setCourtField('surface', event.target.value)} maxLength={60} required />
            <Field id="court-condition" label="Condition (1–5)" type="number" min="1" max="5" value={court.conditionRating} onChange={event => setCourtField('conditionRating', event.target.value)} required />
            <Field id="court-slot-duration" label="Slot length (minutes)" type="number" min="15" max="360" value={court.slotDurationMinutes} onChange={event => setCourtField('slotDurationMinutes', event.target.value)} required />
            <Field id="court-open" label="Opens" type="time" value={court.openingTime} onChange={event => setCourtField('openingTime', event.target.value)} required />
            <Field id="court-close" label="Closes" type="time" value={court.closingTime} onChange={event => setCourtField('closingTime', event.target.value)} required />
            <fieldset className="vendor-check-group vendor-span"><legend>Available days</legend><div className="vendor-check-list">{DAYS.map(day => <label key={day}><input type="checkbox" checked={court.availableDays.includes(day)} onChange={() => toggleDay(day)} />{day}</label>)}</div></fieldset>
            <div className="vendor-form-actions vendor-span"><Button disabled={saving || !form.sports.length}>{saving ? 'Saving court…' : editingCourt ? 'Save court' : 'Add court'}</Button>{editingCourt && <Button type="button" variant="secondary" onClick={resetCourt}>Cancel edit</Button>}</div>
          </form>
        </Card>
        <Card id="venue-media" className="vendor-panel"><div className="vendor-panel-heading"><div><h2>Photos and video</h2><p>Files are uploaded to the backend’s signed storage URL, then confirmed with the API. JPG, PNG, WebP, MP4 and MOV are supported.</p></div><label className="button button-secondary file-button">{uploading ? 'Uploading…' : 'Add media'}<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime" onChange={uploadMedia} disabled={uploading} /></label></div>
          {media.length ? <div className="vendor-media-grid">{media.map(item => <article key={item.id}>{item.url ? item.kind === 'PHOTO' ? <img src={item.url} alt={item.fileName || venue.name} /> : <video src={item.url} controls /> : <div className="vendor-media-placeholder">{item.fileName}</div>}<div><span>{item.kind} · {item.fileName}</span><Button type="button" variant="quiet" onClick={() => removeMedia(item)}>Remove</Button></div></article>)}</div> : <p className="empty-inline">No photos or videos have been uploaded.</p>}
        </Card>
      </>}
    </>}
  </VendorPage>;
}
