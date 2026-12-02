import { Link, useLocation, useNavigate } from 'react-router-dom';
import WorkspaceFrame from './WorkspaceFrame';

const homes = { player: ['/player', 'Back to player home'], vendor: ['/vendor', 'Back to overview'], public: ['/', 'Back to PlaySpot home'] };

/** Friendly 404 for any address that does not exist, inside or outside the player and vendor areas. */
export default function NotFound({ role = 'public' }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [home, homeLabel] = homes[role] || homes.public;
  const suggestions = role === 'vendor'
    ? [['/vendor/bookings', 'Bookings'], ['/vendor/venues', 'Venue'], ['/vendor/tournaments', 'Tournaments'], ['/vendor/chat', 'Chats']]
    : role === 'player'
      ? [['/player/venues', 'Find venues'], ['/player/bookings', 'My bookings'], ['/player/rooms', 'Games & rooms'], ['/player/chat', 'Chats']]
      : [['/venues', 'Explore venues'], ['/login', 'Log in'], ['/register', 'Create account']];
  return <WorkspaceFrame role={role}>
    <section className="not-found" aria-labelledby="not-found-title">
      <svg className="not-found-art" viewBox="0 0 320 200" role="img" aria-label="A ball that rolled past the goal">
        <defs><linearGradient id="nf-grass" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--nf-grass-top, #c9ebd3)" /><stop offset="1" stopColor="var(--nf-grass-bottom, #9fd8b0)" /></linearGradient></defs>
        <ellipse cx="160" cy="170" rx="150" ry="22" fill="url(#nf-grass)" />
        <g fill="none" stroke="var(--nf-line, #1a8f57)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M40 168V70h110v98" /><path d="M40 70l18 18h74l18-18" opacity=".55" />
          <path d="M58 88v80M132 88v80M58 112h74M58 136h74M80 88v80M106 88v80" opacity=".3" strokeWidth="3" />
        </g>
        <g className="not-found-ball"><circle cx="246" cy="146" r="22" fill="#fff" stroke="var(--nf-ink, #14251c)" strokeWidth="3" />
          <path d="M246 132l9 7-3 11h-12l-3-11zM246 124v8M266 141l-11-2M262 163l-10-13M230 163l10-13M226 141l11-2" fill="none" stroke="var(--nf-ink, #14251c)" strokeWidth="2.6" strokeLinejoin="round" /></g>
        <path d="M188 150c14-6 24-8 36-6" fill="none" stroke="var(--nf-line, #1a8f57)" strokeWidth="3" strokeDasharray="2 8" strokeLinecap="round" />
        <text x="160" y="52" textAnchor="middle" className="not-found-404">404</text>
      </svg>
      <p className="account-kicker">Out of bounds</p>
      <h1 id="not-found-title">That page is off the pitch.</h1>
      <p className="not-found-copy">We couldn’t find <code>{location.pathname}</code>. The link may be mistyped, or the page has moved.</p>
      <div className="not-found-actions">
        <Link className="button button-primary" to={home}>{homeLabel}</Link>
        <button type="button" className="button button-secondary" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(home))}>Go back</button>
      </div>
      <nav className="not-found-links" aria-label="Popular pages"><span>Or jump to</span>{suggestions.map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}</nav>
    </section>
  </WorkspaceFrame>;
}
