import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useRealtime } from '../realtime/RealtimeContext';
import UserAvatar from './UserAvatar';
import Icon from './Icon';
import brandMark from '../assets/brand-mark.png';

function Brand() {
  return <Link className="workspace-brand" to="/" aria-label="PlaySpot PK home"><img className="brand-image" src={brandMark} alt="" /><span>PlaySpot <strong>PK</strong></span></Link>;
}

const navigation = {
  public: [
    { to: '/', label: 'Home', end: true, icon: 'home' },
    { to: '/venues', label: 'Explore venues', icon: 'compass' },
    { to: '/login', label: 'Log in', icon: 'login' },
    { to: '/register', label: 'Create account', icon: 'userPlus' },
    { to: '/register/vendor', label: 'For providers', icon: 'store' },
  ],
  player: [
    { to: '/player', label: 'Home', end: true, icon: 'home' },
    { to: '/player/venues', label: 'Find venues', short: 'Explore', icon: 'compass' },
    { to: '/player/rooms', label: 'Games & rooms', short: 'Games', icon: 'users' },
    { to: '/player/chat', label: 'Chats', icon: 'chat', badge: 'chats' },
    { to: '/player/notifications', label: 'Updates', icon: 'bell', badge: 'updates' },
    { to: '/player/tournaments', label: 'Tournaments', icon: 'trophy' },
    { to: '/player/bookings', label: 'My bookings', short: 'Bookings', icon: 'calendarCheck' },
  ],
  vendor: [
    { to: '/vendor', label: 'Overview', end: true, icon: 'dashboard' },
    { to: '/vendor/bookings', label: 'Bookings', icon: 'calendarCheck' },
    // Add-ons, bank details, reviews and refunds open from cards on the Venue page, as in the mobile app.
    { to: '/vendor/venues', label: 'Venue', icon: 'venue', also: ['/vendor/add-ons', '/vendor/payment-instructions', '/vendor/reviews', '/vendor/refunds'] },
    { to: '/vendor/availability', label: 'Availability', icon: 'clock' },
    { to: '/vendor/tournaments', label: 'Tournaments', icon: 'trophy', also: ['/vendor/leaderboards'] },
    { to: '/vendor/analytics', label: 'Analytics', icon: 'analytics' },
    { to: '/vendor/chat', label: 'Chats', icon: 'chat', badge: 'chats' },
    { to: '/vendor/notifications', label: 'Updates', icon: 'bell', badge: 'updates' },
  ],
};

function countFor(item, summary) {
  if (item.badge === 'chats') return summary.chatConversations;
  if (item.badge === 'updates') return summary.updates;
  return 0;
}

function Badge({ count, label }) {
  if (!count) return null;
  return <b className="nav-badge" aria-label={`${count} ${label}`}>{count > 99 ? '99+' : count}</b>;
}

function NotificationPrompt() {
  const { desktop, enableDesktopNotifications } = useRealtime();
  const [hidden, setHidden] = useState(() => { try { return window.sessionStorage.getItem('playspot-web.notify-prompt') === 'hidden'; } catch { return false; } });
  if (hidden || !desktop.supported || desktop.permission !== 'default' || !desktop.wanted) return null;
  const hide = () => { setHidden(true); try { window.sessionStorage.setItem('playspot-web.notify-prompt', 'hidden'); } catch { /* optional */ } };
  return <div className="rail-notify-prompt"><strong>Get message alerts</strong><span>See new chats and updates even when PlaySpot is in another tab.</span>
    <div><button type="button" onClick={() => enableDesktopNotifications().finally(hide)}>Turn on</button><button type="button" className="is-quiet" onClick={hide}>Not now</button></div></div>;
}

export default function WorkspaceFrame({ role, children, mainClassName = '' }) {
  const auth = useAuth();
  const { summary } = useRealtime();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const signedIn = Boolean(auth.user) && role && role !== 'public';
  const navigationRole = signedIn ? role : 'public';
  const items = navigation[navigationRole];
  const primaryPaths = navigationRole === 'player'
    ? ['/player', '/player/venues', '/player/rooms', '/player/bookings', '/player/chat']
    : navigationRole === 'vendor' ? ['/vendor', '/vendor/venues', '/vendor/bookings', '/vendor/chat', '/vendor/analytics'] : [];
  const mobileItems = primaryPaths.map(path => items.find(item => item.to === path)).filter(Boolean);
  const moreItems = items.filter(item => !primaryPaths.includes(item.to));
  const matches = item => [item.to, ...(item.also || [])].some(path => item.end ? location.pathname === path : location.pathname === path || location.pathname.startsWith(`${path}/`));
  const moreIsActive = moreItems.some(matches);
  const moreCount = moreItems.reduce((sum, item) => sum + countFor(item, summary), 0);
  const profileActive = location.pathname === '/profile';

  async function handleLogout() {
    const warning = await auth.logout();
    navigate('/', { replace: true, state: warning ? { notice: warning } : null });
  }

  return (
    <div className={`workspace-layout workspace-layout-${navigationRole}`}>
      <aside className="workspace-rail">
        <Brand />
        <div className="rail-label">{navigationRole === 'vendor' ? 'Venue provider' : navigationRole === 'player' ? 'Player menu' : 'PlaySpot'}</div>
        <nav className="rail-nav" aria-label={`${navigationRole} navigation`}>
          {items.map(item => <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `rail-link${isActive || matches(item) ? ' active' : ''}`}><span className="rail-link-icon" aria-hidden="true"><Icon name={item.icon} size={18} /></span><span className="rail-link-label">{item.label}</span><Badge count={countFor(item, summary)} label={item.badge === 'chats' ? 'unread chats' : 'unread updates'} /></NavLink>)}
        </nav>
        {signedIn && <NotificationPrompt />}
        {signedIn && <button type="button" className="rail-logout" onClick={handleLogout}><Icon name="logout" size={18} /><span>Log out</span></button>}
      </aside>
      {signedIn && <nav className="workspace-mobile-dock" aria-label="Main app navigation">
        {mobileItems.map(item => <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `mobile-dock-link${isActive || matches(item) ? ' active' : ''}`} onClick={() => setMobileMoreOpen(false)}><Icon name={item.icon} size={20} className="mobile-dock-icon" /><span>{item.short || item.label}</span><Badge count={countFor(item, summary)} label="unread" /></NavLink>)}
        {moreItems.length > 0 && <button type="button" className={`mobile-dock-link mobile-dock-more${mobileMoreOpen || moreIsActive ? ' active' : ''}`} aria-expanded={mobileMoreOpen} aria-controls="workspace-mobile-more" onClick={() => setMobileMoreOpen(open => !open)}><Icon name="menu" size={20} className="mobile-dock-icon" /><span>More</span><Badge count={moreCount} label="unread" /></button>}
        {mobileMoreOpen && <div className="mobile-dock-menu" id="workspace-mobile-more">{moreItems.map(item => <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setMobileMoreOpen(false)}><span className="dock-menu-label"><Icon name={item.icon} size={18} />{item.label}</span><Badge count={countFor(item, summary)} label="unread" /><Icon name="chevronRight" size={16} className="dock-menu-chevron" /></NavLink>)}<button type="button" onClick={handleLogout}><span className="dock-menu-label"><Icon name="logout" size={18} />Log out</span><Icon name="chevronRight" size={16} className="dock-menu-chevron" /></button></div>}
      </nav>}
      <div className="workspace-body">
        <header className="workspace-topbar">
          {signedIn ? <Link to="/profile" className={`topbar-profile${profileActive ? ' active' : ''}`} aria-label={`Open your profile, ${auth.user.name}`} aria-current={profileActive ? 'page' : undefined}>
            <UserAvatar person={auth.user} size={36} />
            <span className="topbar-profile-name">{auth.user.name}</span>
          </Link> : <div className="topbar-account"><span>Sports venues and community</span><Link to="/login">Log in</Link></div>}
        </header>
        <main className={`workspace-main ${mainClassName}`.trim()}>{children}</main>
      </div>
    </div>
  );
}
