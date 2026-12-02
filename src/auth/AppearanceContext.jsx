import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { apiRequest } from '../services/apiClient';
import { useAuth } from './AuthContext';

const AppearanceContext = createContext(null);
const STORAGE_KEY = 'playspot-web.appearance.v1';

const normalize = value => String(value || '').toLowerCase() === 'dark' ? 'dark' : 'light';

function initialMode() {
  try { return normalize(window.localStorage.getItem(STORAGE_KEY)); }
  catch { return 'light'; }
}

/**
 * The account's saved theme (users.themePreference) wins once a user is signed in.
 * The browser copy only avoids a flash of the wrong theme before the session is restored.
 */
export function AppearanceProvider({ children }) {
  const { user, updateUser } = useAuth();
  const [mode, setModeState] = useState(initialMode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef(0);
  const savedPreference = user?.themePreference;

  useEffect(() => {
    if (savedPreference) setModeState(normalize(savedPreference));
  }, [user?.id, savedPreference]);

  useEffect(() => {
    document.documentElement.dataset.appearance = mode;
    try { window.localStorage.setItem(STORAGE_KEY, mode); } catch { /* Browser storage is optional. */ }
  }, [mode]);

  const setMode = useCallback(async next => {
    const value = normalize(next);
    setModeState(value);
    setError('');
    if (!user?.id) return;
    const current = ++requestId.current;
    setSaving(true);
    try {
      const updated = await apiRequest('/users/me', { method: 'PATCH', body: { themePreference: value.toUpperCase() } });
      if (current === requestId.current) updateUser(updated);
    } catch (requestError) {
      if (current === requestId.current) setError(`Your theme changed here but could not be saved to your account: ${requestError.message}`);
    } finally {
      if (current === requestId.current) setSaving(false);
    }
  }, [user?.id, updateUser]);

  const value = useMemo(() => ({
    mode, setMode, saving, error,
    toggleMode: () => setMode(mode === 'light' ? 'dark' : 'light'),
  }), [mode, setMode, saving, error]);
  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance() {
  const value = useContext(AppearanceContext);
  if (!value) throw new Error('useAppearance must be used inside AppearanceProvider.');
  return value;
}
