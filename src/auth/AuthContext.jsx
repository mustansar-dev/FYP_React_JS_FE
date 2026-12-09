import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { apiRequest, clearSession, onAuthBroadcast, restoreSession, setSession, setSessionExpiredHandler } from '../services/apiClient';
import { authActions } from '../store/authSlice';

const AuthContext = createContext(null);

export function roleName(role) {
  const normalized = String(role || '').toUpperCase();
  if (normalized === 'PLAYER') return 'player';
  if (normalized === 'VENDOR') return 'vendor';
  return null;
}

export function AuthProvider({ children }) {
  const dispatch = useDispatch();

  useEffect(() => {
    let active = true;
    setSessionExpiredHandler(() => { if (active) dispatch(authActions.sessionCleared()); });
    restoreSession()
      .then(session => { if (active) dispatch(authActions.sessionRestored(session?.user || null)); })
      .catch(error => { if (active) dispatch(authActions.sessionRestoreFailed(`Your session could not be restored: ${error.message}`)); });
    // Signing in or out in one tab updates every other open tab.
    const stop = onAuthBroadcast(message => {
      if (!active) return;
      if (message?.type === 'signed-out') { clearSession(); dispatch(authActions.sessionCleared()); }
      if (message?.type === 'signed-in') restoreSession().then(session => { if (active && session?.user) dispatch(authActions.sessionRestored(session.user)); }).catch(() => {});
    });
    return () => { active = false; stop(); setSessionExpiredHandler(null); };
  }, [dispatch]);

  const acceptSession = useCallback(data => {
    const role = roleName(data?.user?.role);
    if (!role) throw new Error('The server returned an account with an unsupported role.');
    setSession(data);
    dispatch(authActions.sessionAccepted(data.user));
    return data.user;
  }, [dispatch]);

  const login = useCallback(async ({ identifier, password, remember = true }) => {
    const data = await apiRequest('/auth/login', { method: 'POST', body: { identifier, password, remember }, auth: false });
    return acceptSession(data);
  }, [acceptSession]);

  const register = useCallback(async (role, body) => {
    const path = role === 'player' ? '/auth/register/player' : '/auth/register/vendor';
    const data = await apiRequest(path, { method: 'POST', body: { remember: true, ...body }, auth: false });
    return acceptSession(data);
  }, [acceptSession]);

  const updateUser = useCallback(nextUser => dispatch(authActions.userUpdated(nextUser)), [dispatch]);

  const logout = useCallback(async () => {
    let warning = '';
    try { await apiRequest('/auth/logout', { method: 'POST', body: {} }); }
    catch (error) { warning = `Signed out here, but the server could not confirm it: ${error.message}`; }
    finally { clearSession({ announce: true }); dispatch(authActions.sessionCleared()); }
    return warning;
  }, [dispatch]);

  const actions = useMemo(() => ({ login, register, logout, updateUser }), [login, register, logout, updateUser]);
  return <AuthContext.Provider value={actions}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider.');
  const { user, ready, storageNotice } = useSelector(state => state.auth);
  return { ...context, user, role: roleName(user?.role), ready, storageNotice };
}
