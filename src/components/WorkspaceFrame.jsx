import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';

function Brand() {
  return <Link className="workspace-brand" to="/" aria-label="PlaySpot PK home"><span className="brand-mark" aria-hidden="true" /><span>PlaySpot <strong>PK</strong></span></Link>;
}

function NavGlyph({ label }) {
  const kind = label === 'Home' || label === 'Overview' ? 'home' : label === 'Find venues' || label === 'Venue details' ? 'search' : label === 'Games & rooms' || label === 'Availability' ? 'court' : label === 'My bookings' || label === 'Bookings' ? 'calendar' : label === 'Analytics' ? 'chart' : label === 'More' ? 'more' : 'updates';
  const paths = {
    home: <><path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-6h6v6"/></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></>,
    court: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M3 12h18M7 8v8m10-8v8"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2m-8 3h2"/></>,
    chart: <><path d="M4 20V10m5 10V4m5 16v-7m5 7V7"/><path d="M2 20h20"/></>,
    updates: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></>,
    more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
  };
  return <svg className="mobile-dock-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[kind]}</svg>;
}

const navigation = {
  public: [
    { to: '/', label: 'Home', end: true },
    { to: '/login', label: 'Log in' },
    { to: '/register', label: 'Create account' },
    { to: '/register/vendor', label: 'For providers' },
  ],
  player: [
    { to: '/player', label: 'Home', end: true },
    { to: '/player/venues', label: 'Find venues' },
    { to: '/player/rooms', label: 'Games & rooms' },
    { to: '/player/notifications', label: 'Updates & chats' },
    { to: '/player/chat', label: 'Chats' },
    { to: '/player/tournaments', label: 'Tournaments' },
    { to: '/player/bookings', label: 'My bookings' },
    { to: '/profile', label: 'Profile' },
    { to: '/settings', label: 'Appearance' },
  ],
  vendor: [
    { to: '/vendor', label: 'Overview', end: true },
    { to: '/vendor/bookings', label: 'Bookings' },
    { to: '/vendor/venues', label: 'Venue details' },
    { to: '/vendor/payment-instructions', label: 'Bank transfer details' },
    { to: '/vendor/availability', label: 'Availability' },
    { to: '/vendor/add-ons', label: 'Add-ons' },
    { to: '/vendor/reviews', label: 'Venue reviews' },
    { to: '/vendor/tournaments', label: 'Tournaments' },
    { to: '/vendor/leaderboards', label: 'Common leaderboard' },
    { to: '/vendor/analytics', label: 'Analytics' },
    { to: '/vendor/notifications', label: 'Updates & chats' },
    { to: '/profile', label: 'Profile' },
    { to: '/settings', label: 'Appearance' },
  ],
};

export default function WorkspaceFrame({ role, children }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const items = navigation[role || 'public'];
  const primaryPaths = role === 'player'
    ? ['/player', '/player/venues', '/player/rooms', '/player/bookings', '/player/notifications']
    : role === 'vendor' ? ['/vendor', '/vendor/venues', '/vendor/bookings', '/vendor/availability', '/vendor/analytics'] : [];
  const mobileItems = primaryPaths.map(path => items.find(item => item.to === path)).filter(Boolean);
  const moreItems = items.filter(item => !primaryPaths.includes(item.to));
  const moreIsActive = moreItems.some(item => location.pathname === item.to || location.pathname.startsWith(`${item.to}/`));

  async function handleLogout() {
    const warning = await auth.logout();
    navigate('/', { replace: true, state: warning ? { notice: warning } : null });
  }

  return (
    <div className={`workspace-layout workspace-layout-${role || 'public'}`}>
      <aside className="workspace-rail">
        <Brand />
        <div className="rail-label">{role === 'vendor' ? 'Venue provider' : role === 'player' ? 'Player menu' : 'PlaySpot'}</div>
        <nav className="rail-nav" aria-label={`${role || 'public'} navigation`}>
          {items.map(item => <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `rail-link${isActive ? ' active' : ''}`}><span className="rail-link-dot" aria-hidden="true" />{item.label}</NavLink>)}
        </nav>
      </aside>
      {role && role !== 'public' && <nav className="workspace-mobile-dock" aria-label="Main app navigation">
        {mobileItems.map(item => <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `mobile-dock-link${isActive ? ' active' : ''}`} onClick={() => setMobileMoreOpen(false)}><NavGlyph label={item.label} /><span>{item.label === 'Find venues' ? 'Explore' : item.label === 'Games & rooms' ? 'Games' : item.label === 'My bookings' ? 'Bookings' : item.label === 'Updates & chats' ? 'Updates' : item.label}</span></NavLink>)}
        {moreItems.length > 0 && <button type="button" className={`mobile-dock-link mobile-dock-more${mobileMoreOpen || moreIsActive ? ' active' : ''}`} aria-expanded={mobileMoreOpen} aria-controls="workspace-mobile-more" onClick={() => setMobileMoreOpen(open => !open)}><NavGlyph label="More" /><span>More</span></button>}
        {mobileMoreOpen && <div className="mobile-dock-menu" id="workspace-mobile-more">{moreItems.map(item => <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setMobileMoreOpen(false)}>{item.label}<span aria-hidden="true">›</span></NavLink>)}</div>}
      </nav>}
      <div className="workspace-body">
        <header className="workspace-topbar">
          <Link className="topbar-title" to={role === 'vendor' ? '/vendor' : role === 'player' ? '/player' : '/'}>PlaySpot PK</Link>
          <div className="topbar-account">
            {auth.user ? <><span>{auth.user.name}</span><span className="topbar-separator" aria-hidden="true">·</span><Link to="/profile">Account</Link><button type="button" onClick={handleLogout}>Log out</button></> : <><span>Sports venues and community</span><Link to="/login">Account</Link></>}
          </div>
        </header>
        <main className="workspace-main">{children}</main>
      </div>
    </div>
  );
}
