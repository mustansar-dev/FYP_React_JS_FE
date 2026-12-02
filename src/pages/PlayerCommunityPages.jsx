import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import WorkspaceFrame from '../components/WorkspaceFrame';
import { Button, Card } from '../components/ui';
import { apiRequest } from '../services/apiClient';

const money = paisa => `PKR ${(Number(paisa || 0) / 100).toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;
const label = value => String(value || '').replaceAll('_', ' ').replaceAll('-', ' ').toLowerCase().replace(/^\w/, character => character.toUpperCase());
const dateTime = value => value ? new Date(value).toLocaleString() : 'Time not available';
const rowsOf = (value, key) => Array.isArray(value) ? value : Array.isArray(value?.[key]) ? value[key] : [];
const errorText = error => [error?.message || 'The request could not be completed.', ...(Array.isArray(error?.details) ? error.details.map(item => `${item.field ? `${item.field}: ` : ''}${item.message}`) : [])].join(' ');
const localDateInput = () => { const now = new Date(); return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const dateInZone = timeZone => new Intl.DateTimeFormat('en-CA', { timeZone: timeZone || 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

function useData(path, fallback = null) {
  const [data, setData] = useState(fallback); const [error, setError] = useState(''); const [loading, setLoading] = useState(true);
  const load = useCallback(async () => { setLoading(true); setError(''); try { setData(await apiRequest(path)); } catch (requestError) { setError(requestError.message); } finally { setLoading(false); } }, [path]);
  useEffect(() => {
    load();
    const onFocus = () => { if (document.visibilityState === 'visible') load(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);
  return { data, setData, error, loading, load };
}

function Page({ title, kicker = 'Player community', subtitle, children, actions }) {
  return <WorkspaceFrame role="player"><section className="feature-page"><div className="feature-heading"><div><p className="account-kicker">{kicker}</p><h1>{title}</h1>{subtitle && <p className="account-subtitle">{subtitle}</p>}</div>{actions && <div className="button-row">{actions}</div>}</div>{children}</section></WorkspaceFrame>;
}

export function RoomsPage() {
  const rooms = useData('/game-rooms?limit=50', []); const mine = useData('/game-rooms/me', []);
  const [visibility, setVisibility] = useState('ALL'); const [sportFilter, setSportFilter] = useState('ALL'); const [timeFilter, setTimeFilter] = useState('ALL'); const [query, setQuery] = useState('');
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
    {rooms.error && !rowsOf(rooms.data, 'rooms').length && <Card className="feature-card"><div role="alert" className="form-message form-message-error">{rooms.error}</div><Button onClick={() => Promise.all([rooms.load(), mine.load()])}>Try again</Button></Card>}
    {mine.error && <p className="field-hint" role="status">Your joined private rooms could not be loaded. Public rooms are still available.</p>}
    <Card className="room-filter-bar"><label className="feature-filter">Search games<input value={query} onChange={event => setQuery(event.target.value)} placeholder="Game, sport, or area" /></label><label className="feature-filter">Sport<select value={sportFilter} onChange={event => setSportFilter(event.target.value)}><option value="ALL">All sports</option>{sportOptions.map(item => <option key={item}>{item}</option>)}</select></label><label className="feature-filter">Room type<select value={visibility} onChange={event => setVisibility(event.target.value)}><option value="ALL">Public and joined private</option><option value="PUBLIC">Public</option><option value="PRIVATE">Private rooms I joined</option></select></label><label className="feature-filter">When<select value={timeFilter} onChange={event => setTimeFilter(event.target.value)}><option value="ALL">Upcoming</option><option value="TODAY">Today</option><option value="WEEK">Next 7 days</option></select></label><Button type="button" variant="quiet" onClick={clearFilters}>Clear filters</Button><strong className="room-results-count">{rooms.loading || mine.loading ? 'Loading games…' : `${list.length} game${list.length === 1 ? '' : 's'}`}</strong></Card>
    {rooms.loading || mine.loading ? <Card className="feature-card">Loading games and rooms…</Card> : list.length ? <div className="feature-grid">{list.map(room => <Card className="feature-card" key={room.id}><p className="account-kicker">{room.sport?.name || 'Game room'} · {label(room.visibility)} · {label(room.status)}</p><h2>{room.title}</h2><p>{room.locationLabel} · {dateTime(room.startsAt)}</p><p>{room.memberCount}/{room.capacity} players · {money(room.perPlayerSharePaisa)} estimated share / player</p><Button as={Link} to={`/player/rooms/${room.id}`} variant="secondary">{myIds.has(room.id) ? 'Open room' : 'View and join'}</Button></Card>)}</div> : <Card className="feature-empty feature-card"><h2>No games match these filters</h2><p>Try another sport or time, or create a room for your group.</p><div className="button-row"><Button type="button" variant="secondary" onClick={clearFilters}>Clear filters</Button><Button as={Link} to="/player/rooms/new">Create a room</Button></div></Card>}
  </Page>;
}

export function CreateRoomPage() {
  const navigate = useNavigate(); const [sports, setSports] = useState([]); const [venues, setVenues] = useState([]); const [courts, setCourts] = useState([]);
  const [venueSearch, setVenueSearch] = useState('');
  const [form, setForm] = useState({ sportId: '', title: '', locationLabel: '', venueId: '', courtId: '', startsAt: '', endsAt: '', date: localDateInput(), startTime: '', capacity: '8', visibility: 'PUBLIC' });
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
      .then(result => { if (active) { setAvailability(result); if (form.startTime && !result?.slots?.some(slot => slot.startTime === form.startTime && slot.available)) setForm(current => ({ ...current, startTime: '' })); } })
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
  const estimatedSharePaisa = Number(form.capacity) > 0 ? Math.ceil(estimatedTotalPaisa / Number(form.capacity)) : 0;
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
        capacity: Number(form.capacity), visibility: form.visibility, paymentMode: 'PAY_AT_VENUE',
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
      {selectedSlot ? <div className="feature-note form-span room-cost-estimate"><strong>Transparent cost estimate</strong><span>{money(estimatedTotalPaisa)} venue total ÷ {Number(form.capacity) || '—'} planned players</span><span>Estimated organizer share: {money(estimatedSharePaisa)}</span><small>{selectedVenue?.name} · {selectedCourt?.name} · {form.date} · {selectedSlot.startTime}–{selectedSlot.endTime} ({availability?.timeZone || selectedVenue?.timeZone} local time). The backend rechecks availability and calculates exact whole-PKR shares when you create the room. All shares are due at the venue.</small></div> : <p className="feature-note form-span">Select a future available venue time to review the full court price and your organizer share. Room shares are due at the venue.</p>}
      {error && <p role="alert" className="form-message form-message-error form-span">{error}</p>}
      <div className="form-span"><Button disabled={busy || !sports.length || !selectedVenue || !selectedCourt || !selectedSlot}>{busy ? 'Reserving venue time…' : 'Reserve venue time & create room'}</Button></div>
    </form>
    {created && <div className="feature-note" role="status"><h2>Room created</h2><p>Server-calculated cost: {money(created.room.totalCostPaisa)} total · {money(created.room.perPlayerSharePaisa)} per player.</p>{created.inviteCode && <p>Private invite code (share only with invited players): <strong>{created.inviteCode}</strong></p>}<Button variant="secondary" onClick={() => navigate(`/player/rooms/${created.room.id}`)}>Open room</Button></div>}</Card>
  </Page>;
}

export function RoomDetailPage() {
  const { roomId } = useParams(); const navigate = useNavigate(); const { user } = useAuth();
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
  return <Page title={room?.title || 'Room details'} subtitle="Membership, capacity, court reservations and invite rules come from the server." actions={<Button variant="secondary" onClick={() => Promise.all([roomData.load(), mineData.load()])}>Refresh</Button>}>
    {error && <div role="alert" className="form-message form-message-error">{error}</div>}{notice && <div role="status" className="form-message form-message-success">{notice}</div>}
    {roomData.loading ? <Card className="feature-card">Loading room…</Card> : roomData.error ? <Card className="feature-card"><h2>Private room invite</h2><p>This room may be private. Enter the invite code shared by its host to request access.</p><form className="inline-form" onSubmit={event => { event.preventDefault(); action(`/game-rooms/${roomId}/join`, 'POST', { inviteCode: inviteCode.trim() }); }}><label>Private invite code<input value={inviteCode} onChange={event => setInviteCode(event.target.value)} minLength="20" maxLength="100" required /></label><Button disabled={busy}>{busy ? 'Joining…' : 'Join with invite code'}</Button></form></Card> : room && <Card className="feature-card"><p>{room.sport?.name} · {label(room.visibility)} · {label(room.status)}</p><h2>{room.title}</h2><p>{room.locationLabel} · {dateTime(room.startsAt)} to {dateTime(room.endsAt)}</p><p>{room.memberCount}/{room.capacity} players · {money(room.perPlayerSharePaisa)} per player</p>{room.venue && <p>Venue: {room.venue.name} · {room.court?.name || 'No court reserved'}</p>}<p>Payment: {label(room.paymentMode)}</p>
      {member ? <div className="button-row">{host ? <Button variant="secondary" disabled={busy} onClick={() => action(`/game-rooms/${roomId}/close`)}>Close room</Button> : <Button variant="secondary" disabled={busy} onClick={() => action(`/game-rooms/${roomId}/members/me`, 'DELETE')}>Leave room</Button>}<Button onClick={openChat} disabled={busy}>{busy ? 'Opening…' : 'Open room chat'}</Button></div> : room.visibility === 'PRIVATE' ? <form className="inline-form" onSubmit={event => { event.preventDefault(); action(`/game-rooms/${roomId}/join`, 'POST', { inviteCode: inviteCode.trim() }); }}><label>Private invite code<input value={inviteCode} onChange={event => setInviteCode(event.target.value)} minLength="20" maxLength="100" required /></label><Button disabled={busy || closedOrFull}>{busy ? 'Joining…' : 'Join with invite code'}</Button></form> : <Button disabled={busy || closedOrFull} onClick={() => action(`/game-rooms/${roomId}/join`)}>{busy ? 'Joining…' : closedOrFull ? 'Room full or closed' : 'Join room'}</Button>}
      {room.visibility === 'PRIVATE' && host && <Button variant="secondary" disabled={busy} onClick={() => action(`/game-rooms/${roomId}/invite`)}>Generate or rotate invite code</Button>}
      {!!room.paymentShares?.length && <section className="room-payment-plan" aria-labelledby="room-payment-title"><div className="room-payment-heading"><div><p className="account-kicker">GROUP COSTS</p><h3 id="room-payment-title">Room share plan</h3></div><div><small>Venue total</small><strong>{money(room.totalCostPaisa)}</strong></div></div><p>Each seat has a server-calculated share. Court-hosted room shares are due at the venue.</p><div className="room-share-list">{room.paymentShares.map(share => { const player = room.members?.find(item => item.seatIndex === share.seatIndex); return <div className="room-share-row" key={share.id || share.seatIndex}><span><strong>{player?.name || (share.userId ? 'Joined player' : `Open seat ${share.seatIndex + 1}`)}</strong><small>{label(share.status)}</small></span><strong>{money(share.amountPaisa)}</strong></div>; })}</div></section>}
    </Card>}
  </Page>;
}

export function ChatInboxPage() {
  const { data, error, loading, load } = useData('/conversations', []); const conversations = Array.isArray(data) ? data : [];
  return <Page title="Chats" subtitle="Persisted player, game-room and tournament conversations." actions={<Button variant="secondary" onClick={load}>Refresh</Button>}>
    {loading ? <Card className="feature-card">Loading conversations…</Card> : error ? <Card className="feature-card"><div role="alert" className="form-message form-message-error">{error}</div><Button onClick={load}>Try again</Button></Card> : conversations.length ? <div className="feature-list">{conversations.map(item => {
      const kind = String(item.kind || '').toUpperCase(); const group = kind === 'GAME_ROOM' || kind === 'TOURNAMENT';
      const title = group ? item.title : item.members?.find(member => member.id !== item.playerUserId)?.name || item.playerName || item.title;
      const preview = item.lastMessage ? `${item.lastMessage.senderName || 'Member'}: ${item.lastMessage.body}` : group ? `You are added to ${item.title} ${kind === 'GAME_ROOM' ? 'game room' : 'tournament chat'}` : 'Start a conversation';
      return <Card className="feature-card booking-row" key={item.id}><div><p className="account-kicker">{group ? '♧ Group chat' : '◉ Direct chat'} · {item.venueName || label(kind)}</p><h2>{title}</h2><p>{preview}</p></div><div className="booking-row-side">{item.unreadCount > 0 && <span className="status-pill">{item.unreadCount} unread</span>}<Button as={Link} to={`/player/chat/${item.id}`} variant="secondary">Open chat</Button></div></Card>;
    })}</div> : <Card className="feature-empty feature-card"><h2>No conversations yet</h2><p>Starting a venue conversation or joining a room or tournament adds a persisted chat.</p><Button as={Link} to="/player/venues" variant="secondary">Find a venue</Button></Card>}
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
      return <Card className="feature-card" key={item.id}><p className="account-kicker">{item.sport?.name || 'Tournament'} · {label(item.status)}</p><h2>{item.title}</h2><p>{item.venue?.name || 'Venue'} · {dateTime(item.startsAt)}</p><p>{count}/{item.maxTeams} teams · {remaining} spots left</p><p>Registration {item.registrationOpen ? 'open' : 'closed'} · {money(item.entryFeePerPlayerPaisa)} per player</p><Button as={Link} to={`/player/tournaments/${item.id}`} variant="secondary">View tournament</Button></Card>;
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
