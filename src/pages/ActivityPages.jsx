import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import WorkspaceFrame from '../components/WorkspaceFrame';
import { Button, Card } from '../components/ui';
import { apiRequest, getAccessToken, getSocketUrl } from '../services/apiClient';

const shortTime = value => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  return date.toDateString() === now.toDateString()
    ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
};
const label = value => String(value || '').replaceAll('_', ' ').replaceAll('-', ' ').toLowerCase().replace(/^\w/, char => char.toUpperCase());
const textOf = value => String(value || '').trim();

function useActivityData() {
  const [notifications, setNotifications] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const [noticeResult, conversationResult] = await Promise.allSettled([
      apiRequest('/notifications?limit=50'),
      apiRequest('/conversations'),
    ]);
    if (noticeResult.status === 'fulfilled') setNotifications(Array.isArray(noticeResult.value) ? noticeResult.value : []);
    if (conversationResult.status === 'fulfilled') setConversations(Array.isArray(conversationResult.value) ? conversationResult.value : []);
    const failures = [noticeResult, conversationResult].filter(result => result.status === 'rejected');
    if (failures.length) setError(failures.map(result => result.reason?.message || 'Activity could not be refreshed.').join(' '));
    setLoading(false);
  }, []);
  useEffect(() => {
    load();
    const onFocus = () => load();
    const onVisibility = () => { if (document.visibilityState === 'visible') load(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [load]);
  return { notifications, setNotifications, conversations, setConversations, loading, error, load };
}

function destinationFor(item, role) {
  const payload = item.payload || {};
  if (payload.bookingId) return `/${role}/bookings/${payload.bookingId}`;
  if (payload.tournamentId) return `/${role}/tournaments/${payload.tournamentId}`;
  if (payload.gameRoomId && role === 'player') return `/player/rooms/${payload.gameRoomId}`;
  if (payload.venueId && role === 'vendor') return `/vendor/venues/${payload.venueId}`;
  if (payload.reviewId && role === 'vendor') return '/vendor/reviews';
  return null;
}

function conversationTitle(conversation, userId) {
  const kind = String(conversation.kind || '').toUpperCase();
  if (kind === 'GAME_ROOM' || kind === 'TOURNAMENT') return conversation.title || (kind === 'TOURNAMENT' ? 'Tournament group' : 'Game room');
  const otherMember = (conversation.members || []).find(member => member.id !== userId);
  return otherMember?.name || conversation.playerName || conversation.title || 'Customer';
}

function conversationSubtitle(conversation) {
  const kind = String(conversation.kind || '').toUpperCase();
  if (kind === 'GAME_ROOM') return `Community room${conversation.venueName ? ` · ${conversation.venueName}` : ''}`;
  if (kind === 'TOURNAMENT') return `Tournament group${conversation.venueName ? ` · ${conversation.venueName}` : ''}`;
  return conversation.venueName ? `About ${conversation.venueName}` : 'Direct customer chat';
}

function conversationPreview(conversation, userId) {
  const latest = conversation.lastMessage;
  if (!latest?.body) {
    const kind = String(conversation.kind || '').toUpperCase();
    if (kind === 'GAME_ROOM') return `You are added to ${conversation.title} game room`;
    if (kind === 'TOURNAMENT') return `You are added to ${conversation.title} tournament chat`;
    return 'Start a conversation with this customer';
  }
  const sender = latest.senderUserId === userId ? 'You' : latest.senderName || 'Customer';
  return `${sender}: ${textOf(latest.body)}`;
}

function notificationGlyph(item) {
  if (item.type === 'BOOKING') return '▣';
  if (item.type === 'TOURNAMENT') return '♜';
  if (item.type === 'REVIEW') return '★';
  if (item.payload?.gameRoomId) return '♧';
  return '•';
}

export function ActivityPage({ role }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('UPDATES');
  const [actionError, setActionError] = useState('');
  const activity = useActivityData();
  useEffect(() => {
    if (!user?.id || !getAccessToken()) return undefined;
    let active = true;
    let authRetrying = false;
    let socket;
    import('socket.io-client').then(({ io }) => {
      if (!active) return;
      socket = io(getSocketUrl(), { auth: { token: getAccessToken() }, reconnection: true, reconnectionAttempts: 8, timeout: 10000 });
      socket.on('notification:new', notification => {
        if (notification?.id) activity.setNotifications(current => current.some(item => item.id === notification.id) ? current : [notification, ...current]);
      });
      socket.on('connect_error', async () => {
        if (!active || authRetrying) return;
        authRetrying = true;
        try { await apiRequest('/auth/me'); if (active && getAccessToken()) { socket.auth = { token: getAccessToken() }; socket.connect(); } }
        catch { /* The persisted activity list remains available. */ }
      });
    }).catch(() => { /* REST refresh on focus remains available. */ });
    return () => { active = false; socket?.removeAllListeners(); socket?.disconnect(); };
  }, [activity.setNotifications, user?.id]);
  const updates = useMemo(() => activity.notifications
    .filter(item => item.type !== 'CHAT')
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))), [activity.notifications]);
  const chats = useMemo(() => activity.conversations.map(conversation => ({
    ...conversation,
    displayTitle: conversationTitle(conversation, user?.id),
    group: ['GAME_ROOM', 'TOURNAMENT'].includes(String(conversation.kind || '').toUpperCase()),
    subtitle: conversationSubtitle(conversation),
    preview: conversationPreview(conversation, user?.id),
    activityAt: conversation.lastMessage?.createdAt || conversation.updatedAt,
    unreadCount: Number(conversation.unreadCount || 0),
  })).sort((a, b) => String(b.activityAt || '').localeCompare(String(a.activityAt || ''))), [activity.conversations, user?.id]);
  const unreadUpdates = updates.filter(item => !item.readAt).length;
  const unreadChats = chats.reduce((total, item) => total + item.unreadCount, 0);

  async function markCategoryRead(category) {
    setActionError('');
    try {
      await apiRequest('/notifications/read-all', { method: 'POST', body: { category } });
      if (category === 'UPDATES') setNotificationsRead(activity, updates.map(item => item.id));
      else setConversationsRead(activity);
      await activity.load();
    } catch (error) { setActionError(error.message); }
  }

  async function openUpdate(item) {
    setActionError('');
    try {
      if (!item.readAt) {
        await apiRequest(`/notifications/${encodeURIComponent(item.id)}/read`, { method: 'PATCH', body: {} });
        activity.setNotifications(items => items.map(candidate => candidate.id === item.id ? { ...candidate, readAt: new Date().toISOString() } : candidate));
      }
      let destination = destinationFor(item, role);
      if (!destination && item.payload?.gameRoomId && role === 'vendor') {
        const conversations = await apiRequest('/conversations');
        activity.setConversations(Array.isArray(conversations) ? conversations : []);
        const group = conversations.find(conversation => conversation.gameRoom?.id === item.payload.gameRoomId);
        if (group) destination = `/vendor/chat/${group.id}`;
      }
      if (destination) navigate(destination);
      else setActionError('This update does not have a destination in the current web app.');
    } catch (error) { setActionError(error.message); }
  }

  async function openChat(conversation) {
    setActionError('');
    try {
      await apiRequest('/notifications/read-all', { method: 'POST', body: { conversationId: conversation.id } });
      activity.setConversations(items => items.map(item => item.id === conversation.id ? { ...item, unreadCount: 0 } : item));
      navigate(`/${role}/chat/${conversation.id}`);
    } catch (error) { setActionError(error.message); }
  }

  return <WorkspaceFrame role={role}>
    <section className="activity-page">
      <header className="activity-heading">
        <div><p className="account-kicker">{role === 'vendor' ? 'Venue activity' : 'PlaySpot activity'}</p><h1>Notifications</h1><p className="account-subtitle">Bookings, registrations and customer conversations, kept in sync with the server.</p></div>
        <Button variant="secondary" onClick={activity.load} disabled={activity.loading}>{activity.loading ? 'Refreshing…' : 'Refresh'}</Button>
      </header>
      <div className="activity-tabs" role="tablist" aria-label="Activity type">
        <button role="tab" aria-selected={tab === 'UPDATES'} className={tab === 'UPDATES' ? 'active' : ''} onClick={() => setTab('UPDATES')}><span className="activity-tab-icon activity-bell" aria-hidden="true" /> Updates{unreadUpdates > 0 && <b>{unreadUpdates > 99 ? '99+' : unreadUpdates}</b>}</button>
        <button role="tab" aria-selected={tab === 'CHATS'} className={tab === 'CHATS' ? 'active' : ''} onClick={() => setTab('CHATS')}><span className="activity-tab-icon activity-chat-icon" aria-hidden="true" /> Chats{unreadChats > 0 && <b>{unreadChats > 99 ? '99+' : unreadChats}</b>}</button>
      </div>
      {(activity.error || actionError) && <div className="form-message form-message-error" role="alert">{actionError || activity.error}</div>}
      {activity.loading ? <Card className="activity-empty">Loading activity…</Card> : tab === 'UPDATES' ? <>
        <div className="activity-list-heading"><p>New bookings, team registrations, reviews and room activity.</p>{unreadUpdates > 0 && <Button variant="quiet" onClick={() => markCategoryRead('UPDATES')}>Mark updates as read</Button>}</div>
        {updates.length ? <div className="activity-list">{updates.map(item => {
          const destination = destinationFor(item, role);
          return <button type="button" key={item.id} className={`activity-row ${item.readAt ? 'is-read' : 'is-unread'}`} onClick={() => openUpdate(item)}>
            <span className="activity-icon" aria-hidden="true">{notificationGlyph(item)}</span>
            <span className="activity-copy"><span className="activity-row-title">{item.title}</span><span className="activity-row-body">{item.body}</span><span className="activity-row-meta">{shortTime(item.createdAt)}{destination ? ' · Open details' : ''}</span></span>
            {!item.readAt && <span className="unread-dot" aria-label="Unread" />}
          </button>;
        })}</div> : <Card className="activity-empty"><h2>No updates yet</h2><p>New bookings, registrations and venue activity will appear here.</p></Card>}
      </> : <>
        <div className="activity-list-heading"><p>Customer and community conversations · newest activity first.</p>{unreadChats > 0 && <Button variant="quiet" onClick={() => markCategoryRead('CHATS')}>Mark chats as read</Button>}</div>
        {chats.length ? <div className="activity-list">{chats.map(item => <button type="button" key={item.id} className={`chat-row ${item.unreadCount ? 'is-unread' : ''}`} onClick={() => openChat(item)}>
          <span className={`chat-avatar ${item.group ? 'group' : ''}`} aria-hidden="true">{item.group ? '♧' : item.displayTitle.trim().slice(0, 1).toUpperCase()}</span>
          <span className="chat-copy"><span className="chat-heading"><strong>{item.displayTitle}</strong><time>{shortTime(item.activityAt)}</time></span><span className="chat-preview">{item.preview}</span><span className="chat-subtitle">{item.subtitle}</span></span>
          {item.unreadCount > 0 && <span className="chat-unread-count">{item.unreadCount > 99 ? '99+' : item.unreadCount}</span>}
        </button>)}</div> : <Card className="activity-empty"><h2>No chats yet</h2><p>Player messages and game room or tournament groups will appear here.</p></Card>}
      </>}
      <p className="activity-footnote">Unread counts are saved by PlaySpot. Opening a chat marks that conversation read on the server.</p>
    </section>
  </WorkspaceFrame>;
}

function setNotificationsRead(activity, ids) {
  const readAt = new Date().toISOString();
  const idSet = new Set(ids);
  activity.setNotifications(items => items.map(item => idSet.has(item.id) ? { ...item, readAt } : item));
}
function setConversationsRead(activity) {
  activity.setConversations(items => items.map(item => ({ ...item, unreadCount: 0 })));
}

export function ConversationPage({ role = 'player' }) {
  const { conversationId } = useParams();
  const socketRef = useRef(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [historyReady, setHistoryReady] = useState(false);
  const [realtime, setRealtime] = useState('connecting');
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      await apiRequest('/notifications/read-all', { method: 'POST', body: { conversationId } });
      const result = await apiRequest(`/conversations/${encodeURIComponent(conversationId)}/messages?limit=100`);
      setMessages(Array.isArray(result) ? result : result?.messages || []);
    } catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); setHistoryReady(true); }
  }, [conversationId]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!historyReady || !getAccessToken()) return undefined;
    let active = true;
    let authRetrying = false;
    let socket;
    import('socket.io-client').then(({ io }) => {
      if (!active) return;
      socket = io(getSocketUrl(), { auth: { token: getAccessToken() }, reconnection: true, reconnectionAttempts: 8, timeout: 10000 });
      socketRef.current = socket;
      const joinConversation = () => socket.emit('chat:join', { conversationId }, response => {
        if (!active) return;
        if (response?.success) setRealtime('connected');
        else { setRealtime('offline'); setError('Live chat could not join this conversation. You can still send messages.'); }
      });
      const receiveMessage = message => setMessages(current => current.some(item => item.id === message?.id) ? current : [...current, message]);
      const onConnect = () => { setRealtime('connecting'); joinConversation(); };
      const onDisconnect = () => { if (active) setRealtime('offline'); };
      const onConnectError = async () => {
        if (!active) return;
        setRealtime('offline');
        if (authRetrying) return;
        authRetrying = true;
        try {
          await apiRequest('/auth/me');
          if (active && getAccessToken()) { socket.auth = { token: getAccessToken() }; socket.connect(); }
        } catch { /* Persisted REST history and sending remain available. */ }
      };
      socket.on('connect', onConnect);
      socket.on('disconnect', onDisconnect);
      socket.on('connect_error', onConnectError);
      socket.on('chat:message:new', receiveMessage);
    }).catch(() => { if (active) setRealtime('offline'); });
    return () => { active = false; socket?.removeAllListeners(); socket?.disconnect(); socketRef.current = null; };
  }, [conversationId, historyReady]);
  async function send(event) {
    event.preventDefault();
    if (!draft.trim()) return;
    setSending(true);
    setError('');
    try {
      const body = draft.trim();
      // Socket.IO is preferred when available; REST remains the supported fallback.
      // The live server validates membership and message content on the same backend service.
      if (realtime === 'connected') {
        const socket = socketRef.current;
        if (socket?.connected) {
          const response = await new Promise((resolve, reject) => socket.timeout(8000).emit('chat:message', { conversationId, body }, (timeoutError, result) => timeoutError ? reject(timeoutError) : resolve(result)));
          if (!response?.success || !response.data) throw new Error('The message was not accepted. Please try again.');
          setMessages(current => current.some(item => item.id === response.data.id) ? current : [...current, response.data]);
          setDraft('');
          return;
        }
      }
      await apiRequest(`/conversations/${encodeURIComponent(conversationId)}/messages`, { method: 'POST', body: { body } });
      setDraft('');
      await load();
    } catch (requestError) { setError(requestError.message); }
    finally { setSending(false); }
  }
  return <WorkspaceFrame role={role}><section className="feature-page conversation-page">
    <Link className="back-link" to={`/${role}/notifications`}>← Notifications and chats</Link>
    <div className="feature-heading"><div><p className="account-kicker">Persisted PlaySpot chat</p><h1>Conversation</h1><p className="account-subtitle">Messages load from the server and refresh after sending.</p></div><Button variant="secondary" onClick={load} disabled={loading}>Refresh</Button></div>
    <p className={`chat-connection-status ${realtime === 'connected' ? 'is-connected' : ''}`} role="status"><span aria-hidden="true" />{realtime === 'connected' ? 'Live chat connected' : realtime === 'connecting' ? 'Connecting to live chat…' : 'Live chat unavailable · messages use server sync'}</p>
    {error && <div role="alert" className="form-message form-message-error">{error} <button type="button" className="text-button" onClick={load}>Try again</button></div>}
    {loading ? <Card className="feature-card">Loading messages…</Card> : <Card className="feature-card conversation-card">
      <div className="chat-messages" aria-live="polite">{messages.length ? messages.map(message => <article key={message.id} className="message-bubble"><strong>{message.senderName || 'PlaySpot member'}</strong><time dateTime={message.createdAt}>{shortTime(message.createdAt)}</time><p>{message.body}</p></article>) : <p className="empty-inline">No messages in this conversation yet.</p>}</div>
      <form className="conversation-form" onSubmit={send}><label htmlFor="conversation-message">Message</label><textarea id="conversation-message" value={draft} maxLength={4000} rows={3} onChange={event => setDraft(event.target.value)} required placeholder="Write a message…" /><Button disabled={sending || !draft.trim()}>{sending ? 'Sending…' : 'Send message'}</Button></form>
    </Card>}
  </section></WorkspaceFrame>;
}
