import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Button, Card } from '../../components/ui';
import { ErrorCard, EmptyCard, VendorPage, money, rowsOf, statusLabel, todayKey, useLoad } from './shared';
import Icon, { SportLabel, addOnIcon } from '../../components/Icon';

export function VendorDashboardPage() {
  const { user } = useAuth();
  const venues = useLoad('/vendors/me/venues', []);
  const [refreshKey, setRefreshKey] = useState(0);
  const bookings = useLoad(`/vendors/me/bookings?from=${todayKey()}&limit=50&refresh=${refreshKey}`, []);
  const venuesList = rowsOf(venues.data, 'venues');
  const bookingList = rowsOf(bookings.data, 'bookings').slice().sort((a, b) => {
    const now = Date.now();
    const aUpcoming = new Date(a.startsAt).getTime() >= now && ['PENDING_PAYMENT', 'CONFIRMED'].includes(a.status);
    const bUpcoming = new Date(b.startsAt).getTime() >= now && ['PENDING_PAYMENT', 'CONFIRMED'].includes(b.status);
    if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;
    if (aUpcoming) return new Date(a.startsAt) - new Date(b.startsAt);
    return new Date(b.createdAt || b.startsAt) - new Date(a.createdAt || a.startsAt);
  });
  const upcoming = bookingList.filter(item => new Date(item.startsAt) >= new Date() && ['PENDING_PAYMENT', 'CONFIRMED'].includes(item.status));
  return <VendorPage className="vendor-dashboard" title={`Welcome, ${user?.name || 'vendor'}`} subtitle="Manage venue operations with live data from PlaySpot." kicker="Vendor workspace" actions={<Button as={Link} to="/vendor/venues/new"><Icon name="plus" size={18} />Add a venue</Button>}>
    {user?.vendorProfile?.verificationStatus === 'PENDING' && <div className="vendor-status-banner"><strong>Verification pending</strong><span>Keep your venue as a draft until the PlaySpot team approves this provider account.</span></div>}
    {(venues.error || bookings.error) && <ErrorCard error={[venues.error, bookings.error].filter(Boolean).join(' ')} retry={() => Promise.all([venues.load(), bookings.load()])} />}
    <div className="vendor-metrics">
      <Card><span className="metric-label"><span className="metric-icon" aria-hidden="true"><Icon name="venue" size={19} /></span>VENUES</span><strong>{venues.loading ? '—' : venuesList.length}</strong><small>Draft and published</small></Card>
      <Card><span className="metric-label"><span className="metric-icon" aria-hidden="true"><Icon name="calendarCheck" size={19} /></span>UPCOMING BOOKINGS</span><strong>{bookings.loading ? '—' : upcoming.length}</strong><small>Confirmed and awaiting payment</small></Card>
      <Card><span className="metric-label"><span className="metric-icon" aria-hidden="true"><Icon name="court" size={19} /></span>ACTIVE COURTS</span><strong>{venues.loading ? '—' : venuesList.reduce((count, venue) => count + (venue.grounds || []).filter(court => court.isActive !== false).length, 0)}</strong><small>Across your venues</small></Card>
    </div>
    <div className="vendor-section-heading"><h2>Upcoming bookings</h2><div className="button-row"><Button type="button" variant="secondary" disabled={bookings.loading} onClick={() => setRefreshKey(value => value + 1)}><Icon name="refresh" size={17} />{bookings.loading ? 'Refreshing…' : 'Refresh'}</Button><Button as={Link} to="/vendor/bookings" variant="quiet">View all</Button></div></div>
    {bookings.loading ? <Card className="vendor-empty">Loading upcoming bookings…</Card> : bookingList.length ? <div className="vendor-booking-list">{bookingList.slice(0, 5).map(item => <Card className="vendor-booking-row" key={item.id}><div><div className="vendor-inline-tags"><span className="status-pill">{statusLabel(item.source)}</span><span className="status-pill">{statusLabel(item.status)}</span><span className="status-pill">Payment {statusLabel(item.paymentStatus)}</span></div><h2>{item.playerName || item.customerName || 'Player booking'}</h2><p>{item.venueName} · {item.groundName} · {item.date} · {item.startTime}–{item.endTime}</p>{item.addOns?.length > 0 && <small className="addon-chips">{item.addOns.map(addOn => <span key={addOn.equipmentId || addOn.name} className="addon-chip"><Icon name={addOnIcon(addOn.name)} size={15} />{addOn.name} × {addOn.quantity}</span>)} <span>{money(item.addOnsTotalPKR)}</span></small>}</div><div className="vendor-booking-side"><strong>{money(item.totalPKR)}</strong><Button as={Link} to={`/vendor/bookings/${item.id}`} variant="secondary">View</Button></div></Card>)}</div> : <EmptyCard title="No upcoming bookings"><p>New player reservations and walk-ins will appear here with their payment and add-on totals.</p></EmptyCard>}
    <div className="vendor-shortcuts">
      {[
        ['/vendor/venues', 'Venues', 'Edit venue details, location, courts and photos.', 'venue'],
        ['/vendor/bookings', 'Bookings', 'See player names, payments and walk-ins.', 'calendarCheck'],
        ['/vendor/availability', 'Availability', 'Check each court against the shared schedule.', 'clock'],
        ['/vendor/analytics', 'Analytics', 'View live bookings, occupancy and settled revenue.', 'analytics'],
        ['/vendor/chat', 'Chats', 'Reply to customers and your game room or tournament groups.', 'chat'],
        ['/vendor/tournaments', 'Tournaments', 'Manage registrations, scores and group chat.', 'trophy'],
      ].map(([to, heading, body, icon]) => <Card key={to} className="vendor-shortcut"><span className="shortcut-icon" aria-hidden="true"><Icon name={icon} size={22} /></span><h2>{heading}</h2><p>{body}</p><Button as={Link} to={to} variant="secondary">Open {heading.toLowerCase()}</Button></Card>)}
    </div>
    <div className="vendor-section-heading"><h2>Your venues</h2><Button as={Link} to="/vendor/venues" variant="quiet">View all</Button></div>
    {venues.loading ? <Card className="vendor-empty">Loading your venues…</Card> : venuesList.length ? <div className="vendor-card-grid">{venuesList.slice(0, 4).map(venue => <Card key={venue.id} className="vendor-venue-card"><span className={`status-pill ${venue.published ? 'status-live' : ''}`}>{venue.published ? 'Published' : 'Draft'}</span><h3>{venue.name}</h3><p className="icon-line"><Icon name="mapPin" size={15} />{venue.city}</p><p className="venue-sports">{(venue.sports || []).length ? venue.sports.map(sport => <SportLabel key={sport} sport={sport} />) : 'No sports selected'}</p><Button as={Link} to={`/vendor/venues/${venue.id}`} variant="secondary">Manage venue</Button></Card>)}</div> : <EmptyCard title="Set up your first venue"><p>Create a venue record, add at least one court and publish after approval so players can discover it.</p></EmptyCard>}
  </VendorPage>;
}
