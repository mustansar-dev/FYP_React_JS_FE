import { lazy, useCallback, useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import WorkspaceFrame from '../components/WorkspaceFrame';
import { Button, Card, Field } from '../components/ui';
import { apiRequest } from '../services/apiClient';
import { useAppearance } from '../auth/AppearanceContext';
const PlayerDiscoveryPage = lazy(() => import('./PlayerDiscoveryPages').then(module => ({ default: module.PlayerDiscoveryPage })));
const VenueMapPage = lazy(() => import('./PlayerDiscoveryPages').then(module => ({ default: module.VenueMapPage })));
const VenueDetailPage = lazy(() => import('./PlayerDiscoveryPages').then(module => ({ default: module.VenueDetailPage })));
const PlayerBookingsPage = lazy(() => import('./PlayerBookingPages').then(module => ({ default: module.PlayerBookingsPage })));
const PlayerBookingDetailPage = lazy(() => import('./PlayerBookingPages').then(module => ({ default: module.PlayerBookingDetailPage })));
const ChatInboxPage = lazy(() => import('./PlayerCommunityPages').then(module => ({ default: module.ChatInboxPage })));
const CreateRoomPage = lazy(() => import('./PlayerCommunityPages').then(module => ({ default: module.CreateRoomPage })));
const LeaderboardsPage = lazy(() => import('./PlayerCommunityPages').then(module => ({ default: module.LeaderboardsPage })));
const RoomDetailPage = lazy(() => import('./PlayerCommunityPages').then(module => ({ default: module.RoomDetailPage })));
const RoomsPage = lazy(() => import('./PlayerCommunityPages').then(module => ({ default: module.RoomsPage })));
const TournamentsPage = lazy(() => import('./PlayerCommunityPages').then(module => ({ default: module.TournamentsPage })));
const PlayerTournamentDetailPage = lazy(() => import('./PlayerTournamentDetailPage'));
const ActivityPage = lazy(() => import('./ActivityPages').then(module => ({ default: module.ActivityPage })));
const ConversationPage = lazy(() => import('./ActivityPages').then(module => ({ default: module.ConversationPage })));
const VendorDashboardPage = lazy(() => import('./vendor/DashboardPage').then(module => ({ default: module.VendorDashboardPage })));
const VendorVenuesPage = lazy(() => import('./vendor/VenuePages').then(module => ({ default: module.VendorVenuesPage })));
const VendorVenueEditorPage = lazy(() => import('./vendor/VenuePages').then(module => ({ default: module.VendorVenueEditorPage })));
const VendorAddonsPage = lazy(() => import('./vendor/AddonPages').then(module => ({ default: module.VendorAddonsPage })));
const VendorAvailabilityPage = lazy(() => import('./vendor/AvailabilityPage').then(module => ({ default: module.VendorAvailabilityPage })));
const VendorWalkInPage = lazy(() => import('./vendor/WalkInPage').then(module => ({ default: module.VendorWalkInPage })));
const VendorBookingsPage = lazy(() => import('./vendor/BookingPages').then(module => ({ default: module.VendorBookingsPage })));
const VendorBookingDetailPage = lazy(() => import('./vendor/BookingPages').then(module => ({ default: module.VendorBookingDetailPage })));
const VendorPaymentInstructionsPage = lazy(() => import('./vendor/PaymentInstructionsPage').then(module => ({ default: module.VendorPaymentInstructionsPage })));
const VendorReviewsPage = lazy(() => import('./vendor/ReviewPage').then(module => ({ default: module.VendorReviewsPage })));
const VendorAnalyticsPage = lazy(() => import('./vendor/AnalyticsPage').then(module => ({ default: module.VendorAnalyticsPage })));
const VendorTournamentsPage = lazy(() => import('./vendor/TournamentPages').then(module => ({ default: module.VendorTournamentsPage })));
const VendorTournamentCreatePage = lazy(() => import('./vendor/TournamentPages').then(module => ({ default: module.VendorTournamentCreatePage })));
const VendorTournamentDetailPage = lazy(() => import('./vendor/TournamentPages').then(module => ({ default: module.VendorTournamentDetailPage })));
const VendorLeaderboardsPage = lazy(() => import('./vendor/TournamentPages').then(module => ({ default: module.VendorLeaderboardsPage })));

function sportCodes(user) {
  if (!Array.isArray(user?.preferredSports)) return [];
  return user.preferredSports.map(item => item?.sport?.code || item?.code).filter(Boolean);
}

export function AccountProfile() {
  const { user, role, updateUser } = useAuth();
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

  return <WorkspaceFrame role={role}>
    <section className="account-content profile-content">
      <p className="account-kicker">Account settings</p><h1>{role === 'vendor' ? 'Provider profile' : 'Player profile'}</h1>
      <p className="account-subtitle">{user.name} · {role === 'vendor' ? 'Venue provider account' : 'Player account'}</p>
      <Card as="section" className="account-card">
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
    </section>
  </WorkspaceFrame>;
}

export function AccountSettings() {
  const { mode, setMode } = useAppearance();
  const { role } = useAuth();
  return <WorkspaceFrame role={role}><section className="account-content settings-content">
    <p className="account-kicker">Make PlaySpot yours</p><h1>Appearance</h1>
    <p className="account-subtitle">Choose the display style for this browser. Your choice is saved on this device.</p>
    <Card className="account-card appearance-card"><div><h2>Theme</h2><p>Switch between the light and dark appearance.</p></div>
      <div className="appearance-options" role="group" aria-label="Appearance theme">
        <button type="button" className={mode === 'light' ? 'selected' : ''} aria-pressed={mode === 'light'} onClick={() => setMode('light')}><span aria-hidden="true">☀️</span> Light</button>
        <button type="button" className={mode === 'dark' ? 'selected' : ''} aria-pressed={mode === 'dark'} onClick={() => setMode('dark')}><span aria-hidden="true">🌙</span> Dark</button>
      </div>
    </Card>
    <Card className="account-card settings-profile-link"><div><h2>Profile and preferences</h2><p>Update your name, contact details, and player sports preferences.</p></div><Button as={Link} to="/profile" variant="secondary">Open profile</Button></Card>
  </section></WorkspaceFrame>;
}

const sportGlyph = name => ({ futsal: '⚽', football: '⚽', cricket: '🏏', padel: '🎾', badminton: '🏸', basketball: '🏀', tennis: '🎾' })[String(name || '').toLowerCase()] || '🏅';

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
    <header className="player-home-hero"><div><p className="account-kicker">YOUR NEXT GAME STARTS HERE</p><h1>Ready to play, {user?.name?.split(' ')[0] || 'player'}?</h1><p>Find a nearby venue, book a court, and get your game going.</p><Button as={Link} to="/player/venues">Find a venue <span aria-hidden="true">→</span></Button></div><span className="player-hero-ball" aria-hidden="true">⚽</span></header>
    <section className="player-home-section"><div className="player-section-heading"><div><p className="account-kicker">PICK YOUR GAME</p><h2>What do you want to play?</h2></div><Link to="/player/venues">All venues <span aria-hidden="true">→</span></Link></div>
      {errors.sports && <p className="player-inline-error" role="status">Sports are temporarily unavailable.</p>}
      <div className="player-sport-grid">{sports.slice(0, 6).map((sport, index) => <Link className={`player-sport-card tone-${index % 4}`} key={sport.id || sport.code} to={`/player/venues?sport=${encodeURIComponent(sport.code || sport.name)}`}><span aria-hidden="true">{sportGlyph(sport.name)}</span><strong>{sport.name}</strong><small>Explore venues</small></Link>)}</div>
    </section>
    <section className="player-home-section"><div className="player-section-heading"><div><p className="account-kicker">TOP RATED VENUES</p><h2>Popular venues</h2></div><Link to="/player/venues">Explore all <span aria-hidden="true">→</span></Link></div>
      {errors.venues ? <Card className="player-home-card"><p className="player-inline-error" role="status">Could not load popular venues right now.</p><Button variant="secondary" onClick={load}>Try again</Button></Card> : venues.length ? <div className="player-venue-grid">{venues.map(venue => <Card className="player-venue-card" key={venue.id}><div className="player-venue-image" aria-hidden="true">{venue.media?.[0]?.url ? <img src={venue.media[0].url} alt="" /> : <span>{sportGlyph(venue.sports?.[0]?.name || venue.sports?.[0])}</span>}</div><div className="player-venue-copy"><span className="player-venue-rating">★ {Number(venue.ratingAverage || 0).toFixed(1)} <small>({venue.ratingCount || 0})</small></span><h3>{venue.name}</h3><p>{venue.city || venue.address || 'Sports venue'}</p><Button as={Link} to={`/player/venues/${venue.id}`} variant="secondary">View venue</Button></div></Card>)}</div> : <Card className="player-home-card">{loading ? 'Finding popular venues…' : <>No venues to show yet. <Link to="/player/venues">Browse venues</Link></>}</Card>}
    </section>
    <div className="player-home-bottom-grid"><section className="player-home-section"><div className="player-section-heading"><div><p className="account-kicker">YOUR NEXT SESSION</p><h2>Upcoming booking</h2></div><Link to="/player/bookings">My bookings <span aria-hidden="true">→</span></Link></div>{errors.bookings ? <Card className="player-home-card"><p className="player-inline-error" role="status">Your bookings could not be loaded.</p></Card> : booking ? <Card className="player-booking-card"><span className="player-booking-mark" aria-hidden="true">📅</span><div><strong>{booking.venue?.name || booking.venueName || 'Court booking'}</strong><p>{new Date(booking.startsAt || booking.startAt).toLocaleString()} · {booking.court?.name || booking.courtName || 'Court'}</p><small>{booking.status.replaceAll('_', ' ')}</small></div><Button as={Link} to={`/player/bookings/${booking.id}`} variant="secondary">Details</Button></Card> : <Card className="player-home-card">{loading ? 'Loading your bookings…' : <>No upcoming sessions yet. <Link to="/player/venues">Book your first court</Link></>}</Card>}</section>
      <section className="player-home-section"><div className="player-section-heading"><div><p className="account-kicker">PLAY TOGETHER</p><h2>Join the community</h2></div></div><div className="player-community-links"><Link to="/player/rooms"><span aria-hidden="true">👥</span><div><strong>Games &amp; rooms</strong><small>Find players or host a game</small></div><span aria-hidden="true">→</span></Link><Link to="/player/tournaments"><span aria-hidden="true">🏆</span><div><strong>Tournaments</strong><small>Compete and climb the board</small></div><span aria-hidden="true">→</span></Link></div></section></div>
    <div className="player-home-links"><Link to="/player/notifications">Your updates</Link><Link to="/settings">Appearance settings</Link></div>
  </section></WorkspaceFrame>;
}

function RoleHome({ role }) {
  const { user } = useAuth();
  const vendor = role === 'vendor';
  const verified = user?.vendorProfile?.verificationStatus;
  return <WorkspaceFrame role={role}>
    <section className="workspace-welcome">
      <p className="account-kicker">{vendor ? 'Venue provider workspace' : 'Player workspace'}</p>
      <h1>{vendor ? `Welcome, ${user.name}` : `Good to see you, ${user.name}`}</h1>
      <p>{vendor ? 'Manage your venues, bookings, court availability, tournaments and customer conversations.' : 'Find a court, manage your reservations, join a game room or tournament, and message venues.'}</p>
      {vendor && verified === 'PENDING' && <div className="status-banner"><strong>Verification pending</strong><span>Your provider profile is pending operator approval. Registration does not publish or create a venue.</span></div>}
    </section>
    <div className="workspace-cards">
      <Card className="workspace-card"><h2>{vendor ? 'Provider account' : 'Your account'}</h2><p>{vendor ? user.vendorProfile?.businessName || 'Business profile' : 'Player profile and sports preferences'}</p><Button as={Link} to="/profile" variant="secondary">View profile</Button></Card>
      {vendor ? <Card className="workspace-card"><h2>Venue operations</h2><p>Update your venue and courts, then review incoming bookings and analytics.</p><Button as={Link} to="/vendor/venues" variant="secondary">Manage venues</Button></Card> : <Card className="workspace-card"><h2>Find your next game</h2><p>Search venues by sport and distance, or explore a public room.</p><Button as={Link} to="/player/venues" variant="secondary">Find venues</Button></Card>}
    </div>
  </WorkspaceFrame>;
}

function WorkspacePlaceholder({ role }) {
  const page = window.location.pathname.split('/').filter(Boolean).at(-1)?.replaceAll('-', ' ') || 'overview';
  return <WorkspaceFrame role={role}><section className="workspace-welcome"><p className="account-kicker">{role === 'vendor' ? 'Provider workspace' : 'Player workspace'}</p><h1>{page.replace(/^\w/, letter => letter.toUpperCase())}</h1><p>This protected {role} route is ready for its feature stage. No sample data or fake actions are shown here.</p><Button as={Link} to={role === 'vendor' ? '/vendor' : '/player'} variant="secondary">Back to overview</Button></section></WorkspaceFrame>;
}

export function PlayerWorkspace() {
  return <Routes><Route index element={<PlayerHomePage />} /><Route path="venues" element={<PlayerDiscoveryPage />} /><Route path="map" element={<VenueMapPage />} /><Route path="venues/:venueId" element={<VenueDetailPage />} /><Route path="bookings" element={<PlayerBookingsPage />} /><Route path="bookings/:bookingId" element={<PlayerBookingDetailPage />} /><Route path="rooms" element={<RoomsPage />} /><Route path="rooms/new" element={<CreateRoomPage />} /><Route path="rooms/:roomId" element={<RoomDetailPage />} /><Route path="notifications" element={<ActivityPage role="player" />} /><Route path="chat" element={<ChatInboxPage />} /><Route path="chat/:conversationId" element={<ConversationPage role="player" />} /><Route path="tournaments" element={<TournamentsPage />} /><Route path="tournaments/:tournamentId" element={<PlayerTournamentDetailPage />} /><Route path="leaderboards" element={<LeaderboardsPage />} /><Route path="*" element={<WorkspacePlaceholder role="player" />} /></Routes>;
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
    <Route path="bookings/:bookingId" element={<VendorBookingDetailPage />} />
    <Route path="payment-instructions" element={<VendorPaymentInstructionsPage />} />
    <Route path="reviews" element={<VendorReviewsPage />} />
    <Route path="analytics" element={<VendorAnalyticsPage />} />
    <Route path="tournaments" element={<VendorTournamentsPage />} />
    <Route path="tournaments/new" element={<VendorTournamentCreatePage />} />
    <Route path="tournaments/:tournamentId" element={<VendorTournamentDetailPage />} />
    <Route path="leaderboards" element={<VendorLeaderboardsPage />} />
    <Route path="notifications" element={<ActivityPage role="vendor" />} />
    <Route path="chat/:conversationId" element={<ConversationPage role="vendor" />} />
    <Route path="*" element={<WorkspacePlaceholder role="vendor" />} />
  </Routes>;
}

