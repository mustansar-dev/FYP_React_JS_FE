import { lazy, Suspense } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Provider } from 'react-redux';
import ProtectedRoute from './auth/ProtectedRoute';
import { AppearanceProvider } from './auth/AppearanceContext';
import { AuthProvider, roleName, useAuth } from './auth/AuthContext';
import NotFound from './components/NotFound';
import { DialogProvider } from './components/Dialog';
import { RealtimeProvider } from './realtime/RealtimeContext';
import { Button, Card, Container } from './components/ui';
import brandMark from './assets/brand-mark.png';
import Icon from './components/Icon';
import { store } from './store';

const LoginPage = lazy(() => import('./pages/AuthPages').then(module => ({ default: module.LoginPage })));
const RegistrationChoicePage = lazy(() => import('./pages/AuthPages').then(module => ({ default: module.RegistrationChoicePage })));
const PlayerRegistrationPage = lazy(() => import('./pages/AuthPages').then(module => ({ default: module.PlayerRegistrationPage })));
const VendorRegistrationPage = lazy(() => import('./pages/AuthPages').then(module => ({ default: module.VendorRegistrationPage })));
const ForgotPasswordPage = lazy(() => import('./pages/AuthPages').then(module => ({ default: module.ForgotPasswordPage })));
const AccountProfile = lazy(() => import('./pages/WorkspacePages').then(module => ({ default: module.AccountProfile })));
const PlayerWorkspace = lazy(() => import('./pages/WorkspacePages').then(module => ({ default: module.PlayerWorkspace })));
const VendorWorkspace = lazy(() => import('./pages/WorkspacePages').then(module => ({ default: module.VendorWorkspace })));
const PlayerDiscoveryPage = lazy(() => import('./pages/PlayerDiscoveryPages').then(module => ({ default: module.PlayerDiscoveryPage })));
const VenueDetailPage = lazy(() => import('./pages/PlayerDiscoveryPages').then(module => ({ default: module.VenueDetailPage })));
const VenueMapPage = lazy(() => import('./pages/PlayerDiscoveryPages').then(module => ({ default: module.VenueMapPage })));

const games = [
  { name: 'Cricket', code: 'cricket', icon: 'cricket', detail: 'Find your pitch', color: 'gold' },
  { name: 'Padel', code: 'padel', icon: 'padel', detail: 'Book a court', color: 'mint' },
  { name: 'Badminton', code: 'badminton', icon: 'badminton', detail: 'Play a rally', color: 'lilac' },
];

const features = [
  { id: 'discovery', icon: 'compass', label: 'Venue discovery', title: 'Find the right place to play', body: 'Search published venues by sport, city, facilities and distance. Compare courts, prices and player reviews before you go.', cta: ['/venues', 'Explore venues'] },
  { id: 'booking', icon: 'calendarCheck', label: 'Booking management', title: 'Book a court in a few taps', body: 'Pick a free slot, add equipment, and pay online, by bank transfer or at the venue. Your bookings, payments and refunds stay in one place.', cta: ['/register/player', 'Create a player account'] },
  { id: 'rooms', icon: 'users', label: 'Public & private game rooms', title: 'Find players for your game', body: 'Host a public room for anyone to join or a private one for friends. Shares are split fairly and everyone gets a group chat.', cta: ['/register/player', 'Start playing'] },
  { id: 'tournaments', icon: 'trophy', label: 'Tournaments & leaderboards', title: 'Compete and climb the board', body: 'Register a team for tournaments hosted by venues, follow live standings for each tournament, and see where you rank in your sport.', cta: ['/login', 'Log in to join'] },
];

const providerTools = [
  { icon: 'venue', text: 'Courts, photos and facilities' },
  { icon: 'package', text: 'Add-ons for rent or sale' },
  { icon: 'calendarCheck', text: 'Bookings and walk-ins' },
  { icon: 'clock', text: 'Block maintenance times' },
  { icon: 'trophy', text: 'Host tournaments' },
  { icon: 'star', text: 'Reply to reviews' },
  { icon: 'chat', text: 'Chat with customers' },
  { icon: 'analytics', text: 'Revenue analytics' },
];

function Brand() {
  return <Link className="brand" to="/" aria-label="PlaySpot PK home"><img className="brand-image" src={brandMark} alt="" /><span>PlaySpot <strong>PK</strong></span></Link>;
}

function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  async function signOut() {
    const warning = await logout();
    navigate('/', { replace: true, state: warning ? { notice: warning } : null });
  }
  return (
    <header className="site-header">
      <Container className="header-inner">
        <Brand />
        <nav className="main-nav" aria-label="Main navigation"><Link to="/venues"><Icon name="compass" size={18} />Explore venues</Link><a href="#games"><Icon name="football" size={18} />Games</a><a href="#tournaments"><Icon name="trophy" size={18} />Tournaments</a><a href="#providers"><Icon name="store" size={18} />For providers</a></nav>
        <div className="header-actions">{user ? <><Link className="login-link" to={`/${roleName(user.role)}`}><Icon name="dashboard" size={18} />My workspace</Link><Button variant="secondary" onClick={signOut}><Icon name="logout" size={18} />Log out</Button></> : <><Link className="login-link" to="/login"><Icon name="login" size={18} />Log in</Link><Button as={Link} to="/register"><Icon name="userPlus" size={18} />Create account</Button></>}</div>
      </Container>
    </header>
  );
}

function LandingPage() {
  const location = useLocation();
  return <>
    <Header />
    {location.state?.notice && <Container><div className="form-message form-message-error" role="status">{location.state.notice}</div></Container>}
    <main>
      <section className="hero"><Container className="hero-inner">
        <div className="hero-copy"><p className="eyebrow">Your next game starts here</p><h1>Find your<br />place to play.</h1><p className="hero-description">Discover local sports venues, book a court, and find people ready to play.</p><div className="hero-actions"><Button as={Link} to="/venues"><Icon name="compass" size={19} />Explore venues</Button><Button as="a" href="#providers" variant="secondary"><Icon name="store" size={19} />I manage a venue</Button></div><p className="hero-note">A local platform for sports players and venue providers in Pakistan.</p></div>
        <Card className="game-picker" id="games"><div className="picker-heading"><h2>Pick your game</h2><span>Tap a sport to browse venues</span></div><div className="game-list">{games.map((game, index) => <Link className="game-item" key={game.name} to={`/venues?sport=${game.code}`}><div className={`game-tile ${game.color}`}><span className="game-icon" aria-hidden="true"><Icon name={game.icon} size={36} strokeWidth={1.7} /></span><h3>{game.name}</h3><p>{game.detail}</p></div><span className="game-step">0{index + 1} &nbsp;{['Find venues', 'Book & play', 'Meet players'][index]}</span></Link>)}</div></Card>
      </Container></section>
      <nav className="feature-nav" aria-label="PlaySpot features"><Container className="feature-nav-inner">{features.map(feature => <a key={feature.id} href={`#${feature.id}`}><Icon name={feature.icon} size={18} />{feature.label}</a>)}</Container></nav>
      <section className="feature-intro"><Container><h2>Everything you need to get in the game</h2><p>One place for players and sports venue providers.</p></Container></section>
      <section className="landing-features"><Container className="landing-feature-grid">{features.map(feature => <Card as="article" key={feature.id} id={feature.id} className="landing-feature"><span className="landing-feature-icon" aria-hidden="true"><Icon name={feature.icon} size={24} /></span><p className="eyebrow">{feature.label}</p><h3>{feature.title}</h3><p>{feature.body}</p><Link className="landing-feature-link" to={feature.cta[0]}>{feature.cta[1]} <Icon name="arrowRight" size={16} /></Link></Card>)}</Container></section>
      <section className="landing-providers" id="providers"><Container className="landing-providers-inner"><div><p className="eyebrow">For venue providers</p><h2>Run your venue from one dashboard</h2><p>Everything a venue needs in one place:</p><ul className="provider-tools">{providerTools.map(tool => <li key={tool.text}><span aria-hidden="true"><Icon name={tool.icon} size={18} /></span>{tool.text}</li>)}</ul></div><div className="hero-actions"><Button as={Link} to="/register/vendor"><Icon name="store" size={19} />Register your venue</Button><Button as={Link} to="/login" variant="secondary"><Icon name="login" size={19} />Provider log in</Button></div></Container></section>
    </main>
    <footer className="site-footer"><Container><Brand /><nav className="footer-links" aria-label="Footer"><Link to="/venues"><Icon name="compass" size={16} />Venues</Link><Link to="/register/player"><Icon name="userPlus" size={16} />Join as a player</Link><Link to="/register/vendor"><Icon name="store" size={16} />List your venue</Link><Link to="/login"><Icon name="login" size={16} />Log in</Link></nav><span>Made for the sports community in Pakistan.</span></Container></footer>
  </>;
}

/** Signed-in players browse venues inside their workspace; everyone else gets the public pages. */
function PublicVenues({ page }) {
  const { role } = useAuth();
  const location = useLocation();
  if (role === 'player') return <Navigate to={`/player${location.pathname}${location.search}`} replace />;
  return page === 'detail' ? <VenueDetailPage /> : page === 'map' ? <VenueMapPage /> : <PlayerDiscoveryPage />;
}

function AppRoutes() {
  const { ready, storageNotice, user } = useAuth();
  if (!ready) return <main className="loading-page" aria-live="polite"><span className="loading-spinner" aria-hidden="true" />Restoring your session…</main>;
  return <>
    {storageNotice && <div className="session-notice" role="status">{storageNotice}</div>}
    <Suspense fallback={<main className="loading-page" aria-live="polite"><span className="loading-spinner" aria-hidden="true" />Loading PlaySpot…</main>}>
    <Routes>
    <Route path="/" element={<LandingPage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/register" element={<RegistrationChoicePage />} />
    <Route path="/register/player" element={<PlayerRegistrationPage />} />
    <Route path="/register/vendor" element={<VendorRegistrationPage />} />
    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
    <Route path="/venues" element={<PublicVenues page="list" />} />
    <Route path="/venues/:venueId" element={<PublicVenues page="detail" />} />
    <Route path="/map" element={<PublicVenues page="map" />} />
    <Route element={<ProtectedRoute />}><Route path="/profile" element={<AccountProfile />} /></Route>
    <Route path="/settings" element={<Navigate to="/profile" replace />} />
    <Route element={<ProtectedRoute role="player" />}><Route path="/player/*" element={<PlayerWorkspace />} /></Route>
    <Route element={<ProtectedRoute role="vendor" />}><Route path="/vendor/*" element={<VendorWorkspace />} /></Route>
    <Route path="*" element={<NotFound role={user ? roleName(user.role) : 'public'} />} />
    </Routes>
    </Suspense>
  </>;
}

export default function App() {
  return <Provider store={store}><AuthProvider><AppearanceProvider><RealtimeProvider><DialogProvider><AppRoutes /></DialogProvider></RealtimeProvider></AppearanceProvider></AuthProvider></Provider>;
}
