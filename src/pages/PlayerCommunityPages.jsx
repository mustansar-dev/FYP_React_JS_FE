import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useDialog } from '../components/Dialog';
import WorkspaceFrame from '../components/WorkspaceFrame';
import { Button, Card } from '../components/ui';
import { apiRequest } from '../services/apiClient';
import { uploadPaymentReceipt } from '../services/uploads';
import Icon, { SportLabel } from '../components/Icon';

const money = paisa => `PKR ${(Number(paisa || 0) / 100).toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;
const label = value => String(value || '').replaceAll('_', ' ').replaceAll('-', ' ').toLowerCase().replace(/^\w/, character => character.toUpperCase());
const dateTime = value => value ? new Date(value).toLocaleString() : 'Time not available';
const rowsOf = (value, key) => Array.isArray(value) ? value : Array.isArray(value?.[key]) ? value[key] : [];
const errorText = error => [error?.message || 'The request could not be completed.', ...(Array.isArray(error?.details) ? error.details.map(item => `${item.field ? `${item.field}: ` : ''}${item.message}`) : [])].join(' ');
const localDateInput = () => { const now = new Date(); return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const dateInZone = timeZone => new Intl.DateTimeFormat('en-CA', { timeZone: timeZone || 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

function useData(path, fallback = null) {
  const [data, setData] = useState(fallback); const [error, setError] = useState(''); const [loading, setLoading] = useState(true);
  const load = useCallback(async (silent = false) => {
    const backgroundRefresh = silent === true;
    if (!backgroundRefresh) { setLoading(true); setError(''); }
    try { setData(await apiRequest(path)); }
    catch (requestError) { if (!backgroundRefresh) setError(requestError.message); }
    finally { if (!backgroundRefresh) setLoading(false); }
  }, [path]);
  useEffect(() => {
    load();
    // Refresh in the background on focus. Replacing the room card with a loading
    // state here unmounts a selected file input when the native picker closes.
    const onFocus = () => { if (document.visibilityState === 'visible') load(true); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);
  return { data, setData, error, loading, load };
}

function Page({ title, kicker = 'Player community', subtitle, children, actions }) {
  return <WorkspaceFrame role="player"><section className="feature-page"><div className="feature-heading"><div><p className="account-kicker">{kicker}</p><h1>{title}</h1>{subtitle && <p className="account-subtitle">{subtitle}</p>}</div>{actions && <div className="button-row">{actions}</div>}</div>{children}</section></WorkspaceFrame>;
}

function MyRooms({ rows, loading, error, retry }) {
  const now = Date.now();
  const isPast = room => new Date(room.endsAt || room.startsAt).getTime() < now || ['CLOSED', 'CANCELLED'].includes(room.status);
  const upcoming = rows.filter(room => !isPast(room)).sort((a, b) => String(a.startsAt).localeCompare(String(b.startsAt)));
  const past = rows.filter(isPast).sort((a, b) => String(b.startsAt).localeCompare(String(a.startsAt)));
  const card = room => <Card className={`feature-card${isPast(room) ? ' is-past' : ''}`} key={room.id}><p className="account-kicker">{room.sport?.name || 'Game room'} · {label(room.visibility)} · {isPast(room) && room.status === 'OPEN' ? 'Played' : label(room.status)}</p><h2>{room.title}</h2><p>{room.locationLabel} · {dateTime(room.startsAt)}</p><p>{room.memberCount}/{room.capacity} players</p><Button as={Link} to={`/player/rooms/${room.id}`} variant="secondary">Open room</Button></Card>;
  if (loading && !rows.length) return <Card className="feature-card">Loading your rooms…</Card>;
  if (error && !rows.length) return <Card className="feature-card"><div role="alert" className="form-message form-message-error">{error}</div><Button onClick={retry}>Try again</Button></Card>;
  if (!rows.length) return <Card className="feature-empty"><h2>No rooms yet</h2><p>Rooms you host or join appear here, including past games.</p><Button as={Link} to="/player/rooms/new">Create a room</Button></Card>;
  return <>
    <h2 className="room-section-title">Upcoming ({upcoming.length})</h2>
    {upcoming.length ? <div className="feature-grid">{upcoming.map(card)}</div> : <p className="field-hint">No upcoming rooms. <Link to="/player/rooms/new">Host one</Link>.</p>}
    <h2 className="room-section-title">Past rooms ({past.length})</h2>
    {past.length ? <div className="feature-grid">{past.map(card)}</div> : <p className="field-hint">Rooms you played in or closed will show here.</p>}
  </>;
}

const toLocalInput = iso => { if (!iso) return ''; const date = new Date(iso); const pad = value => String(value).padStart(2, '0'); return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`; };

function RoomEditor({ room, onSaved, onCancel }) {
  const courtRoom = Boolean(room.court?.id);
  const duration = new Date(room.endsAt) - new Date(room.startsAt);
  const others = (room.members || []).filter(member => member.userId !== room.organizerUserId).length;
  const [form, setForm] = useState({ title: room.title, locationLabel: room.locationLabel, startsAt: toLocalInput(room.startsAt), endsAt: toLocalInput(room.endsAt), capacity: String(room.capacity), visibility: room.visibility });
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const set = (key, value) => setForm(current => {
    const next = { ...current, [key]: value };
    // Court rooms keep their length, so moving the start moves the end with it.
    if (key === 'startsAt' && courtRoom && value) next.endsAt = toLocalInput(new Date(new Date(value).getTime() + duration).toISOString());
    return next;
  });
  async function save(event) {
    event.preventDefault(); setBusy(true); setError('');
    const body = {};
    if (form.title.trim() !== room.title) body.title = form.title.trim();
    if (form.locationLabel.trim() !== room.locationLabel) body.locationLabel = form.locationLabel.trim();
    const startsAt = new Date(form.startsAt).toISOString(); const endsAt = new Date(form.endsAt).toISOString();
    if (startsAt !== room.startsAt || endsAt !== room.endsAt) { body.startsAt = startsAt; body.endsAt = endsAt; }
    if (Number(form.capacity) !== room.capacity) body.capacity = Number(form.capacity);
    if (form.visibility !== room.visibility) body.visibility = form.visibility;
    if (!Object.keys(body).length) { setBusy(false); onCancel(); return; }
    try { const result = await apiRequest(`/game-rooms/${room.id}`, { method: 'PATCH', body }); onSaved(result); }
    catch (requestError) { setError([requestError.message, ...(requestError.details || []).map(item => item.message)].join(' ')); }
    finally { setBusy(false); }
  }
  return <form className="room-editor" onSubmit={save}>
    <h3>Edit room</h3>
    <label>Room name<input value={form.title} minLength={2} maxLength={160} required onChange={event => set('title', event.target.value)} /></label>
    <label>Location<input value={form.locationLabel} minLength={2} maxLength={255} required onChange={event => set('locationLabel', event.target.value)} /></label>
    <label>Starts<input type="datetime-local" value={form.startsAt} required onChange={event => set('startsAt', event.target.value)} /></label>
    <label>Ends<input type="datetime-local" value={form.endsAt} required disabled={courtRoom} onChange={event => set('endsAt', event.target.value)} />{courtRoom && <small>Court rooms keep the same length so everyone’s share stays the same.</small>}</label>
    <label>Players<input type="number" min={Math.max(2, room.memberCount)} max="50" value={form.capacity} disabled={courtRoom && room.totalCostPaisa > 0 && others > 0} onChange={event => set('capacity', event.target.value)} />{courtRoom && room.totalCostPaisa > 0 && others > 0 && <small>Size is locked once other players have joined a paid court room.</small>}</label>
    <label>Who can join<select value={form.visibility} onChange={event => set('visibility', event.target.value)}><option value="PUBLIC">Anyone (public)</option><option value="PRIVATE">Invite only (private)</option></select></label>
    {error && <p role="alert" className="form-message form-message-error">{error}</p>}
    <div className="button-row"><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</Button><Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button></div>
  </form>;
}

export function RoomsPage() {
  const rooms = useData('/game-rooms?limit=50', []); const mine = useData('/game-rooms/me', []);
  const [visibility, setVisibility] = useState('ALL'); const [sportFilter, setSportFilter] = useState('ALL'); const [timeFilter, setTimeFilter] = useState('ALL'); const [query, setQuery] = useState('');
  const [tab, setTab] = useState('FIND');
  const [inviteCode, setInviteCode] = useState(''); const [inviteRoom, setInviteRoom] = useState(null); const [inviteError, setInviteError] = useState(''); const [inviteBusy, setInviteBusy] = useState(false); const [inviteNotice, setInviteNotice] = useState('');
  async function resolvePrivateRoom(event) {
    event.preventDefault(); setInviteBusy(true); setInviteError(''); setInviteNotice(''); setInviteRoom(null);
    try { const result = await apiRequest('/game-rooms/resolve-invite', { method: 'POST', body: { inviteCode: inviteCode.trim() } }); setInviteRoom(result.room); }
    catch (requestError) { setInviteError(requestError.message || 'That private room code could not be found.'); }
    finally { setInviteBusy(false); }
  }
  async function joinPrivateRoom() {
    if (!inviteRoom) return;
    setInviteBusy(true); setInviteError('');
    try { await apiRequest(`/game-rooms/${inviteRoom.id}/join`, { method: 'POST', body: { inviteCode: inviteCode.trim() } }); setInviteNotice('You joined the private room.'); setInviteRoom(null); setInviteCode(''); await mine.load(); setTab('MINE'); }
    catch (requestError) { setInviteError(requestError.message || 'Could not join this private room.'); }
    finally { setInviteBusy(false); }
  }
  const mineRows = rowsOf(mine.data, 'rooms'); const myIds = new Set(mineRows.map(item => item.id));
  const combined = [...new Map([...rowsOf(rooms.data, 'rooms'), ...mineRows].map(item => [item.id, item])).values()];
  const sportOptions = [...new Set(combined.map(item => item.sport?.name).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const now = new Date(); const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()); const startOfWeek = new Date(startOfToday); startOfWeek.setDate(startOfWeek.getDate() + 7);
  const list = combined.filter(item => {
    if (!['OPEN', 'FULL'].includes(item.status)) return false;
    if (visibility !== 'ALL' && item.visibility !== visibility) return false;
    if (sportFilter !== 'ALL' && item.sport?.name !== sportFilter) return false;
    const start = new Date(item.startsAt);
    if (timeFilter === 'TODAY' && (start < now || start < startOfToday || start >= new Date(startOfToday.getTime() + 86400000))) return false;
    if (timeFilter === 'WEEK' && (start < now || start >= startOfWeek)) return false;
    if (timeFilter === 'ALL' && start < now) return false;
    const normalizedQuery = query.trim().toLowerCase();
    return !normalizedQuery || `${item.title} ${item.locationLabel} ${item.sport?.name}`.toLowerCase().includes(normalizedQuery);
  }).sort((a, b) => String(a.startsAt).localeCompare(String(b.startsAt)));
  function clearFilters() { setVisibility('ALL'); setSportFilter('ALL'); setTimeFilter('ALL'); setQuery(''); }
  return <Page title="Games & rooms" subtitle="Find a match, join a room, or organize a game." actions={<><Button as={Link} to="/player/rooms/new">Create a room</Button><Button as={Link} to="/player/tournaments" variant="secondary">Tournaments</Button><Button as={Link} to="/player/leaderboards" variant="secondary">Leaderboard</Button><Button variant="secondary" onClick={() => Promise.all([rooms.load(), mine.load()])}>Refresh</Button></>}>
    <div className="room-tabs" role="tablist" aria-label="Rooms">{[['FIND', 'Find games'], ['MINE', 'My rooms']].map(([value, text]) => <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'selected' : ''} onClick={() => setTab(value)}>{text}{value === 'MINE' && mineRows.length ? ` (${mineRows.length})` : ''}</button>)}</div>
    <Card className="feature-card private-room-lookup"><h2>Join a private room</h2><p>Private rooms stay out of public search. Enter the invite code shared by the host to preview and join that room.</p>
      <form className="inline-form" onSubmit={resolvePrivateRoom}><label>Private room code<input value={inviteCode} onChange={event => { setInviteCode(event.target.value); setInviteRoom(null); setInviteError(''); }} minLength={20} maxLength={100} autoComplete="off" required /></label><Button type="submit" disabled={inviteBusy}>{inviteBusy ? 'Finding room…' : 'Find private room'}</Button></form>
      {inviteError && <p className="form-message form-message-error" role="alert">{inviteError}</p>}{inviteNotice && <p className="form-message form-message-success" role="status">{inviteNotice}</p>}
      {inviteRoom && <div className="private-room-preview"><div><strong>{inviteRoom.title}</strong><span>{inviteRoom.sport?.name} · {inviteRoom.locationLabel}</span><span>{dateTime(inviteRoom.startsAt)} · {inviteRoom.memberCount}/{inviteRoom.capacity} players</span></div><Button type="button" disabled={inviteBusy || inviteRoom.status !== 'OPEN' || inviteRoom.memberCount >= inviteRoom.capacity} onClick={joinPrivateRoom}>{inviteBusy ? 'Joining…' : inviteRoom.status !== 'OPEN' || inviteRoom.memberCount >= inviteRoom.capacity ? 'Room is full or closed' : 'Join room'}</Button></div>}
    </Card>
    {tab === 'MINE' ? <MyRooms rows={mineRows} loading={mine.loading} error={mine.error} retry={mine.load} /> : <>
    {rooms.error && !rowsOf(rooms.data, 'rooms').length && <Card className="feature-card"><div role="alert" className="form-message form-message-error">{rooms.error}</div><Button onClick={() => Promise.all([rooms.load(), mine.load()])}>Try again</Button></Card>}
    {mine.error && <p className="field-hint" role="status">Your joined private rooms could not be loaded. Public rooms are still available.</p>}
    <Card className="room-filter-bar"><label className="feature-filter">Search games<input value={query} onChange={event => setQuery(event.target.value)} placeholder="Game, sport, or area" /></label><label className="feature-filter">Sport<select value={sportFilter} onChange={event => setSportFilter(event.target.value)}><option value="ALL">All sports</option>{sportOptions.map(item => <option key={item}>{item}</option>)}</select></label><label className="feature-filter">Room type<select value={visibility} onChange={event => setVisibility(event.target.value)}><option value="ALL">Public and joined private</option><option value="PUBLIC">Public</option><option value="PRIVATE">Private rooms I joined</option></select></label><label className="feature-filter">When<select value={timeFilter} onChange={event => setTimeFilter(event.target.value)}><option value="ALL">Upcoming</option><option value="TODAY">Today</option><option value="WEEK">Next 7 days</option></select></label><Button type="button" variant="quiet" onClick={clearFilters}>Clear filters</Button><strong className="room-results-count">{rooms.loading || mine.loading ? 'Loading games…' : `${list.length} game${list.length === 1 ? '' : 's'}`}</strong></Card>
    {rooms.loading || mine.loading ? <Card className="feature-card">Loading games and rooms…</Card> : list.length ? <div className="feature-grid">{list.map(room => <Card className="feature-card" key={room.id}><p className="account-kicker">{room.sport?.name ? <SportLabel sport={room.sport} /> : 'Game room'} · {label(room.visibility)} · {label(room.status)}</p><h2>{room.title}</h2><p className="icon-line"><Icon name="mapPin" size={15} />{room.locationLabel} · {dateTime(room.startsAt)}</p><p className="icon-line"><Icon name="users" size={15} />{room.memberCount}/{room.capacity} players · {money(room.perPlayerSharePaisa)} estimated share / player</p><Button as={Link} to={`/player/rooms/${room.id}`} variant="secondary">{myIds.has(room.id) ? 'Open room' : 'View and join'}</Button></Card>)}</div> : <Card className="feature-empty feature-card"><h2>No games match these filters</h2><p>Try another sport or time, or create a room for your group.</p><div className="button-row"><Button type="button" variant="secondary" onClick={clearFilters}>Clear filters</Button><Button as={Link} to="/player/rooms/new">Create a room</Button></div></Card>}
    </>}
  </Page>;
}

export function CreateRoomPage() {
  const navigate = useNavigate(); const [sports, setSports] = useState([]); const [venues, setVenues] = useState([]); const [courts, setCourts] = useState([]);
  const [venueSearch, setVenueSearch] = useState('');
  const [form, setForm] = useState({ sportId: '', title: '', locationLabel: '', venueId: '', courtId: '', startsAt: '', endsAt: '', date: localDateInput(), startTime: '', capacity: '8', visibility: 'PUBLIC', paymentMode: 'PAY_AT_VENUE' });
  const [availability, setAvailability] = useState(null); const [availabilityError, setAvailabilityError] = useState(''); const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [chatBusy, setChatBusy] = useState(false); const [created, setCreated] = useState(null);
  useEffect(() => {
    let active = true;
    Promise.all([apiRequest('/sports', { auth: false }), apiRequest('/venues?limit=50', { auth: false })]).then(([sportRows, venueRows]) => {
      if (!active) return; setSports(Array.isArray(sportRows) ? sportRows : []); setVenues(rowsOf(venueRows, 'venues'));
      if (sportRows?.[0]) {
        const initialSport = sportRows.find(item => item.name?.toLowerCase() === 'futsal') || sportRows[0];
        const limit = ({ Badminton: 4, Padel: 4, Futsal: 10, Football: 22, Cricket: 22 })[initialSport.name] || 30;
        setForm(current => ({ ...current, sportId: initialSport.id, capacity: String(Math.min(Number(current.capacity) || 8, limit)) }));
      }
    }).catch(requestError => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    if (!form.venueId) { setCourts([]); return () => { active = false; }; }
    apiRequest(`/venues/${form.venueId}/courts`, { auth: false }).then(result => { if (active) setCourts(rowsOf(result, 'courts')); }).catch(requestError => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, [form.venueId]);
  useEffect(() => {
    let active = true;
    if (!form.courtId || !form.date) { setAvailability(null); setAvailabilityError(''); return () => { active = false; }; }
    setAvailabilityLoading(true); setAvailabilityError(''); setAvailability(null);
    apiRequest(`/courts/${encodeURIComponent(form.courtId)}/availability?date=${encodeURIComponent(form.date)}`)
      .then(result => { if (active) { setAvailability(result); setForm(current => current.startTime && !result?.slots?.some(slot => slot.startTime === current.startTime && slot.available) ? { ...current, startTime: '' } : current); } })
      .catch(requestError => { if (active) setAvailabilityError(requestError.message); })
      .finally(() => { if (active) setAvailabilityLoading(false); });
    return () => { active = false; };
  }, [form.courtId, form.date]);
  const sportName = sports.find(item => item.id === form.sportId)?.name;
  const matchingCourts = courts.filter(court => court.isActive !== false && court.sport?.toLowerCase() === sportName?.toLowerCase());
  const matchingVenues = venues.filter(venue => venue.published !== false && (!sportName || venue.sports?.some(item => String(item).toLowerCase() === sportName.toLowerCase()))
    && (!venueSearch.trim() || `${venue.name} ${venue.city} ${venue.address || ''} ${venue.locationNote || ''}`.toLowerCase().includes(venueSearch.trim().toLowerCase())));
  const selectedVenue = venues.find(item => item.id === form.venueId);
  const selectedCourt = matchingCourts.find(item => item.id === form.courtId);
  const selectedSlot = availability?.slots?.find(slot => slot.startTime === form.startTime && slot.available);
  const slotDuration = selectedSlot ? (Number(selectedSlot.endTime.slice(0, 2)) * 60 + Number(selectedSlot.endTime.slice(3, 5))) - (Number(selectedSlot.startTime.slice(0, 2)) * 60 + Number(selectedSlot.startTime.slice(3, 5))) : 0;
  const estimatedTotalPaisa = selectedCourt && slotDuration ? Math.round(Number(selectedCourt.hourlyPricePKR) * 100 * slotDuration / 60) : 0;
  // The organizer is the only joined player when a room is created.
  const estimatedSharePaisa = estimatedTotalPaisa;
  const capacityLimit = ({ Badminton: 4, Padel: 4, Futsal: 10, Football: 22, Cricket: 22 })[sportName] || 30;
  async function chatWithVenue() {
    if (!selectedVenue) return;
    setChatBusy(true); setError('');
    try {
      const conversations = await apiRequest('/conversations');
      const existing = conversations.find(item => item.venueId === selectedVenue.id && String(item.kind).toUpperCase() === 'VENUE_VENDOR');
      const conversation = existing || await apiRequest(`/venues/${selectedVenue.id}/conversations`, { method: 'POST', body: {} });
      navigate(`/player/chat/${conversation.id}`);
    } catch (requestError) { setError(errorText(requestError)); }
    finally { setChatBusy(false); }
  }
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (!selectedVenue || !selectedCourt || !selectedSlot) throw new Error('Choose a venue, court, and available future time before creating the room.');
      if (!Number.isInteger(Number(form.capacity)) || Number(form.capacity) < 2 || Number(form.capacity) > capacityLimit) {
        throw new Error(`Room capacity must be from 2 to ${capacityLimit} players for ${sportName}.`);
      }
      const locationLabel = `${selectedVenue.name} · ${selectedVenue.locationNote || selectedVenue.address || selectedVenue.city}`;
      // Availability returns the canonical UTC instants for this venue-local slot.
      const startsAt = selectedSlot.startsAt;
      const endsAt = selectedSlot.endsAt;
      const result = await apiRequest('/game-rooms', { method: 'POST', body: {
        sportId: form.sportId, title: form.title.trim(), locationLabel,
        startsAt, endsAt,
        capacity: Number(form.capacity), visibility: form.visibility, paymentMode: form.paymentMode,
        venueId: form.venueId, courtId: form.courtId,
      } });
      const room = result.room || result;
      if (!room.id) throw new Error('The server did not return the new room ID. Refresh your rooms before retrying.');
      setCreated({ ...result, room });
    } catch (requestError) { setError(errorText(requestError)); }
    finally { setBusy(false); }
  }
  return <Page title="Create a game room" subtitle="Choose a sport, a matching venue time, and your player limit. The server checks availability and reserves the court when you create the room." actions={<Button as={Link} to="/player/rooms" variant="secondary">Back to rooms</Button>}>
    <Card className="feature-card"><form className="feature-form room-create-form" onSubmit={submit}>
      <label>Sport<select required value={form.sportId} onChange={event => { const nextSport = sports.find(item => item.id === event.target.value)?.name; const maxCapacity = ({ Badminton: 4, Padel: 4, Futsal: 10, Football: 22, Cricket: 22 })[nextSport] || 30; setForm(current => ({ ...current, sportId: event.target.value, venueId: '', courtId: '', startTime: '', capacity: String(Math.min(Number(current.capacity) || 8, maxCapacity)) })); }}><option value="">Select a sport</option>{sports.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>Room title<input required minLength="2" maxLength="160" value={form.title} onChange={event => setForm(current => ({ ...current, title: event.target.value }))} /></label>
      <label>Search venue area<input value={venueSearch} onChange={event => setVenueSearch(event.target.value)} placeholder="Filter venues by city or area" /></label>
      <label>Venue<select required value={form.venueId} onChange={event => { const venue = matchingVenues.find(item => item.id === event.target.value); setForm(current => ({ ...current, venueId: event.target.value, courtId: '', startTime: '', date: venue ? dateInZone(venue.timeZone) : localDateInput(), locationLabel: venue ? `${venue.name} · ${venue.city}` : '' })); }}><option value="">Choose a venue</option>{matchingVenues.map(item => <option key={item.id} value={item.id}>{item.name} · {item.city}</option>)}</select></label>
      {venueSearch.trim() && !matchingVenues.length && <p className="field-hint form-span">No venues match “{venueSearch.trim()}”. Try another city or area.</p>}
      {form.venueId && <label>Court<select required value={form.courtId} onChange={event => setForm(current => ({ ...current, courtId: event.target.value, startTime: '' }))}><option value="">Choose a {sportName || 'matching'} court</option>{matchingCourts.map(item => <option key={item.id} value={item.id}>{item.name} · {money(Number(item.hourlyPricePKR) * 100)}/hour</option>)}</select>{!matchingCourts.length && <small>No active courts for this sport are listed at the selected venue.</small>}</label>}
      {form.courtId ? <>
        <label>Venue date<input required type="date" min={dateInZone(selectedVenue?.timeZone)} value={form.date} onChange={event => setForm(current => ({ ...current, date: event.target.value, startTime: '' }))} /></label>
        <div className="room-slot-picker form-span"><div className="room-slot-heading"><strong>Available court times</strong><span>{availability?.timeZone || selectedVenue?.timeZone || ''}</span></div>
          {availabilityLoading ? <p className="field-hint">Checking this court’s live availability…</p> : availabilityError ? <p className="form-message form-message-error" role="alert">{availabilityError}</p> : availability?.isOpen === false ? <p className="field-hint">This court is closed on the selected date.</p> : <div className="room-slot-grid">{(availability?.slots || []).filter(slot => slot.available).map(slot => <button type="button" key={slot.startTime} className={`slot-option${form.startTime === slot.startTime ? ' selected' : ''}`} aria-pressed={form.startTime === slot.startTime} onClick={() => setForm(current => ({ ...current, startTime: slot.startTime }))}>{slot.startTime}–{slot.endTime}</button>)}</div>}
          {availability && !availabilityLoading && !availabilityError && availability.isOpen && !availability.slots?.some(slot => slot.available) && <p className="field-hint">No open court times on this date. Try another date.</p>}
        </div>
      </> : <p className="field-hint form-span">Choose a venue and court to see future available times.</p>}
      {selectedVenue && <div className="form-span room-venue-actions"><span>{selectedVenue.name}{selectedVenue.locationNote ? ` · ${selectedVenue.locationNote}` : ` · ${selectedVenue.city}`}</span><Button type="button" variant="secondary" disabled={chatBusy} onClick={chatWithVenue}>{chatBusy ? 'Opening chat…' : 'Chat with venue'}</Button></div>}
      <label>Player capacity<input required type="number" min="2" max={capacityLimit} value={form.capacity} onChange={event => setForm(current => ({ ...current, capacity: event.target.value }))} /><small>{sportName || 'This sport'} rooms support 2–{capacityLimit} players.</small></label>
      <label>Visibility<select value={form.visibility} onChange={event => setForm(current => ({ ...current, visibility: event.target.value }))}><option value="PUBLIC">Public</option><option value="PRIVATE">Private (invite code)</option></select></label>
      <label>Organizer payment method<select value={form.paymentMode} onChange={event => setForm(current => ({ ...current, paymentMode: event.target.value }))}><option value="PAY_AT_VENUE">Pay at venue</option><option value="ONLINE">Online payment</option><option value="BANK_TRANSFER">Bank transfer</option></select><small>Each player who joins can choose their own payment method later.</small></label>
      {selectedSlot ? <div className="feature-note form-span room-cost-estimate"><strong>Transparent cost estimate</strong><span>{money(estimatedTotalPaisa)} venue total</span><span>Organizer share while you are the only joined player: {money(estimatedSharePaisa)}</span><small>{selectedVenue?.name} · {selectedCourt?.name} · {form.date} · {selectedSlot.startTime}–{selectedSlot.endTime} ({availability?.timeZone || selectedVenue?.timeZone} local time). The server recalculates each share as players join or leave. Each player chooses their own payment method.</small></div> : <p className="feature-note form-span">Select a future available venue time to review the full court price and your initial share. Each joined player chooses their own payment method.</p>}
      {error && <p role="alert" className="form-message form-message-error form-span">{error}</p>}
      <div className="form-span"><Button type="submit" disabled={busy || !sports.length || !selectedVenue || !selectedCourt || !selectedSlot}>{busy ? 'Reserving venue time…' : 'Reserve venue time & create room'}</Button></div>
    </form>
    {created && <div className="feature-note" role="status"><h2>Room created</h2><p>Server-calculated cost: {money(created.room.totalCostPaisa)} total · {money(created.room.perPlayerSharePaisa)} per player.</p>{created.inviteCode && <p>Private invite code (share only with invited players): <strong>{created.inviteCode}</strong></p>}<Button variant="secondary" onClick={() => navigate(`/player/rooms/${created.room.id}`)}>Open room</Button></div>}</Card>
  </Page>;
}

function RoomMemberPayment({ room, userId, onChanged }) {
  const [booking, setBooking] = useState(null);
  const [payment, setPayment] = useState(null);
  const [method, setMethod] = useState('PAY_AT_VENUE');
  const [instructions, setInstructions] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const shareFingerprint = JSON.stringify(room.paymentShares || []);
  const load = useCallback(async () => {
    if (!room.bookingId) return;
    setLoading(true); setError('');
    try {
      const result = await apiRequest(`/bookings/${room.bookingId}`);
      const details = result.booking || result;
      setBooking(details);
      const latest = (details.payments || [])
        .filter(item => item.userId === userId && item.purpose === 'BOOKING_CONTRIBUTION')
        .sort((left, right) => new Date(right.createdAt || 0) - new Date(left.createdAt || 0))[0];
      if (latest?.id) {
        const paymentResult = await apiRequest(`/payments/${latest.id}`);
        const fullPayment = paymentResult.payment || paymentResult;
        setPayment(fullPayment); setMethod(fullPayment.method);
      } else setPayment(null);
    } catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }, [room.bookingId, room.memberCount, shareFingerprint, userId]);
  useEffect(() => {
    load(); window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, [load]);
  const participant = booking?.participants?.find(item => item.userId === userId);
  const sharePaisa = Number(participant?.sharePaisa ?? room.paymentShares?.find(item => item.userId === userId)?.amountPaisa ?? 0);
  const amountDuePaisa = Number(participant?.contribution?.amountDuePaisa ?? sharePaisa);
  const locked = payment && (
    ['PROCESSING', 'PROOF_SUBMITTED', 'SUCCEEDED', 'REFUND_PENDING', 'REFUNDED'].includes(payment.status)
    || (payment.method === 'ONLINE' && payment.status === 'PENDING' && Boolean(payment.providerReference || payment.checkoutUrl))
    || payment.receipts?.some(receipt => ['SUBMITTED', 'APPROVED'].includes(receipt.status))
  );
  const settled = payment && ['SUCCEEDED', 'REFUND_PENDING', 'REFUNDED'].includes(payment.status);
  const paymentNeedsRetry = payment && ['FAILED', 'CANCELLED', 'EXPIRED'].includes(payment.status);
  const canChoose = sharePaisa > 0 && !locked && !settled;
  const paymentChoiceMatches = payment && method === payment.method;
  async function choosePayment() {
    setBusy(true); setError(''); setNotice(''); setInstructions(null);
    try {
      const result = await apiRequest(`/bookings/${room.bookingId}/contributions`, { method: 'POST', body: { method } });
      setPayment(result.payment || result); setNotice('Your payment method is saved for your current room share.');
      await Promise.all([load(), onChanged()]);
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  async function startOnlinePayment() {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await apiRequest(`/payments/${payment.id}/checkout`, { method: 'POST', body: {} });
      if (result.checkoutUrl) { window.location.assign(result.checkoutUrl); return; }
      setNotice(result.simulation ? 'Development simulation only; no real payment was made. Choose a simulation result below.' : 'The payment provider did not return a checkout link.');
      await load();
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  async function simulatePayment(result) {
    setBusy(true); setError(''); setNotice('');
    try {
      await apiRequest(`/payments/${payment.id}/simulate`, { method: 'POST', body: { result } });
      setNotice(`Development payment simulation recorded: ${result}.`);
      await Promise.all([load(), onChanged()]);
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  async function showInstructions() {
    setBusy(true); setError('');
    try {
      const result = await apiRequest(`/bookings/${room.bookingId}/payment-instructions`);
      setInstructions({ ...result, amountPaisa: payment?.amountPaisa ?? amountDuePaisa });
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  async function submitReceipt(event) {
    event.preventDefault();
    const form = event.currentTarget; const file = form.elements.receipt.files?.[0];
    if (!file || !payment?.id) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await uploadPaymentReceipt(payment.id, file);
      const submittedPayment = result.payment || result;
      setPayment(submittedPayment);
      setNotice('Receipt submitted for venue review. Payment remains pending until the vendor approves it.');
      form.reset();
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  if (!room.bookingId || Number(room.totalCostPaisa) <= 0) return null;
  return <section className="room-payment-plan room-member-payment" aria-labelledby="your-room-payment-title">
    <p className="account-kicker">YOUR CONTRIBUTION</p><h3 id="your-room-payment-title">Your room payment</h3>
    {loading && !booking ? <p>Loading your current share…</p> : <p>Your share is <strong>{money(sharePaisa)}</strong>. It changes when players join or leave until checkout starts, a transfer receipt is submitted, or payment is collected.</p>}
    {error && <p role="alert" className="form-message form-message-error">{error}</p>}
    {sharePaisa > 0 && <>
      <label>Choose how you want to pay<select value={method} disabled={!canChoose || busy || loading} onChange={event => setMethod(event.target.value)}><option value="PAY_AT_VENUE">Pay at venue</option><option value="ONLINE">Online payment</option><option value="BANK_TRANSFER">Bank transfer</option></select></label>
      {canChoose && (!payment || payment.method !== method || paymentNeedsRetry) && <Button type="button" disabled={busy || loading} onClick={choosePayment}>{busy ? 'Saving…' : !payment ? 'Save payment method' : payment.method !== method ? 'Change payment method' : 'Start a new payment attempt'}</Button>}
      {payment && <p><strong>{label(payment.method)}</strong> · {label(payment.status)} · {money(payment.amountPaisa)}</p>}
      {paymentChoiceMatches && payment.method === 'PAY_AT_VENUE' && payment.status === 'DUE_AT_VENUE' && <p className="feature-note">Pay your share directly to the venue. It remains due until the vendor records payment.</p>}
      {paymentChoiceMatches && payment.method === 'ONLINE' && payment.status === 'PENDING' && <div className="button-row"><Button type="button" disabled={busy} onClick={startOnlinePayment}>Continue to online checkout</Button>{payment.simulation && <><Button type="button" variant="secondary" disabled={busy} onClick={() => simulatePayment('succeeded')}>Simulate success</Button><Button type="button" variant="secondary" disabled={busy} onClick={() => simulatePayment('failed')}>Simulate failure</Button></>}</div>}
      {paymentChoiceMatches && payment.method === 'BANK_TRANSFER' && ['AWAITING_TRANSFER', 'REJECTED'].includes(payment.status) && <>
        <div className="button-row"><Button type="button" variant="secondary" disabled={busy} onClick={showInstructions}>View bank instructions</Button></div>
        {instructions && <div className="feature-note bank-instructions"><dl className="feature-dl">{[['Bank', instructions.bankName], ['Account title', instructions.accountTitle], ['IBAN', instructions.iban], ['Account number', instructions.accountNumber], ['Amount', money(instructions.amountPaisa)]].filter(([, value]) => value).map(([name, value]) => <Fragment key={name}><dt>{name}</dt><dd>{value}</dd></Fragment>)}</dl>{instructions.instructions && <p>{instructions.instructions}</p>}</div>}
        <form className="receipt-form" onSubmit={submitReceipt}><label>Transfer receipt (PDF, JPG, or PNG, maximum 5 MB)<input name="receipt" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required /></label><Button type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit receipt'}</Button></form>
      </>}
      {payment?.receipts?.length > 0 && <ul className="receipt-submission-list" aria-label="Submitted transfer receipts">{payment.receipts.map(receipt => <li key={receipt.id}><strong>{receipt.fileName}</strong><span>{label(receipt.status)}{receipt.submittedAt ? ` · ${new Date(receipt.submittedAt).toLocaleString()}` : ''}</span>{receipt.rejectionReason && <small>Vendor feedback: {receipt.rejectionReason}</small>}</li>)}</ul>}
      {payment?.status === 'PROOF_SUBMITTED' && <p className="feature-note">Your bank transfer receipt is waiting for the vendor to review it.</p>}
      {payment?.status === 'SUCCEEDED' && <p className="feature-note">Your share has been paid.</p>}
      {payment?.status === 'REFUND_PENDING' && <p className="feature-note">The vendor has started a refund for this contribution.</p>}
      {payment?.status === 'REFUNDED' && <p className="feature-note">This contribution has been refunded.</p>}
    </>}
    {notice && <p role="status" className="form-message form-message-success">{notice}</p>}
  </section>;
}

export function RoomDetailPage() {
  const { roomId } = useParams(); const navigate = useNavigate(); const { user } = useAuth(); const dialog = useDialog();
  const [editing, setEditing] = useState(false);
  const roomData = useData(`/game-rooms/${roomId}`); const mineData = useData('/game-rooms/me', []);
  const [inviteCode, setInviteCode] = useState(''); const [notice, setNotice] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const rooms = rowsOf(mineData.data, 'rooms'); const member = rooms.some(item => item.id === roomId); const room = roomData.data?.room || roomData.data; const host = room?.organizerUserId === user?.id;
  async function action(path, method = 'POST', body = {}) {
    setBusy(true); setError(''); setNotice('');
    try { const result = await apiRequest(path, { method, body }); setNotice(result?.inviteCode ? `New invite code: ${result.inviteCode}` : 'Room updated.'); await Promise.all([roomData.load(), mineData.load()]); }
    catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  async function openChat() {
    setBusy(true); setError('');
    try {
      const conversations = await apiRequest('/conversations');
      const conversation = conversations.find(item => item.gameRoom?.id === roomId);
      if (!conversation) throw new Error('The room chat is not available to your account. Join the room and refresh before opening its chat.');
      await apiRequest('/notifications/read-all', { method: 'POST', body: { conversationId: conversation.id } });
      navigate(`/player/chat/${conversation.id}`);
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  const closedOrFull = room && (room.status !== 'OPEN' || Number(room.memberCount) >= Number(room.capacity));
  const editable = host && room && ['OPEN', 'FULL'].includes(room.status) && new Date(room.startsAt) > new Date();
  async function closeRoom() {
    if (!await dialog.confirm({ title: 'Close this room?', message: room.bookingId ? 'The court reservation is released and everyone is removed from the game. Any paid shares are refunded by the venue.' : 'Players can no longer join, and the game is called off.', confirmLabel: 'Close room', cancelLabel: 'Keep room', tone: 'danger' })) return;
    action(`/game-rooms/${roomId}/close`);
  }
  async function leaveRoom() {
    if (!await dialog.confirm({ title: 'Leave this room?', message: 'Your seat opens up for someone else and you leave the room chat.', confirmLabel: 'Leave room', tone: 'danger' })) return;
    action(`/game-rooms/${roomId}/members/me`, 'DELETE');
  }
  return <Page title={room?.title || 'Room details'} subtitle="Membership, capacity, court reservations and invite rules come from the server." actions={<Button variant="secondary" onClick={() => Promise.all([roomData.load(), mineData.load()])}>Refresh</Button>}>
    {error && <div role="alert" className="form-message form-message-error">{error}</div>}{notice && <div role="status" className="form-message form-message-success">{notice}</div>}
    {roomData.loading ? <Card className="feature-card">Loading room…</Card> : roomData.error ? <Card className="feature-card"><h2>Private room invite</h2><p>This room may be private. Enter the invite code shared by its host to request access.</p><form className="inline-form" onSubmit={event => { event.preventDefault(); action(`/game-rooms/${roomId}/join`, 'POST', { inviteCode: inviteCode.trim() }); }}><label>Private invite code<input value={inviteCode} onChange={event => setInviteCode(event.target.value)} minLength="20" maxLength="100" required /></label><Button type="submit" disabled={busy}>{busy ? 'Joining…' : 'Join with invite code'}</Button></form></Card> : room && <Card className="feature-card"><p>{room.sport?.name} · {label(room.visibility)} · {label(room.status)}</p><h2>{room.title}</h2><p>{room.locationLabel} · {dateTime(room.startsAt)} to {dateTime(room.endsAt)}</p><p>{room.memberCount}/{room.capacity} players · {money(room.perPlayerSharePaisa)} average current share / player</p>{room.venue && <p>Venue: {room.venue.name} · {room.court?.name || 'No court reserved'}</p>}<p>Payment options: each joined player chooses their own method.</p>
      {member ? <div className="button-row">{editable && <Button variant="secondary" disabled={busy || editing} onClick={() => setEditing(true)}>Edit room</Button>}{host ? (['OPEN', 'FULL'].includes(room.status) && <Button variant="quiet" className="bk-danger" disabled={busy} onClick={closeRoom}>Close room</Button>) : <Button variant="secondary" disabled={busy} onClick={leaveRoom}>Leave room</Button>}<Button onClick={openChat} disabled={busy}>{busy ? 'Opening…' : 'Open room chat'}</Button></div> : room.visibility === 'PRIVATE' ? <form className="inline-form" onSubmit={event => { event.preventDefault(); action(`/game-rooms/${roomId}/join`, 'POST', { inviteCode: inviteCode.trim() }); }}><label>Private invite code<input value={inviteCode} onChange={event => setInviteCode(event.target.value)} minLength="20" maxLength="100" required /></label><Button type="submit" disabled={busy || closedOrFull}>{busy ? 'Joining…' : 'Join with invite code'}</Button></form> : <Button disabled={busy || closedOrFull} onClick={() => action(`/game-rooms/${roomId}/join`)}>{busy ? 'Joining…' : closedOrFull ? 'Room full or closed' : 'Join room'}</Button>}
      {editing && editable && <RoomEditor room={room} onCancel={() => setEditing(false)} onSaved={async result => { setEditing(false); setNotice(result.inviteCode ? `Room updated. It is now private: share this invite code: ${result.inviteCode}` : 'Room updated. Players in the room were notified.'); await Promise.all([roomData.load(), mineData.load()]); }} />}
      {room.visibility === 'PRIVATE' && host && <Button variant="secondary" disabled={busy} onClick={() => action(`/game-rooms/${roomId}/invite`)}>Generate or rotate invite code</Button>}
      {member && room.bookingId && <RoomMemberPayment room={room} userId={user.id} onChanged={() => Promise.all([roomData.load(), mineData.load()])} />}
      {!!room.paymentShares?.length && <section className="room-payment-plan" aria-labelledby="room-payment-title"><div className="room-payment-heading"><div><p className="account-kicker">GROUP COSTS</p><h3 id="room-payment-title">Room share plan</h3></div><div><small>Venue total</small><strong>{money(room.totalCostPaisa)}</strong></div></div><p>These shares are split across players who have joined. Each player selects a payment method for their own share.</p><div className="room-share-list">{room.paymentShares.map(share => { const player = room.members?.find(item => item.seatIndex === share.seatIndex); return <div className="room-share-row" key={share.id || share.seatIndex}><span><strong>{player?.name || 'Joined player'}</strong><small>{label(share.status)}</small></span><strong>{money(share.amountPaisa)}</strong></div>; })}</div></section>}
    </Card>}
  </Page>;
}

export function TournamentsPage() {
  const [sportId, setSportId] = useState(''); const [status, setStatus] = useState('UPCOMING');
  const sports = useData('/sports', []); const query = new URLSearchParams({ limit: '50' }); if (sportId) query.set('sportId', sportId); if (status) query.set('status', status);
  const { data, error, loading, load } = useData(`/tournaments?${query.toString()}`, []); const rows = rowsOf(data, 'tournaments');
  return <Page title="Tournaments" subtitle="Browse competitions, check live team counts and manage registrations." actions={<><Button as={Link} to="/player/leaderboards" variant="secondary">Leaderboards</Button><Button variant="secondary" onClick={load}>Refresh</Button></>}>
    <div className="feature-filter-row"><label className="feature-filter">Sport<select value={sportId} onChange={event => setSportId(event.target.value)}><option value="">All sports</option>{rowsOf(sports.data, 'sports').map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="feature-filter">Status<select value={status} onChange={event => setStatus(event.target.value)}><option value="UPCOMING">Upcoming</option><option value="ACTIVE">Active</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option><option value="">All</option></select></label></div>
    {loading ? <Card className="feature-card">Loading tournaments…</Card> : error ? <Card className="feature-card"><div role="alert" className="form-message form-message-error">{error}</div><Button onClick={load}>Try again</Button></Card> : rows.length ? <div className="feature-grid">{rows.map(item => {
      const count = Number(item.registeredTeams ?? item.participants?.length ?? 0); const remaining = Math.max(0, Number(item.maxTeams || 0) - count);
      return <Card className="feature-card" key={item.id}><p className="account-kicker">{item.sport?.name ? <SportLabel sport={item.sport} /> : 'Tournament'} · {label(item.status)}</p><h2>{item.title}</h2><p className="icon-line"><Icon name="venue" size={15} />{item.venue?.name || 'Venue'} · {dateTime(item.startsAt)}</p><p className="icon-line"><Icon name="users" size={15} />{count}/{item.maxTeams} teams · {remaining} spots left</p><p>Registration {item.registrationOpen ? 'open' : 'closed'} · {money(item.entryFeePerPlayerPaisa)} per player</p><Button as={Link} to={`/player/tournaments/${item.id}`} variant="secondary">View tournament</Button></Card>;
    })}</div> : <Card className="feature-empty feature-card"><h2>No tournaments listed</h2><p>New competitions appear when vendors create them.</p></Card>}
  </Page>;
}

function LeaderboardTable({ rows }) {
  return rows.length ? <div className="table-wrap"><table><thead><tr><th>Rank</th><th>Player / team</th><th>Sport</th><th>Wins</th><th>Points</th></tr></thead><tbody>{rows.map((row, index) => <tr key={row.id || row.userId || row.participantId || index}><td>{row.rank || index + 1}</td><td>{row.teamName || row.playerName || row.name || 'Participant'}</td><td>{row.sport || '—'}</td><td>{row.wins ?? '—'}</td><td>{row.points ?? '—'}</td></tr>)}</tbody></table></div> : <p>No standings are available yet.</p>;
}

export function LeaderboardsPage() {
  const sportsData = useData('/sports', []); const [sportId, setSportId] = useState(''); const [rows, setRows] = useState([]); const [error, setError] = useState(''); const [loading, setLoading] = useState(true);
  const load = useCallback(async () => { setLoading(true); setError(''); try { const query = new URLSearchParams({ limit: '100' }); if (sportId) query.set('sportId', sportId); const result = await apiRequest(`/leaderboards?${query}`, { auth: false }); setRows(Array.isArray(result) ? result : []); } catch (requestError) { setError(requestError.message); } finally { setLoading(false); } }, [sportId]);
  useEffect(() => { load(); }, [load]);
  return <Page title="Leaderboards" subtitle="Rankings reflect tournament results recorded by organizers." actions={<Button variant="secondary" onClick={load}>Refresh</Button>}><Card className="feature-card"><label className="feature-filter">Sport<select value={sportId} onChange={event => setSportId(event.target.value)}><option value="">All sports</option>{rowsOf(sportsData.data, 'sports').map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>{loading ? <p>Loading leaderboard…</p> : error ? <p role="alert">{error}</p> : <LeaderboardTable rows={rows} />}</Card></Page>;
}
