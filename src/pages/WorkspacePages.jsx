import { lazy, useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import WorkspaceFrame from '../components/WorkspaceFrame';
import { Button, Card, Field } from '../components/ui';
import { apiRequest } from '../services/apiClient';
const PlayerDiscoveryPage = lazy(() => import('./PlayerDiscoveryPages').then(module => ({ default: module.PlayerDiscoveryPage })));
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
  return <Routes><Route index element={<RoleHome role="player" />} /><Route path="venues" element={<PlayerDiscoveryPage />} /><Route path="venues/:venueId" element={<VenueDetailPage />} /><Route path="bookings" element={<PlayerBookingsPage />} /><Route path="bookings/:bookingId" element={<PlayerBookingDetailPage />} /><Route path="rooms" element={<RoomsPage />} /><Route path="rooms/new" element={<CreateRoomPage />} /><Route path="rooms/:roomId" element={<RoomDetailPage />} /><Route path="notifications" element={<ActivityPage role="player" />} /><Route path="chat" element={<ChatInboxPage />} /><Route path="chat/:conversationId" element={<ConversationPage role="player" />} /><Route path="tournaments" element={<TournamentsPage />} /><Route path="tournaments/:tournamentId" element={<PlayerTournamentDetailPage />} /><Route path="leaderboards" element={<LeaderboardsPage />} /><Route path="*" element={<WorkspacePlaceholder role="player" />} /></Routes>;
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

