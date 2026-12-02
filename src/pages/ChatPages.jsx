import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import WorkspaceFrame from '../components/WorkspaceFrame';
import UserAvatar from '../components/UserAvatar';
import { apiBlob, apiRequest } from '../services/apiClient';
import { useRealtime } from '../realtime/RealtimeContext';

const MAX_FILES = 4;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,application/pdf,text/plain,.docx,.xlsx,.pptx';
const PAGE_SIZE = 50;
const NO_FILES = [];
const blobCache = new Map();
const formatSize = bytes => bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

async function attachmentUrl(path) {
  if (!blobCache.has(path)) blobCache.set(path, apiBlob(path).then(blob => URL.createObjectURL(blob)).catch(error => { blobCache.delete(path); throw error; }));
  return blobCache.get(path);
}

function AttachmentView({ attachment }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const image = attachment.kind === 'IMAGE';
  useEffect(() => {
    if (!image) return undefined;
    let active = true;
    attachmentUrl(attachment.path).then(value => { if (active) setUrl(value); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attachment.path, image]);
  async function download(event) {
    event.preventDefault();
    try {
      const href = await attachmentUrl(attachment.path);
      const link = document.createElement('a'); link.href = href; link.download = attachment.fileName; document.body.append(link); link.click(); link.remove();
    } catch { setFailed(true); }
  }
  if (image) return url ? <a className="wa-attachment-image" href={url} target="_blank" rel="noreferrer" title={`Open ${attachment.fileName}`}><img src={url} alt={attachment.fileName} /></a>
    : <span className="wa-attachment-image is-loading">{failed ? 'Photo unavailable' : 'Loading photo…'}</span>;
  return <a href={attachment.path} className="wa-attachment-file" onClick={download} title={`Download ${attachment.fileName}`}>
    <span className="wa-file-icon" aria-hidden="true">{attachment.mimeType === 'application/pdf' ? 'PDF' : attachment.fileName.split('.').pop()?.slice(0, 4).toUpperCase() || 'FILE'}</span>
    <span><strong>{attachment.fileName}</strong><small>{failed ? 'Download failed — try again' : formatSize(attachment.sizeBytes)}</small></span>
  </a>;
}

function Ticks({ read }) {
  return <span className={`wa-ticks${read ? ' is-read' : ''}`} aria-label={read ? 'Read' : 'Sent'} title={read ? 'Read' : 'Sent'}>
    <svg viewBox="0 0 18 12" aria-hidden="true"><path d="M1 6.5 4.5 10 11 2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />{read && <path d="M7 10 13.5 2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />}</svg>
  </span>;
}

const lastChatKey = userId => `playspot-web.last-chat.${userId}`;
function readLastChat(userId) { try { return window.localStorage.getItem(lastChatKey(userId)) || ''; } catch { return ''; } }
function writeLastChat(userId, conversationId) {
  try {
    if (conversationId) window.localStorage.setItem(lastChatKey(userId), conversationId);
    else window.localStorage.removeItem(lastChatKey(userId));
  } catch { /* Browser storage is optional; the URL still selects the chat. */ }
}

const kindOf = conversation => String(conversation?.kind || '').toUpperCase();
const isGroup = conversation => ['GAME_ROOM', 'TOURNAMENT'].includes(kindOf(conversation));
const activityAt = conversation => conversation.lastMessage?.createdAt || conversation.updatedAt || '';

function chatTitle(conversation, userId) {
  if (isGroup(conversation)) return conversation.title || (kindOf(conversation) === 'TOURNAMENT' ? 'Tournament group' : 'Game room');
  const other = (conversation.members || []).find(member => member.id !== userId);
  return other?.name || conversation.playerName || conversation.title || 'Conversation';
}
function chatPartner(conversation, userId) {
  return isGroup(conversation) ? null : (conversation.members || []).find(member => member.id !== userId) || null;
}
function chatContext(conversation, role) {
  const kind = kindOf(conversation);
  if (kind === 'GAME_ROOM') return `Game room${conversation.venueName ? ` · ${conversation.venueName}` : ''}`;
  if (kind === 'TOURNAMENT') return `Tournament group${conversation.venueName ? ` · ${conversation.venueName}` : ''}`;
  if (kind === 'SUPPORT') return 'PlaySpot support';
  if (conversation.venueName) return role === 'vendor' ? `Customer · ${conversation.venueName}` : conversation.venueName;
  return 'Direct chat';
}
function chatPreview(conversation, userId) {
  const latest = conversation.lastMessage;
  if (!latest) return isGroup(conversation) ? 'You were added to this group' : 'No messages yet';
  const mine = latest.senderUserId === userId;
  const sender = mine ? 'You' : isGroup(conversation) ? (latest.senderName || 'Member').split(' ')[0] : '';
  const attachment = latest.attachmentKind === 'IMAGE' ? '📷 Photo' : latest.attachmentKind === 'FILE' ? '📄 Document' : '';
  const text = String(latest.body || '').replace(/\s+/g, ' ').trim();
  return `${sender ? `${sender}: ` : ''}${attachment && text ? `${attachment} · ${text}` : attachment || text}`;
}
function memberLine(conversation, userId) {
  const names = (conversation.members || []).map(member => member.id === userId ? 'You' : member.name).filter(Boolean);
  if (!names.length) return '';
  const visible = names.slice(0, 5).join(', ');
  return names.length > 5 ? `${visible} +${names.length - 5}` : visible;
}

function dayKey(value) { const date = new Date(value); return Number.isNaN(date.getTime()) ? '' : date.toDateString(); }
function dayLabel(value) {
  const date = new Date(value); const today = new Date(); const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
}
function clock(value) { const date = new Date(value); return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
function listTime(value) {
  const date = new Date(value); if (Number.isNaN(date.getTime())) return '';
  const now = new Date(); const yesterday = new Date(); yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return clock(value);
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  if (now - date < 6 * 86_400_000) return date.toLocaleDateString([], { weekday: 'long' });
  return date.toLocaleDateString([], { day: 'numeric', month: 'numeric', year: '2-digit' });
}
function mergeMessages(current, incoming) {
  const byId = new Map((current || []).map(item => [item.id, item]));
  (incoming || []).forEach(item => { if (item?.id) byId.set(item.id, item); });
  return [...byId.values()].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)) || String(a.id).localeCompare(String(b.id)));
}

function relatedLink(conversation, role) {
  const kind = kindOf(conversation);
  if (kind === 'GAME_ROOM' && role === 'player' && conversation.gameRoom?.id) return { to: `/player/rooms/${conversation.gameRoom.id}`, label: 'View room' };
  if (kind === 'TOURNAMENT' && conversation.tournament?.id) return { to: `/${role}/tournaments/${conversation.tournament.id}`, label: 'View tournament' };
  if (kind === 'VENUE_VENDOR' && role === 'player' && conversation.venueId) return { to: `/player/venues/${conversation.venueId}`, label: 'View venue' };
  return null;
}

const FILTERS = [['ALL', 'All'], ['UNREAD', 'Unread'], ['GROUPS', 'Groups'], ['DIRECT', 'Direct']];

export function ChatsPage({ role }) {
  const { conversationId: selectedId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { socket, status: realtime, setActiveConversation, refreshSummary } = useRealtime();
  const userId = user?.id;
  const basePath = `/${role}/chat`;

  const [conversations, setConversations] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [messagesById, setMessagesById] = useState({});
  const [hasMoreById, setHasMoreById] = useState({});
  const [readersById, setReadersById] = useState({});
  const [olderLoading, setOlderLoading] = useState(false);
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadError, setThreadError] = useState('');
  const [drafts, setDrafts] = useState({});
  const [files, setFiles] = useState({});
  const [sending, setSending] = useState(false);
  const [dragging, setDragging] = useState(false);

  const joinedRef = useRef(new Set());
  const listRef = useRef([]);
  const selectedRef = useRef(selectedId);
  const userIdRef = useRef(userId);
  const scrollRef = useRef(null);
  const composerRef = useRef(null);
  const fileInputRef = useRef(null);
  const stickToBottom = useRef(true);
  const restoreScroll = useRef(null);
  const readTimer = useRef(null);
  const reloadTimer = useRef(null);
  userIdRef.current = userId;

  // Remember the open chat so the Chats menu item reopens it, like WhatsApp Web.
  useEffect(() => {
    if (!userId) return;
    if (selectedId) { writeLastChat(userId, selectedId); return; }
    const last = readLastChat(userId);
    if (last) navigate(`${basePath}/${last}`, { replace: true });
  }, [selectedId, userId, basePath, navigate]);

  useEffect(() => { setActiveConversation(selectedId || null); return () => setActiveConversation(null); }, [selectedId, setActiveConversation]);

  const mergeReaders = useCallback((conversationId, entries) => {
    setReadersById(current => {
      const next = { ...(current[conversationId] || {}) };
      entries.forEach(({ userId: memberId, lastReadAt }) => {
        if (!memberId || !lastReadAt) return;
        if (!next[memberId] || String(lastReadAt) > String(next[memberId])) next[memberId] = lastReadAt;
      });
      return { ...current, [conversationId]: next };
    });
  }, []);

  const loadList = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setListLoading(true);
    try {
      const rows = await apiRequest('/conversations');
      const list = Array.isArray(rows) ? rows : [];
      setConversations(list);
      list.forEach(item => mergeReaders(item.id, (item.members || []).map(member => ({ userId: member.id, lastReadAt: member.lastReadAt }))));
      setListError('');
    } catch (requestError) { setListError(requestError.message); }
    finally { setListLoading(false); }
  }, [mergeReaders]);

  const scheduleListReload = useCallback(() => {
    clearTimeout(reloadTimer.current);
    reloadTimer.current = setTimeout(() => loadList({ quiet: true }), 400);
  }, [loadList]);

  const markRead = useCallback(async conversationId => {
    setConversations(items => items.map(item => item.id === conversationId ? { ...item, unreadCount: 0 } : item));
    try { await apiRequest(`/conversations/${encodeURIComponent(conversationId)}/read`, { method: 'POST', body: {} }); refreshSummary(); }
    catch { /* Unread counts refresh from the server next time the list loads. */ }
  }, [refreshSummary]);

  const scheduleMarkRead = useCallback(conversationId => {
    clearTimeout(readTimer.current);
    readTimer.current = setTimeout(() => markRead(conversationId), 600);
  }, [markRead]);

  const joinRoom = useCallback(conversationId => {
    if (!socket?.connected || !conversationId || joinedRef.current.has(conversationId)) return;
    joinedRef.current.add(conversationId);
    socket.emit('chat:join', { conversationId }, response => { if (!response?.success) joinedRef.current.delete(conversationId); });
  }, [socket]);

  const receiveMessage = useCallback(message => {
    if (!message?.id || !message.conversationId) return;
    const conversationId = message.conversationId;
    const viewing = selectedRef.current === conversationId && document.visibilityState === 'visible';
    const mine = message.senderUserId === userIdRef.current;
    setMessagesById(current => (current[conversationId] || selectedRef.current === conversationId)
      ? { ...current, [conversationId]: mergeMessages(current[conversationId], [message]) } : current);
    if (!listRef.current.some(item => item.id === conversationId)) { scheduleListReload(); return; }
    setConversations(items => items.map(item => {
      if (item.id !== conversationId) return item;
      const alreadyLatest = item.lastMessage?.id === message.id;
      return {
        ...item, updatedAt: message.createdAt,
        lastMessage: { id: message.id, body: message.body, senderUserId: message.senderUserId, senderName: message.senderName, createdAt: message.createdAt, attachmentKind: message.attachments?.[0]?.kind || null },
        unreadCount: viewing || mine ? 0 : Number(item.unreadCount || 0) + (alreadyLatest ? 0 : 1),
      };
    }));
    if (viewing && !mine) scheduleMarkRead(conversationId);
  }, [scheduleListReload, scheduleMarkRead]);

  useEffect(() => {
    loadList();
    const onFocus = () => {
      if (document.visibilityState !== 'visible') return;
      loadList({ quiet: true });
      if (selectedRef.current) scheduleMarkRead(selectedRef.current);
    };
    window.addEventListener('focus', onFocus);
    return () => { window.removeEventListener('focus', onFocus); clearTimeout(readTimer.current); clearTimeout(reloadTimer.current); };
  }, [loadList, scheduleMarkRead]);

  useEffect(() => {
    listRef.current = conversations;
    conversations.forEach(item => joinRoom(item.id));
  }, [conversations, joinRoom]);

  // The page shares the tab's live connection: join every chat so previews and read receipts update instantly.
  useEffect(() => {
    if (!socket) return undefined;
    const onConnect = () => {
      joinedRef.current = new Set();
      listRef.current.forEach(item => joinRoom(item.id));
      if (selectedRef.current) joinRoom(selectedRef.current);
    };
    const onRead = event => { if (event?.conversationId) mergeReaders(event.conversationId, [event]); };
    const onNotification = notification => {
      if (notification?.type !== 'CHAT') return;
      const conversationId = notification.payload?.conversationId;
      if (conversationId && !listRef.current.some(item => item.id === conversationId)) scheduleListReload();
    };
    if (socket.connected) onConnect();
    socket.on('connect', onConnect);
    socket.on('chat:message:new', receiveMessage);
    socket.on('chat:read', onRead);
    socket.on('notification:new', onNotification);
    return () => {
      socket.off('connect', onConnect);
      socket.off('chat:message:new', receiveMessage);
      socket.off('chat:read', onRead);
      socket.off('notification:new', onNotification);
      joinedRef.current = new Set();
    };
  }, [socket, joinRoom, receiveMessage, mergeReaders, scheduleListReload]);

  const loadThread = useCallback(async conversationId => {
    setThreadLoading(true); setThreadError('');
    try {
      const { data, meta } = await apiRequest(`/conversations/${encodeURIComponent(conversationId)}/messages?limit=${PAGE_SIZE}`, { withMeta: true });
      const rows = Array.isArray(data) ? data : [];
      setMessagesById(current => ({ ...current, [conversationId]: mergeMessages(current[conversationId], rows) }));
      setHasMoreById(current => ({ ...current, [conversationId]: Boolean(meta?.hasMore) }));
      if (Array.isArray(meta?.readers)) mergeReaders(conversationId, meta.readers);
      setConversations(items => items.map(item => item.id === conversationId ? { ...item, unreadCount: 0 } : item));
      refreshSummary();
    } catch (requestError) { if (selectedRef.current === conversationId) setThreadError(requestError.message); }
    finally { if (selectedRef.current === conversationId) setThreadLoading(false); }
  }, [mergeReaders, refreshSummary]);

  const loadOlder = useCallback(async () => {
    const conversationId = selectedRef.current;
    const current = messagesById[conversationId] || [];
    if (!conversationId || olderLoading || !hasMoreById[conversationId] || !current.length) return;
    setOlderLoading(true);
    const element = scrollRef.current;
    restoreScroll.current = element ? { height: element.scrollHeight, top: element.scrollTop } : null;
    try {
      const { data, meta } = await apiRequest(`/conversations/${encodeURIComponent(conversationId)}/messages?limit=${PAGE_SIZE}&before=${encodeURIComponent(current[0].createdAt)}`, { withMeta: true });
      stickToBottom.current = false;
      setMessagesById(state => ({ ...state, [conversationId]: mergeMessages(state[conversationId], Array.isArray(data) ? data : []) }));
      setHasMoreById(state => ({ ...state, [conversationId]: Boolean(meta?.hasMore) }));
    } catch (requestError) { restoreScroll.current = null; setThreadError(requestError.message); }
    finally { setOlderLoading(false); }
  }, [messagesById, hasMoreById, olderLoading]);

  useEffect(() => {
    selectedRef.current = selectedId;
    stickToBottom.current = true;
    setThreadError('');
    if (!selectedId) { setThreadLoading(false); return; }
    loadThread(selectedId);
    joinRoom(selectedId);
    window.setTimeout(() => composerRef.current?.focus(), 0);
  }, [selectedId, loadThread, joinRoom]);

  const messages = useMemo(() => messagesById[selectedId] || [], [messagesById, selectedId]);
  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    if (restoreScroll.current) {
      element.scrollTop = element.scrollHeight - restoreScroll.current.height + restoreScroll.current.top;
      restoreScroll.current = null;
    } else if (stickToBottom.current) element.scrollTop = element.scrollHeight;
  }, [messages, selectedId, threadLoading]);

  const rows = useMemo(() => conversations
    .map(item => ({
      ...item, displayTitle: chatTitle(item, userId), partner: chatPartner(item, userId), group: isGroup(item),
      preview: chatPreview(item, userId), context: chatContext(item, role), at: activityAt(item), unread: Number(item.unreadCount || 0),
    }))
    .sort((a, b) => String(b.at).localeCompare(String(a.at))), [conversations, userId, role]);
  const visibleRows = rows.filter(item => {
    if (filter === 'UNREAD' && !item.unread) return false;
    if (filter === 'GROUPS' && !item.group) return false;
    if (filter === 'DIRECT' && item.group) return false;
    const text = query.trim().toLowerCase();
    return !text || `${item.displayTitle} ${item.preview} ${item.context}`.toLowerCase().includes(text);
  });
  const totalUnread = rows.reduce((sum, item) => sum + item.unread, 0);
  const selected = rows.find(item => item.id === selectedId) || null;
  const missing = Boolean(selectedId) && !listLoading && !listError && !selected;
  const draft = drafts[selectedId] || '';
  const pending = files[selectedId] || NO_FILES;
  const related = selected ? relatedLink(selected, role) : null;
  const readers = readersById[selectedId] || {};
  const otherMembers = (selected?.members || []).filter(member => member.id !== userId);
  const readByAll = createdAt => otherMembers.length > 0 && otherMembers.every(member => readers[member.id] && String(readers[member.id]) >= String(createdAt));
  const readCount = createdAt => otherMembers.filter(member => readers[member.id] && String(readers[member.id]) >= String(createdAt)).length;

  useEffect(() => { if (missing && userId) writeLastChat(userId, ''); }, [missing, userId]);

  function openChat(conversationId) { if (conversationId !== selectedId) navigate(`${basePath}/${conversationId}`); }
  function closeChat() { if (userId) writeLastChat(userId, ''); navigate(basePath); }
  function setDraft(value) { setDrafts(current => ({ ...current, [selectedId]: value })); }
  function onScroll(event) {
    const element = event.currentTarget;
    stickToBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < 90;
    if (element.scrollTop < 60) loadOlder();
  }

  function addFiles(list) {
    const incoming = [...(list || [])];
    if (!incoming.length || !selectedId) return;
    const accepted = [];
    const problems = [];
    incoming.forEach(file => {
      if (file.size > MAX_FILE_BYTES) problems.push(`${file.name} is larger than 5 MB.`);
      else if (file.size === 0) problems.push(`${file.name} is empty.`);
      else accepted.push(file);
    });
    setFiles(current => {
      const merged = [...(current[selectedId] || []), ...accepted];
      if (merged.length > MAX_FILES) problems.push(`You can attach up to ${MAX_FILES} files per message.`);
      return { ...current, [selectedId]: merged.slice(0, MAX_FILES) };
    });
    setThreadError(problems.join(' '));
    composerRef.current?.focus();
  }
  function removeFile(index) { setFiles(current => ({ ...current, [selectedId]: (current[selectedId] || []).filter((_, position) => position !== index) })); }

  async function send(event) {
    event?.preventDefault();
    const conversationId = selectedId;
    const body = (drafts[conversationId] || '').trim();
    const attachments = files[conversationId] || [];
    if (!conversationId || (!body && !attachments.length) || sending) return;
    setSending(true); setThreadError('');
    try {
      let message;
      if (attachments.length) {
        const form = new FormData();
        if (body) form.append('body', body);
        attachments.forEach(file => form.append('files', file, file.name));
        message = await apiRequest(`/conversations/${encodeURIComponent(conversationId)}/messages`, { method: 'POST', body: form, timeoutMs: 60000 });
      } else if (socket?.connected) {
        const response = await new Promise((resolve, reject) => socket.timeout(8000).emit('chat:message', { conversationId, body }, (timeoutError, result) => timeoutError ? reject(new Error('The live chat did not confirm the message. Check the chat before sending again.')) : resolve(result)));
        if (!response?.success || !response.data) throw new Error('The message was not accepted. Please try again.');
        message = response.data;
      } else {
        message = await apiRequest(`/conversations/${encodeURIComponent(conversationId)}/messages`, { method: 'POST', body: { body } });
      }
      setDrafts(current => ({ ...current, [conversationId]: '' }));
      setFiles(current => ({ ...current, [conversationId]: [] }));
      stickToBottom.current = true;
      receiveMessage(message);
      composerRef.current?.focus();
    } catch (requestError) { setThreadError(requestError.message || 'The message could not be sent.'); }
    finally { setSending(false); }
  }

  function onComposerKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send(); }
  }
  function onPaste(event) {
    const pasted = [...(event.clipboardData?.files || [])];
    if (pasted.length) { event.preventDefault(); addFiles(pasted); }
  }

  useEffect(() => {
    const element = composerRef.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${Math.min(element.scrollHeight, 140)}px`;
  }, [draft, selectedId]);

  const previews = useMemo(() => pending.map(file => ({ file, url: file.type.startsWith('image/') ? URL.createObjectURL(file) : '' })), [pending]);
  useEffect(() => () => previews.forEach(item => item.url && URL.revokeObjectURL(item.url)), [previews]);

  return <WorkspaceFrame role={role} mainClassName="workspace-main-flush">
    <section className={`wa-shell${selectedId ? ' has-selection' : ''}`} aria-label="Chats">
      <aside className="wa-sidebar" aria-label="Chat list">
        <header className="wa-sidebar-header">
          <div><h1>Chats</h1>{totalUnread > 0 && <span className="wa-unread-total">{totalUnread > 99 ? '99+' : totalUnread} unread</span>}</div>
          <button type="button" className="wa-icon-button" onClick={() => loadList()} disabled={listLoading} aria-label="Refresh chats" title="Refresh chats">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/></svg>
          </button>
        </header>
        <div className="wa-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m16 16 4.5 4.5"/></svg>
          <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search chats" aria-label="Search chats" />
        </div>
        <div className="wa-filters" role="group" aria-label="Filter chats">
          {FILTERS.map(([value, label]) => <button key={value} type="button" className={filter === value ? 'selected' : ''} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}
        </div>
        <div className="wa-list">
          {listError && <div className="wa-list-note is-error" role="alert">{listError} <button type="button" className="text-button" onClick={() => loadList()}>Try again</button></div>}
          {listLoading && !rows.length ? <p className="wa-list-note">Loading chats…</p> : visibleRows.length ? visibleRows.map(item => {
            const active = item.id === selectedId;
            const mineLast = item.lastMessage?.senderUserId === userId;
            return <button type="button" key={item.id} className={`wa-row${active ? ' is-active' : ''}${item.unread ? ' is-unread' : ''}`} aria-current={active ? 'true' : undefined} onClick={() => openChat(item.id)}>
              <UserAvatar person={item.partner || { name: item.displayTitle }} group={item.group} size={48} />
              <span className="wa-row-copy">
                <span className="wa-row-top"><strong>{item.displayTitle}</strong><time dateTime={item.at}>{listTime(item.at)}</time></span>
                <span className="wa-row-bottom"><span className="wa-row-preview">{mineLast && <Ticks read={(item.members || []).filter(member => member.id !== userId).every(member => { const seen = (readersById[item.id] || {})[member.id]; return seen && String(seen) >= String(item.lastMessage.createdAt); })} />}{item.preview}</span>{item.unread > 0 && <b className="wa-badge" aria-label={`${item.unread} unread`}>{item.unread > 99 ? '99+' : item.unread}</b>}</span>
                <span className="wa-row-context">{item.context}</span>
              </span>
            </button>;
          }) : <div className="wa-list-empty">{rows.length ? <><strong>No chats match</strong><p>Try another search or filter.</p></> : <><strong>No chats yet</strong><p>{role === 'vendor' ? 'Customer messages and your game room or tournament groups appear here. Open a booking to message its customer.' : 'Message a venue, join a game room or register for a tournament to start chatting.'}</p></>}</div>}
        </div>
        <p className={`wa-connection${realtime === 'connected' ? ' is-live' : ''}`} role="status"><span aria-hidden="true" />{realtime === 'connected' ? 'Live — new messages appear instantly' : realtime === 'connecting' ? 'Connecting to live chat…' : 'Offline — messages sync when you refresh'}</p>
      </aside>

      <section className={`wa-pane${dragging ? ' is-dragging' : ''}`} aria-label="Conversation"
        onDragOver={event => { if (selected && [...(event.dataTransfer?.types || [])].includes('Files')) { event.preventDefault(); setDragging(true); } }}
        onDragLeave={event => { if (event.currentTarget === event.target) setDragging(false); }}
        onDrop={event => { if (!selected) return; event.preventDefault(); setDragging(false); addFiles(event.dataTransfer?.files); }}>
        {!selectedId ? <div className="wa-placeholder">
          <span className="wa-placeholder-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/></svg></span>
          <h2>PlaySpot chats</h2>
          <p>Select a chat from the list to read and reply. You can send photos and documents, and see when your messages are read.</p>
        </div> : missing ? <div className="wa-placeholder">
          <h2>Chat not available</h2><p>This conversation was not found for your account. It may have been closed, or you left the room.</p>
          <button type="button" className="button button-secondary" onClick={closeChat}>Back to chats</button>
        </div> : <>
          <header className="wa-pane-header">
            <button type="button" className="wa-icon-button wa-back" onClick={closeChat} aria-label="Back to chat list">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5 8 12l7 7"/></svg>
            </button>
            {selected ? <UserAvatar person={selected.partner || { name: selected.displayTitle }} group={selected.group} size={42} /> : <span className="user-avatar" style={{ width: 42, height: 42 }} />}
            <div className="wa-pane-title">
              <strong>{selected?.displayTitle || 'Loading chat…'}</strong>
              <span>{selected ? (selected.group ? memberLine(selected, userId) || selected.context : selected.context) : ''}</span>
            </div>
            {related && <Link className="wa-header-link" to={related.to}>{related.label}</Link>}
            <button type="button" className="wa-icon-button" onClick={() => loadThread(selectedId)} disabled={threadLoading} aria-label="Reload messages" title="Reload messages">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/></svg>
            </button>
          </header>
          <div className="wa-messages" ref={scrollRef} onScroll={onScroll} aria-live="polite">
            {hasMoreById[selectedId] && <div className="wa-older"><button type="button" className="text-button" onClick={loadOlder} disabled={olderLoading}>{olderLoading ? 'Loading earlier messages…' : 'Load earlier messages'}</button></div>}
            {!hasMoreById[selectedId] && messages.length >= PAGE_SIZE && <p className="wa-system-note">This is the start of the conversation.</p>}
            {threadLoading && !messages.length ? <p className="wa-system-note">Loading messages…</p> : !messages.length ? <p className="wa-system-note">{selected?.group ? 'No messages yet. Say hello to the group.' : 'No messages yet. Send the first message.'}</p> : messages.map((message, index) => {
              const previous = messages[index - 1];
              const newDay = !previous || dayKey(previous.createdAt) !== dayKey(message.createdAt);
              const mine = message.senderUserId === userId;
              const firstInRun = newDay || previous.senderUserId !== message.senderUserId;
              const read = mine && readByAll(message.createdAt);
              const groupReadTitle = mine && selected?.group ? `Read by ${readCount(message.createdAt)} of ${otherMembers.length}` : undefined;
              return <Fragment key={message.id}>
                {newDay && <div className="wa-day"><span>{dayLabel(message.createdAt)}</span></div>}
                <div className={`wa-message ${mine ? 'is-mine' : 'is-theirs'}${firstInRun ? ' is-first' : ''}`}>
                  <div className={`wa-bubble${message.attachments?.length ? ' has-attachments' : ''}`}>
                    {!mine && selected?.group && firstInRun && <strong className="wa-sender">{message.senderName || 'Member'}</strong>}
                    {message.attachments?.length > 0 && <div className="wa-attachments">{message.attachments.map(attachment => <AttachmentView key={attachment.id} attachment={attachment} />)}</div>}
                    {message.body && <p>{message.body}</p>}
                    <span className="wa-meta" title={groupReadTitle}><time dateTime={message.createdAt}>{clock(message.createdAt)}</time>{mine && <Ticks read={read} />}</span>
                  </div>
                </div>
              </Fragment>;
            })}
          </div>
          {threadError && <div className="wa-error" role="alert">{threadError} <button type="button" className="text-button" onClick={() => { setThreadError(''); loadThread(selectedId); }}>Reload</button></div>}
          {previews.length > 0 && <div className="wa-pending-files" aria-label="Attachments to send">{previews.map((item, index) => <span className="wa-pending-file" key={`${item.file.name}-${index}`}>{item.url ? <img src={item.url} alt="" /> : <span className="wa-file-icon" aria-hidden="true">{item.file.name.split('.').pop()?.slice(0, 4).toUpperCase()}</span>}<span><strong>{item.file.name}</strong><small>{formatSize(item.file.size)}</small></span><button type="button" onClick={() => removeFile(index)} aria-label={`Remove ${item.file.name}`}>×</button></span>)}</div>}
          <form className="wa-composer" onSubmit={send}>
            <button type="button" className="wa-icon-button wa-attach" onClick={() => fileInputRef.current?.click()} disabled={!selected || pending.length >= MAX_FILES} aria-label="Attach photos or documents" title="Attach photos or documents (up to 4, 5 MB each)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m20.5 11.5-8.2 8.2a5.3 5.3 0 0 1-7.5-7.5l8.5-8.5a3.5 3.5 0 0 1 5 5l-8.5 8.5a1.8 1.8 0 0 1-2.5-2.5l7.8-7.8"/></svg>
            </button>
            <input ref={fileInputRef} type="file" multiple accept={ACCEPT} hidden onChange={event => { addFiles(event.target.files); event.target.value = ''; }} />
            <label className="visually-hidden" htmlFor="wa-message-input">Message</label>
            <textarea id="wa-message-input" ref={composerRef} rows={1} maxLength={4000} value={draft} disabled={!selected} placeholder={pending.length ? 'Add a caption (optional)' : 'Type a message'} onChange={event => setDraft(event.target.value)} onKeyDown={onComposerKeyDown} onPaste={onPaste} />
            <button type="submit" className="wa-send" disabled={sending || (!draft.trim() && !pending.length) || !selected} aria-label="Send message">
              {sending ? <span className="loading-spinner" aria-hidden="true" /> : <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6l-.01 6.53L15 12 3.39 13.87z"/></svg>}
            </button>
          </form>
          {dragging && <div className="wa-drop-hint" aria-hidden="true">Drop files to attach</div>}
        </>}
      </section>
    </section>
  </WorkspaceFrame>;
}
