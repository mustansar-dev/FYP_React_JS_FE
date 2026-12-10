import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRealtime } from '../realtime/RealtimeContext';
import WorkspaceFrame from '../components/WorkspaceFrame';
import Icon from '../components/Icon';
import { Button, Card } from '../components/ui';
import { apiRequest } from '../services/apiClient';

const shortTime = value => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  return date.toDateString() === now.toDateString()
    ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

function destinationFor(item, role) {
  const payload = item.payload || {};
  if (item.type === 'CHAT' && payload.conversationId) return `/${role}/chat/${payload.conversationId}`;
  if (payload.bookingId) return `/${role}/bookings/${payload.bookingId}`;
  if (payload.tournamentId) return `/${role}/tournaments/${payload.tournamentId}`;
  if (payload.gameRoomId && role === 'player') return `/player/rooms/${payload.gameRoomId}`;
  if (payload.venueId && role === 'vendor') return `/vendor/venues/${payload.venueId}`;
  if (payload.venueId && role === 'player') return `/player/venues/${payload.venueId}`;
  if (payload.reviewId && role === 'vendor') return '/vendor/reviews';
  return null;
}

function notificationGlyph(item) {
  const text = `${item.title || ''} ${item.body || ''}`.toLowerCase();
  if (item.type === 'PAYMENT') return text.includes('refund') ? 'refund' : 'cash';
  if (item.type === 'BOOKING') return text.includes('cancel') ? 'ban' : 'calendarCheck';
  if (item.type === 'TOURNAMENT') return 'trophy';
  if (item.type === 'REVIEW') return 'star';
  if (item.type === 'CHAT') return 'chat';
  if (item.payload?.gameRoomId) return 'users';
  return 'bell';
}

/** Shows booking, payment, community and chat events; the Chats page remains the place to reply. */
export function ActivityPage({ role }) {
  const navigate = useNavigate();
  const { socket, refreshSummary } = useRealtime();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const rows = await apiRequest('/notifications?limit=50');
      setNotifications(Array.isArray(rows) ? rows : []);
    } catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    load();
    const onFocus = () => { if (document.visibilityState === 'visible') load(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);

  // New updates arrive over the tab's shared live connection.
  useEffect(() => {
    if (!socket) return undefined;
    const onNotification = notification => {
      if (!notification?.id) return;
      setNotifications(current => current.some(item => item.id === notification.id) ? current : [notification, ...current]);
    };
    socket.on('notification:new', onNotification);
    return () => socket.off('notification:new', onNotification);
  }, [socket]);

  const updates = useMemo(() => notifications
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))), [notifications]);
  const unread = updates.filter(item => item.type !== 'CHAT' && !item.readAt).length;

  async function markAllRead() {
    setActionError('');
    try {
      await apiRequest('/notifications/read-all', { method: 'POST', body: { category: 'UPDATES' } });
      const readAt = new Date().toISOString();
      setNotifications(items => items.map(item => item.type === 'CHAT' || item.readAt ? item : { ...item, readAt }));
      refreshSummary();
    } catch (requestError) { setActionError(requestError.message); }
  }

  async function openUpdate(item) {
    setActionError('');
    try {
      if (!item.readAt) {
        await apiRequest(`/notifications/${encodeURIComponent(item.id)}/read`, { method: 'PATCH', body: {} });
        setNotifications(items => items.map(candidate => candidate.id === item.id ? { ...candidate, readAt: new Date().toISOString() } : candidate));
        refreshSummary();
      }
      let destination = destinationFor(item, role);
      if (!destination && item.payload?.gameRoomId && role === 'vendor') {
        const conversations = await apiRequest('/conversations');
        const group = (Array.isArray(conversations) ? conversations : []).find(conversation => conversation.gameRoom?.id === item.payload.gameRoomId);
        if (group) destination = `/vendor/chat/${group.id}`;
      }
      if (destination) navigate(destination);
      else setActionError('This update does not have a page to open.');
    } catch (requestError) { setActionError(requestError.message); }
  }

  return <WorkspaceFrame role={role}>
    <section className="activity-page">
      <header className="activity-heading">
        <div><p className="account-kicker">{role === 'vendor' ? 'Venue activity' : 'PlaySpot activity'}</p><h1>Updates</h1><p className="account-subtitle">Bookings, payments, registrations, reviews and new messages.</p></div>
        <div className="button-row">{unread > 0 && <Button variant="quiet" onClick={markAllRead}>Mark updates as read</Button>}<Button variant="secondary" onClick={load} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</Button></div>
      </header>
      {(error || actionError) && <div className="form-message form-message-error" role="alert">{actionError || error}</div>}
      {loading && !updates.length ? <Card className="activity-empty">Loading updates…</Card> : updates.length ? <div className="activity-list">{updates.map(item => {
        const destination = destinationFor(item, role);
        return <button type="button" key={item.id} className={`activity-row ${item.readAt ? 'is-read' : 'is-unread'}`} onClick={() => openUpdate(item)}>
          <span className="activity-icon" aria-hidden="true"><Icon name={notificationGlyph(item)} size={21} /></span>
          <span className="activity-copy"><span className="activity-row-title">{item.title}</span><span className="activity-row-body">{item.body}</span><span className="activity-row-meta">{shortTime(item.createdAt)}{destination ? ' · Open details' : ''}</span></span>
          {!item.readAt && <span className="unread-dot" aria-label="Unread" />}
        </button>;
      })}</div> : <Card className="activity-empty"><h2>No updates yet</h2><p>Booking steps, payment decisions, completed bookings and new messages will appear here.</p></Card>}
    </section>
  </WorkspaceFrame>;
}
