import { lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Link, Route, Routes, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import WorkspaceFrame from '../components/WorkspaceFrame';
import Icon, { sportIcon } from '../components/Icon';
import { Button, Card, Field } from '../components/ui';
import { apiRequest } from '../services/apiClient';
import { useAppearance } from '../auth/AppearanceContext';
import UserAvatar from '../components/UserAvatar';
import { uploadAvatar } from '../services/uploads';
import { useDialog } from '../components/Dialog';
import NotFound from '../components/NotFound';
import { useRealtime } from '../realtime/RealtimeContext';
const PlayerDiscoveryPage = lazy(() => import('./PlayerDiscoveryPages').then(module => ({ default: module.PlayerDiscoveryPage })));
const VenueMapPage = lazy(() => import('./PlayerDiscoveryPages').then(module => ({ default: module.VenueMapPage })));
const VenueDetailPage = lazy(() => import('./PlayerDiscoveryPages').then(module => ({ default: module.VenueDetailPage })));
const PlayerBookingsPage = lazy(() => import('./PlayerBookingPages').then(module => ({ default: module.PlayerBookingsPage })));
const CreateRoomPage = lazy(() => import('./PlayerCommunityPages').then(module => ({ default: module.CreateRoomPage })));
const LeaderboardsPage = lazy(() => import('./PlayerCommunityPages').then(module => ({ default: module.LeaderboardsPage })));
const RoomDetailPage = lazy(() => import('./PlayerCommunityPages').then(module => ({ default: module.RoomDetailPage })));
const RoomsPage = lazy(() => import('./PlayerCommunityPages').then(module => ({ default: module.RoomsPage })));
const TournamentsPage = lazy(() => import('./PlayerCommunityPages').then(module => ({ default: module.TournamentsPage })));
const PlayerTournamentDetailPage = lazy(() => import('./PlayerTournamentDetailPage'));
const ActivityPage = lazy(() => import('./ActivityPages').then(module => ({ default: module.ActivityPage })));
const ChatsPage = lazy(() => import('./ChatPages').then(module => ({ default: module.ChatsPage })));
const VendorDashboardPage = lazy(() => import('./vendor/DashboardPage').then(module => ({ default: module.VendorDashboardPage })));
const VendorVenuesPage = lazy(() => import('./vendor/VenuePages').then(module => ({ default: module.VendorVenuesPage })));
const VendorVenueEditorPage = lazy(() => import('./vendor/VenuePages').then(module => ({ default: module.VendorVenueEditorPage })));
const VendorAddonsPage = lazy(() => import('./vendor/AddonPages').then(module => ({ default: module.VendorAddonsPage })));
const VendorAvailabilityPage = lazy(() => import('./vendor/AvailabilityPage').then(module => ({ default: module.VendorAvailabilityPage })));
const VendorWalkInPage = lazy(() => import('./vendor/WalkInPage').then(module => ({ default: module.VendorWalkInPage })));
const VendorBookingsPage = lazy(() => import('./vendor/BookingPages').then(module => ({ default: module.VendorBookingsPage })));
const VendorPaymentInstructionsPage = lazy(() => import('./vendor/PaymentInstructionsPage').then(module => ({ default: module.VendorPaymentInstructionsPage })));
const VendorReviewsPage = lazy(() => import('./vendor/ReviewPage').then(module => ({ default: module.VendorReviewsPage })));
const VendorAnalyticsPage = lazy(() => import('./vendor/AnalyticsPage').then(module => ({ default: module.VendorAnalyticsPage })));
const VendorTournamentsPage = lazy(() => import('./vendor/TournamentPages').then(module => ({ default: module.VendorTournamentsPage })));
const VendorTournamentCreatePage = lazy(() => import('./vendor/TournamentPages').then(module => ({ default: module.VendorTournamentCreatePage })));
const VendorTournamentDetailPage = lazy(() => import('./vendor/TournamentPages').then(module => ({ default: module.VendorTournamentDetailPage })));
const VendorRefundsPage = lazy(() => import('./vendor/RefundsPage').then(module => ({ default: module.VendorRefundsPage })));
const VendorLeaderboardsPage = lazy(() => import('./vendor/TournamentPages').then(module => ({ default: module.VendorLeaderboardsPage })));

function sportCodes(user) {
  if (!Array.isArray(user?.preferredSports)) return [];
  return user.preferredSports.map(item => item?.sport?.code || item?.code).filter(Boolean);
}

function AppearanceSettings() {
  const { mode, setMode, saving, error } = useAppearance();
  return <Card as="section" className="account-card appearance-card" aria-labelledby="appearance-title">
    <div><h2 id="appearance-title">Appearance</h2><p>{saving ? 'Saving your theme…' : 'Saved to your account, so it follows you on every browser and the mobile app.'}</p>{error && <p className="form-message form-message-error" role="alert">{error}</p>}</div>
    <div className="appearance-options" role="group" aria-label="Appearance theme">
      <button type="button" className={mode === 'light' ? 'selected' : ''} aria-pressed={mode === 'light'} onClick={() => setMode('light')}><Icon name="sun" size={18} /> Light</button>
      <button type="button" className={mode === 'dark' ? 'selected' : ''} aria-pressed={mode === 'dark'} onClick={() => setMode('dark')}><Icon name="moon" size={18} /> Dark</button>
    </div>
  </Card>;
}

function NotificationSettings() {
  const { desktop, enableDesktopNotifications, disableDesktopNotifications } = useRealtime();
  const [message, setMessage] = useState('');
  async function turnOn() {
    const result = await enableDesktopNotifications();
    setMessage(result === 'granted' ? 'Desktop notifications are on.' : result === 'denied' ? 'Your browser blocked notifications. Allow them for this site in the browser’s site settings, then try again.' : '');
  }
  return <Card as="section" className="account-card appearance-card" aria-labelledby="notify-title">
    <div><h2 id="notify-title">Desktop notifications</h2><p>{!desktop.supported ? 'This browser does not support desktop notifications.' : desktop.enabled ? 'On — new messages and updates pop up even when PlaySpot is in another tab.' : desktop.permission === 'denied' ? 'Blocked in your browser settings for this site.' : 'Off — you will still see unread badges in the menu and the tab title.'}</p>{message && <p className="form-hint" role="status">{message}</p>}</div>
    {desktop.supported && <div className="appearance-options" role="group" aria-label="Desktop notifications">
      <button type="button" className={desktop.enabled ? 'selected' : ''} aria-pressed={desktop.enabled} onClick={turnOn}><Icon name="bell" size={18} /> On</button>
      <button type="button" className={!desktop.enabled ? 'selected' : ''} aria-pressed={!desktop.enabled} onClick={() => { disableDesktopNotifications(); setMessage(''); }}><Icon name="bellOff" size={18} /> Off</button>
    </div>}
  </Card>;
}

function ProfilePhoto({ user, onUpdated }) {
  const inputRef = useRef(null);
  const dialog = useDialog();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const pick = () => inputRef.current?.click();
  async function change(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy('upload'); setError('');
    try { onUpdated(await uploadAvatar(file)); }
    catch (requestError) { setError(requestError.message); }
    finally { setBusy(''); }
  }
  async function remove() {
    if (!await dialog.confirm({ title: 'Remove your profile photo?', message: 'People will see your initials instead.', confirmLabel: 'Remove photo', tone: 'danger' })) return;
    setBusy('remove'); setError('');
    try { onUpdated(await apiRequest('/users/me/avatar', { method: 'DELETE' })); }
    catch (requestError) { setError(requestError.message); }
    finally { setBusy(''); }
  }
  return <div className="profile-photo">
    <button type="button" className="profile-photo-button" onClick={pick} disabled={Boolean(busy)} aria-label="Change profile photo">
      <UserAvatar person={user} size={96} />
      <span className="profile-photo-badge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></span>
    </button>
    <div className="profile-photo-actions">
      <div className="button-row"><Button type="button" variant="secondary" onClick={pick} disabled={Boolean(busy)}>{busy === 'upload' ? 'Uploading…' : user?.avatarPath ? 'Change photo' : 'Add a photo'}</Button>{user?.avatarPath && <Button type="button" variant="quiet" onClick={remove} disabled={Boolean(busy)}>{busy === 'remove' ? 'Removing…' : 'Remove photo'}</Button>}</div>
      <small>JPG, PNG or WebP. It is cropped to a square before it is saved.</small>
      {error && <p className="form-message form-message-error" role="alert">{error}</p>}
    </div>
    <input ref={inputRef} type="file" accept="image/*" hidden onChange={change} />
  </div>;
}

export function AccountProfile() {
  const { user, role, updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const [sports, setSports] = useState([]);
  const [form, setForm] = useState({ name: '', phone: '', businessName: '', contactPhone: '', preferredSports: [] });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    const userRequest = apiRequest('/users/me');
    const profileRequest = role === 'vendor' ? apiRequest('/vendors/me') : Promise.resolve(null);
    const sportsRequest = role === 'player' ? apiRequest('/sports', { auth: false }).catch(() => []) : Promise.resolve([]);
    Promise.all([userRequest, profileRequest, sportsRequest]).then(([currentUser, vendorProfile, catalog]) => {
      if (!active) return;
      setForm({
        name: currentUser.name || '', phone: currentUser.phone || '',
        businessName: vendorProfile?.businessName || '', contactPhone: vendorProfile?.contactPhone || '',
        preferredSports: sportCodes(currentUser),
      });
      setSports(Array.isArray(catalog) ? catalog : []);
      updateUser(currentUser);
    }).catch(requestError => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.id, role, updateUser]);

  function setField(key, value) { setForm(current => ({ ...current, [key]: value })); setSuccess(''); }
  function toggleSport(code) { setForm(current => ({ ...current, preferredSports: current.preferredSports.includes(code) ? current.preferredSports.filter(item => item !== code) : [...current.preferredSports, code] })); }

  async function save(event) {
    event.preventDefault(); setSaving(true); setError(''); setSuccess('');
    if (!form.name.trim()) { setError('Enter your name.'); setSaving(false); return; }
    if (role === 'vendor' && !form.businessName.trim()) { setError('Enter your business name.'); setSaving(false); return; }
    if (role === 'vendor' && form.contactPhone.replace(/\D/g, '').length < 7) { setError('Enter a business contact phone with at least 7 digits.'); setSaving(false); return; }
    try {
      const body = { name: form.name.trim(), phone: form.phone.trim() || null };
      if (role === 'player' && sports.length > 0) body.preferredSports = form.preferredSports;
      const updatedUser = await apiRequest('/users/me', { method: 'PATCH', body });
      updateUser(updatedUser);
      if (role === 'vendor') {
        await apiRequest('/vendors/me', { method: 'PATCH', body: { businessName: form.businessName.trim(), contactPhone: form.contactPhone.trim() } });
      }
      setSuccess('Your profile changes were saved.');
    } catch (requestError) { setError(requestError.message); }
    finally { setSaving(false); }
  }

  async function signOut() {
    const warning = await logout();
    navigate('/', { replace: true, state: warning ? { notice: warning } : null });
  }

  return <WorkspaceFrame role={role}>
    <section className="account-content profile-content">
      <p className="account-kicker">Your account</p><h1>{role === 'vendor' ? 'Provider profile' : 'Player profile'}</h1>
      <Card as="section" className="account-card profile-hero">
        <ProfilePhoto user={user} onUpdated={updateUser} />
        <div className="profile-hero-copy"><h2>{user.name}</h2><p>{user.email}</p><span className="status-pill">{role === 'vendor' ? 'Venue provider account' : 'Player account'}</span></div>
      </Card>
      <Card as="section" className="account-card" aria-labelledby="profile-details-title">
        <h2 id="profile-details-title" className="profile-section-title">Profile details</h2>
        {loading ? <p className="loading-inline" aria-live="polite">Loading profile…</p> : error && !form.name ? <div className="form-message form-message-error" role="alert">{error} <button type="button" className="text-button" onClick={() => window.location.reload()}>Try again</button></div> : (
          <form className="account-form" onSubmit={save} noValidate>
            {error && <div className="form-message form-message-error" role="alert">{error}</div>}
            {success && <div className="form-message form-message-success" role="status">{success}</div>}
            <p className="profile-email"><strong>{user.email}</strong><span>Account email is managed by PlaySpot.</span></p>
            <Field id="profile-name" label="Full name" type="text" required maxLength={120} value={form.name} onChange={event => setField('name', event.target.value)} />
            <Field id="profile-phone" label="Phone number" type="tel" hint="Leave blank to remove your phone number." value={form.phone} onChange={event => setField('phone', event.target.value)} />
            {role === 'player' ? <fieldset className="sports-fieldset"><legend>Sports preferences</legend>{sports.length ? <div className="sport-options">{sports.map(sport => <button key={sport.id} type="button" className={`sport-option${form.preferredSports.includes(sport.code) ? ' selected' : ''}`} aria-pressed={form.preferredSports.includes(sport.code)} onClick={() => toggleSport(sport.code)}>{sport.name}</button>)}</div> : <p className="field-hint">The sports catalog could not be loaded. You can update your name and phone now; preferences can be retried later.</p>}</fieldset> : <><Field id="profile-business" label="Business name" type="text" required maxLength={160} value={form.businessName} onChange={event => setField('businessName', event.target.value)} /><Field id="profile-contact" label="Business contact phone" type="tel" required value={form.contactPhone} onChange={event => setField('contactPhone', event.target.value)} /></>}
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Button>
          </form>
        )}
      </Card>
      <AppearanceSettings />
      <NotificationSettings />
      <Card as="section" className="account-card settings-profile-link"><div><h2>Sign out</h2><p>Sign out of PlaySpot in this browser, including its other tabs.</p></div><Button type="button" variant="secondary" onClick={signOut}>Log out</Button></Card>
    </section>
  </WorkspaceFrame>;
}

const sportGlyph = (name, size = 30) => <Icon name={sportIcon(name)} size={size} strokeWidth={1.7} />;

function PlayerHomePage() {
  const { user } = useAuth();
  const [sports, setSports] = useState([]); const [venues, setVenues] = useState([]); const [booking, setBooking] = useState(null);
  const [errors, setErrors] = useState({}); const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    const results = await Promise.allSettled([apiRequest('/sports', { auth: false }), apiRequest('/venues?sort=rating&limit=4', { auth: false }), apiRequest('/bookings/me?limit=50')]);
    const nextErrors = {};
    if (results[0].status === 'fulfilled') setSports(Array.isArray(results[0].value) ? results[0].value : []); else nextErrors.sports = results[0].reason.message;
    if (results[1].status === 'fulfilled') setVenues(Array.isArray(results[1].value) ? results[1].value.slice(0, 4) : []); else nextErrors.venues = results[1].reason.message;
    if (results[2].status === 'fulfilled') {
      const rows = Array.isArray(results[2].value) ? results[2].value : results[2].value?.bookings || [];
      const upcoming = rows.filter(item => ['PENDING_PAYMENT', 'CONFIRMED'].includes(item.status) && new Date(item.startsAt || item.startAt) >= new Date()).sort((a, b) => new Date(a.startsAt || a.startAt) - new Date(b.startsAt || b.startAt));
      setBooking(upcoming[0] || null);
    } else nextErrors.bookings = results[2].reason.message;
    setErrors(nextErrors); setLoading(false);
  }, []);
  useEffect(() => { load(); const onFocus = () => { if (document.visibilityState === 'visible') load(); }; window.addEventListener('focus', onFocus); return () => window.removeEventListener('focus', onFocus); }, [load]);
  return <WorkspaceFrame role="player"><section className="player-home">
    <header className="player-home-hero"><div><p className="account-kicker">YOUR NEXT GAME STARTS HERE</p><h1>Ready to play, {user?.name?.split(' ')[0] || 'player'}?</h1><p>Find a nearby venue, book a court, and get your game going.</p><Button as={Link} to="/player/venues"><Icon name="compass" size={18} />Find a venue</Button></div><span className="player-hero-ball" aria-hidden="true"><Icon name="football" size={150} strokeWidth={1.2} /></span></header>
    <section className="player-home-section"><div className="player-section-heading"><div><p className="account-kicker">PICK YOUR GAME</p><h2>What do you want to play?</h2></div><Link to="/player/venues">All venues <Icon name="arrowRight" size={15} /></Link></div>
      {errors.sports && <p className="player-inline-error" role="status">Sports are temporarily unavailable.</p>}
      <div className="player-sport-grid">{sports.slice(0, 6).map((sport, index) => <Link className={`player-sport-card tone-${index % 4}`} key={sport.id || sport.code} to={`/player/venues?sport=${encodeURIComponent(sport.code || sport.name)}`}><span aria-hidden="true">{sportGlyph(sport.name)}</span><strong>{sport.name}</strong><small>Explore venues</small></Link>)}</div>
    </section>
    <section className="player-home-section"><div className="player-section-heading"><div><p className="account-kicker">TOP RATED VENUES</p><h2>Popular venues</h2></div><Link to="/player/venues">Explore all <Icon name="arrowRight" size={15} /></Link></div>
      {errors.venues ? <Card className="player-home-card"><p className="player-inline-error" role="status">Could not load popular venues right now.</p><Button variant="secondary" onClick={load}>Try again</Button></Card> : venues.length ? <div className="player-venue-grid">{venues.map(venue => <Card className="player-venue-card" key={venue.id}><div className="player-venue-image" aria-hidden="true">{venue.media?.[0]?.url ? <img src={venue.media[0].url} alt="" /> : <span>{sportGlyph(venue.sports?.[0]?.name || venue.sports?.[0], 40)}</span>}</div><div className="player-venue-copy"><span className="player-venue-rating"><Icon name="star" size={14} /> {Number(venue.ratingAverage || 0).toFixed(1)} <small>({venue.ratingCount || 0})</small></span><h3>{venue.name}</h3><p className="icon-line"><Icon name="mapPin" size={14} />{venue.city || venue.address || 'Sports venue'}</p><Button as={Link} to={`/player/venues/${venue.id}`} variant="secondary">View venue</Button></div></Card>)}</div> : <Card className="player-home-card">{loading ? 'Finding popular venues…' : <>No venues to show yet. <Link to="/player/venues">Browse venues</Link></>}</Card>}
    </section>
    <div className="player-home-bottom-grid"><section className="player-home-section"><div className="player-section-heading"><div><p className="account-kicker">YOUR NEXT SESSION</p><h2>Upcoming booking</h2></div><Link to="/player/bookings">My bookings <Icon name="arrowRight" size={15} /></Link></div>{errors.bookings ? <Card className="player-home-card"><p className="player-inline-error" role="status">Your bookings could not be loaded.</p></Card> : booking ? <Card className="player-booking-card"><span className="player-booking-mark" aria-hidden="true"><Icon name="calendarCheck" size={22} /></span><div><strong>{booking.venue?.name || booking.venueName || 'Court booking'}</strong><p>{new Date(booking.startsAt || booking.startAt).toLocaleString()} · {booking.court?.name || booking.courtName || 'Court'}</p><small>{booking.status.replaceAll('_', ' ')}</small></div><Button as={Link} to={`/player/bookings/${booking.id}`} variant="secondary">Details</Button></Card> : <Card className="player-home-card">{loading ? 'Loading your bookings…' : <>No upcoming sessions yet. <Link to="/player/venues">Book your first court</Link></>}</Card>}</section>
      <section className="player-home-section"><div className="player-section-heading"><div><p className="account-kicker">PLAY TOGETHER</p><h2>Join the community</h2></div></div><div className="player-community-links"><Link to="/player/rooms"><span aria-hidden="true"><Icon name="users" size={22} /></span><div><strong>Games &amp; rooms</strong><small>Find players or host a game</small></div><Icon name="chevronRight" size={18} /></Link><Link to="/player/tournaments"><span aria-hidden="true"><Icon name="trophy" size={22} /></span><div><strong>Tournaments</strong><small>Compete and climb the board</small></div><Icon name="chevronRight" size={18} /></Link></div></section></div>
    <div className="player-home-links"><Link to="/player/chat"><Icon name="chat" size={16} />Your chats</Link><Link to="/player/notifications"><Icon name="bell" size={16} />Your updates</Link><Link to="/profile"><Icon name="user" size={16} />Profile &amp; appearance</Link></div>
  </section></WorkspaceFrame>;
}

export function PlayerWorkspace() {
  return <Routes><Route index element={<PlayerHomePage />} /><Route path="venues" element={<PlayerDiscoveryPage />} /><Route path="map" element={<VenueMapPage />} /><Route path="venues/:venueId" element={<VenueDetailPage />} /><Route path="bookings" element={<PlayerBookingsPage />} /><Route path="bookings/tournament/:tournamentId" element={<PlayerBookingsPage />} /><Route path="bookings/:bookingId" element={<PlayerBookingsPage />} /><Route path="rooms" element={<RoomsPage />} /><Route path="rooms/new" element={<CreateRoomPage />} /><Route path="rooms/:roomId" element={<RoomDetailPage />} /><Route path="notifications" element={<ActivityPage role="player" />} /><Route path="chat" element={<ChatsPage role="player" />} /><Route path="chat/:conversationId" element={<ChatsPage role="player" />} /><Route path="tournaments" element={<TournamentsPage />} /><Route path="tournaments/:tournamentId" element={<PlayerTournamentDetailPage />} /><Route path="leaderboards" element={<LeaderboardsPage />} /><Route path="*" element={<NotFound role="player" />} /></Routes>;
}

export function VendorWorkspace() {
  return <Routes>
    <Route index element={<VendorDashboardPage />} />
    <Route path="venues" element={<VendorVenuesPage />} />
    <Route path="venues/:venueId" element={<VendorVenueEditorPage />} />
    <Route path="add-ons" element={<VendorAddonsPage />} />
    <Route path="availability" element={<VendorAvailabilityPage />} />
    <Route path="bookings" element={<VendorBookingsPage />} />
    <Route path="bookings/new" element={<VendorWalkInPage />} />
    <Route path="bookings/:bookingId" element={<VendorBookingsPage />} />
    <Route path="payment-instructions" element={<VendorPaymentInstructionsPage />} />
    <Route path="reviews" element={<VendorReviewsPage />} />
    <Route path="analytics" element={<VendorAnalyticsPage />} />
    <Route path="tournaments" element={<VendorTournamentsPage />} />
    <Route path="tournaments/new" element={<VendorTournamentCreatePage />} />
    <Route path="tournaments/:tournamentId" element={<VendorTournamentDetailPage />} />
    <Route path="leaderboards" element={<VendorLeaderboardsPage />} />
    <Route path="notifications" element={<ActivityPage role="vendor" />} />
    <Route path="chat" element={<ChatsPage role="vendor" />} />
    <Route path="chat/:conversationId" element={<ChatsPage role="vendor" />} />
    <Route path="refunds" element={<VendorRefundsPage />} />
    <Route path="*" element={<NotFound role="vendor" />} />
  </Routes>;
}

