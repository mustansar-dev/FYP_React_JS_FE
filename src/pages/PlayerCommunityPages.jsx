import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import WorkspaceFrame from '../components/WorkspaceFrame';
import { Button, Card } from '../components/ui';
import { apiRequest } from '../services/apiClient';

const money = paisa => `PKR ${(Number(paisa || 0) / 100).toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;
const label = value => String(value || '').replaceAll('_', ' ').toLowerCase().replace(/^\w/, character => character.toUpperCase());
const dateTime = value => value ? new Date(value).toLocaleString() : 'Time not available';
const rowsOf = (value, key) => Array.isArray(value) ? value : Array.isArray(value?.[key]) ? value[key] : [];
const errorText = error => [error?.message || 'The request could not be completed.', ...(Array.isArray(error?.details) ? error.details.map(item => `${item.field ? `${item.field}: ` : ''}${item.message}`) : [])].join(' ');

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
  const list = rowsOf(rooms.data, 'rooms'); const myIds = new Set(rowsOf(mine.data, 'rooms').map(item => item.id));
  return <Page title="Games & rooms" subtitle="Find a match, join a room, or organize a game." actions={<><Button as={Link} to="/player/rooms/new">Create a room</Button><Button variant="secondary" onClick={() => Promise.all([rooms.load(), mine.load()])}>Refresh</Button></>}>
    {rooms.loading ? <Card className="feature-card">Loading public rooms…</Card> : rooms.error ? <Card className="feature-card"><div role="alert" className="form-message form-message-error">{rooms.error}</div><Button onClick={rooms.load}>Try again</Button></Card> : list.length ? <div className="feature-grid">{list.map(room => <Card className="feature-card" key={room.id}><p className="account-kicker">{room.sport?.name || 'Game room'} · {label(room.visibility)}</p><h2>{room.title}</h2><p>{room.locationLabel} · {dateTime(room.startsAt)}</p><p>{room.memberCount}/{room.capacity} players · {money(room.perPlayerSharePaisa)} estimated share</p><Button as={Link} to={`/player/rooms/${room.id}`} variant="secondary">{myIds.has(room.id) ? 'Open room' : 'View and join'}</Button></Card>)}</div> : <Card className="feature-empty feature-card"><h2>No public rooms open</h2><p>Check back later or create a new game.</p></Card>}
  </Page>;
}

export function CreateRoomPage() {
  const navigate = useNavigate(); const [sports, setSports] = useState([]); const [venues, setVenues] = useState([]); const [courts, setCourts] = useState([]);
  const [form, setForm] = useState({ sportId: '', title: '', locationLabel: '', venueId: '', courtId: '', startsAt: '', endsAt: '', capacity: '4', visibility: 'PUBLIC' });
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [created, setCreated] = useState(null);
  useEffect(() => {
    let active = true;
    Promise.all([apiRequest('/sports', { auth: false }), apiRequest('/venues?limit=50', { auth: false })]).then(([sportRows, venueRows]) => {
      if (!active) return; setSports(Array.isArray(sportRows) ? sportRows : []); setVenues(rowsOf(venueRows, 'venues'));
      if (sportRows?.[0]) setForm(current => ({ ...current, sportId: sportRows[0].id }));
    }).catch(requestError => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let active = true;
    if (!form.venueId) { setCourts([]); return () => { active = false; }; }
    apiRequest(`/venues/${form.venueId}/courts`, { auth: false }).then(result => { if (active) setCourts(rowsOf(result, 'courts')); }).catch(requestError => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, [form.venueId]);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const result = await apiRequest('/game-rooms', { method: 'POST', body: {
        sportId: form.sportId, title: form.title.trim(), locationLabel: form.locationLabel.trim(),
        startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString(),
        capacity: Number(form.capacity), visibility: form.visibility, paymentMode: 'PAY_AT_VENUE',
        ...(form.venueId ? { venueId: form.venueId } : {}), ...(form.courtId ? { courtId: form.courtId } : {}),
      } });
      const room = result.room || result;
      if (!room.id) throw new Error('The server did not return the new room ID. Refresh your rooms before retrying.');
      setCreated({ ...result, room });
    } catch (requestError) { setError(errorText(requestError)); }
    finally { setBusy(false); }
  }
  const sportName = sports.find(item => item.id === form.sportId)?.name;
  const matchingCourts = courts.filter(court => court.sport?.toLowerCase() === sportName?.toLowerCase() && court.isActive !== false);
  return <Page title="Create a game room" subtitle="Reserve a published venue court or set another meeting place. Room and court availability are checked by the backend." actions={<Button as={Link} to="/player/rooms" variant="secondary">Back to rooms</Button>}>
    <Card className="feature-card"><form className="feature-form" onSubmit={submit}>
      <label>Sport<select required value={form.sportId} onChange={event => setForm(current => ({ ...current, sportId: event.target.value, courtId: '' }))}><option value="">Select a sport</option>{sports.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>Room title<input required minLength="2" maxLength="160" value={form.title} onChange={event => setForm(current => ({ ...current, title: event.target.value }))} /></label>
      <label>Meeting location<input required minLength="2" maxLength="255" value={form.locationLabel} onChange={event => setForm(current => ({ ...current, locationLabel: event.target.value }))} /></label>
      <label>Venue (optional)<select value={form.venueId} onChange={event => setForm(current => ({ ...current, venueId: event.target.value, courtId: '' }))}><option value="">No venue reservation</option>{venues.map(item => <option key={item.id} value={item.id}>{item.name} · {item.city}</option>)}</select></label>
      {form.venueId && <label>Court reservation (optional)<select value={form.courtId} onChange={event => setForm(current => ({ ...current, courtId: event.target.value }))}><option value="">Meet at venue without reserving a court</option>{matchingCourts.map(item => <option key={item.id} value={item.id}>{item.name} · {money(Number(item.hourlyPricePKR) * 100)}/hour</option>)}</select></label>}
      <label>Starts<input required type="datetime-local" min={new Date().toISOString().slice(0, 16)} value={form.startsAt} onChange={event => setForm(current => ({ ...current, startsAt: event.target.value }))} /></label>
      <label>Ends<input required type="datetime-local" min={form.startsAt || undefined} value={form.endsAt} onChange={event => setForm(current => ({ ...current, endsAt: event.target.value }))} /></label>
      <label>Player capacity<input required type="number" min="2" max="50" value={form.capacity} onChange={event => setForm(current => ({ ...current, capacity: event.target.value }))} /></label>
      <label>Visibility<select value={form.visibility} onChange={event => setForm(current => ({ ...current, visibility: event.target.value }))}><option value="PUBLIC">Public</option><option value="PRIVATE">Private (invite code)</option></select></label>
      <p className="feature-note form-span">Court-hosted room shares are due at the venue. A room without a court reservation has no court charge. Online and bank-transfer booking checkout are not available for room creation.</p>
      {error && <p role="alert" className="form-message form-message-error form-span">{error}</p>}
      <div className="form-span"><Button disabled={busy || !sports.length}>{busy ? 'Creating room…' : 'Create room'}</Button></div>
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
