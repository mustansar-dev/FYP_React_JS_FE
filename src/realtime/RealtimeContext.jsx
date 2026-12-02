import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { roleName, useAuth } from '../auth/AuthContext';
import { apiRequest, getAccessToken, getSocketUrl } from '../services/apiClient';

const RealtimeContext = createContext(null);
const EMPTY_SUMMARY = { updates: 0, chatMessages: 0, chatConversations: 0 };
const BASE_TITLE = 'PlaySpot PK';
const NOTIFY_PREF = 'playspot-web.desktop-notifications';

function readNotifyPref() { try { return window.localStorage.getItem(NOTIFY_PREF) !== 'off'; } catch { return true; } }
function notificationsSupported() { return typeof window !== 'undefined' && 'Notification' in window; }

function targetPath(notification, role) {
  const payload = notification?.payload || {};
  if (notification?.type === 'CHAT' && payload.conversationId) return `/${role}/chat/${payload.conversationId}`;
  if (payload.tournamentId) return `/${role}/tournaments/${payload.tournamentId}`;
  if (payload.gameRoomId && role === 'player') return `/player/rooms/${payload.gameRoomId}`;
  if (payload.bookingId) return `/${role}/bookings/${payload.bookingId}`;
  return `/${role}/notifications`;
}

/**
 * One live connection per signed-in tab. It keeps the sidebar badges, the tab title and desktop
 * notifications up to date, and the Chats screen reuses it for messages and read receipts.
 */
export function RealtimeProvider({ children }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const role = roleName(user?.role);
  const [socket, setSocket] = useState(null);
  const [status, setStatus] = useState('offline');
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [permission, setPermission] = useState(() => notificationsSupported() ? window.Notification.permission : 'unsupported');
  const [desktopEnabled, setDesktopEnabled] = useState(readNotifyPref);
  const activeConversationRef = useRef(null);
  const summaryTimer = useRef(null);
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  const refreshSummary = useCallback(async () => {
    if (!getAccessToken()) return;
    try { setSummary({ ...EMPTY_SUMMARY, ...(await apiRequest('/notifications/summary')) }); }
    catch { /* Badges refresh again on the next event or focus. */ }
  }, []);

  const scheduleSummary = useCallback(() => {
    clearTimeout(summaryTimer.current);
    summaryTimer.current = setTimeout(refreshSummary, 250);
  }, [refreshSummary]);

  const setActiveConversation = useCallback(conversationId => { activeConversationRef.current = conversationId || null; }, []);

  const showDesktopNotification = useCallback(notification => {
    if (!notificationsSupported() || window.Notification.permission !== 'granted' || !readNotifyPref()) return;
    const conversationId = notification?.payload?.conversationId;
    const looking = document.visibilityState === 'visible' && document.hasFocus();
    if (looking && (notification.type !== 'CHAT' || activeConversationRef.current === conversationId)) return;
    if (looking && notification.type !== 'CHAT') return;
    try {
      const popup = new window.Notification(notification.title || BASE_TITLE, {
        body: notification.body || '', tag: conversationId ? `chat:${conversationId}` : notification.id, icon: '/favicon.png',
      });
      popup.onclick = () => { window.focus(); navigateRef.current(targetPath(notification, roleName(user?.role) || 'player')); popup.close(); };
    } catch { /* Some browsers only allow notifications from a service worker. */ }
  }, [user?.role]);

  // Connect while signed in.
  useEffect(() => {
    if (!user?.id) { setSocket(null); setStatus('offline'); setSummary(EMPTY_SUMMARY); return undefined; }
    let active = true;
    let current;
    let retried = false;
    refreshSummary();
    import('socket.io-client').then(({ io }) => {
      if (!active) return;
      current = io(getSocketUrl(), { auth: { token: getAccessToken() }, reconnection: true, reconnectionAttempts: Infinity, reconnectionDelayMax: 15000, timeout: 10000 });
      setStatus('connecting');
      setSocket(current);
      current.on('connect', () => { if (active) { setStatus('connected'); retried = false; refreshSummary(); } });
      current.on('disconnect', () => { if (active) setStatus('offline'); });
      current.on('connect_error', async () => {
        if (!active) return;
        setStatus('offline');
        if (retried) return;
        retried = true;
        try {
          await apiRequest('/auth/me'); // refreshes the access token when it has expired
          if (active && getAccessToken()) { current.auth = { token: getAccessToken() }; current.connect(); }
        } catch { /* Everything still works over REST until the connection comes back. */ }
      });
      current.io.on('reconnect_attempt', () => { current.auth = { token: getAccessToken() }; });
      current.on('notification:new', notification => {
        if (!active) return;
        scheduleSummary();
        showDesktopNotification(notification);
      });
      current.on('chat:read', event => { if (active && event?.userId === user.id) scheduleSummary(); });
    }).catch(() => { if (active) setStatus('offline'); });
    const onFocus = () => { if (document.visibilityState === 'visible') refreshSummary(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    const poll = setInterval(refreshSummary, 60_000);
    return () => {
      active = false;
      clearInterval(poll);
      clearTimeout(summaryTimer.current);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
      current?.removeAllListeners();
      current?.disconnect();
      setSocket(null);
    };
  }, [user?.id, refreshSummary, scheduleSummary, showDesktopNotification]);

  // Unread count in the browser tab title, like other messaging apps.
  const unreadTotal = summary.updates + summary.chatMessages;
  useEffect(() => {
    document.title = unreadTotal > 0 ? `(${unreadTotal > 99 ? '99+' : unreadTotal}) ${BASE_TITLE}` : BASE_TITLE;
  }, [unreadTotal]);

  const enableDesktopNotifications = useCallback(async () => {
    if (!notificationsSupported()) return 'unsupported';
    try { window.localStorage.setItem(NOTIFY_PREF, 'on'); } catch { /* optional */ }
    setDesktopEnabled(true);
    const result = window.Notification.permission === 'default' ? await window.Notification.requestPermission() : window.Notification.permission;
    setPermission(result);
    return result;
  }, []);

  const disableDesktopNotifications = useCallback(() => {
    try { window.localStorage.setItem(NOTIFY_PREF, 'off'); } catch { /* optional */ }
    setDesktopEnabled(false);
  }, []);

  const value = useMemo(() => ({
    socket, status, summary, refreshSummary, setActiveConversation, role,
    desktop: { supported: notificationsSupported(), permission, enabled: desktopEnabled && permission === 'granted', wanted: desktopEnabled },
    enableDesktopNotifications, disableDesktopNotifications,
  }), [socket, status, summary, refreshSummary, setActiveConversation, role, permission, desktopEnabled, enableDesktopNotifications, disableDesktopNotifications]);
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

const FALLBACK = {
  socket: null, status: 'offline', summary: EMPTY_SUMMARY, refreshSummary: async () => {}, setActiveConversation: () => {},
  desktop: { supported: false, permission: 'unsupported', enabled: false, wanted: false },
  enableDesktopNotifications: async () => 'unsupported', disableDesktopNotifications: () => {},
};

export function useRealtime() {
  return useContext(RealtimeContext) || FALLBACK;
}
