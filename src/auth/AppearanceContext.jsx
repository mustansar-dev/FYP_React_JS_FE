import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import CssBaseline from '@mui/material/CssBaseline';
import { createTheme, ThemeProvider } from '@mui/material/styles';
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
  const muiTheme = useMemo(() => createTheme({
    palette: {
      mode,
      primary: mode === 'dark'
        ? { main: '#a7dc71', contrastText: '#10231a' }
        : { main: '#1a8f57', contrastText: '#ffffff' },
      secondary: mode === 'dark'
        ? { main: '#9be0b1', contrastText: '#10231a' }
        : { main: '#126b40', contrastText: '#ffffff' },
      background: mode === 'dark'
        ? { default: '#111a19', paper: '#1b2a24' }
        : { default: '#f5f8f6', paper: '#ffffff' },
      text: mode === 'dark'
        ? { primary: '#e3ece6', secondary: '#a9b9af' }
        : { primary: '#14251c', secondary: '#5b6b62' },
      divider: mode === 'dark' ? '#34463e' : '#dfe7e1',
    },
    shape: { borderRadius: 10 },
    typography: {
      fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
      button: { fontWeight: 700, textTransform: 'none' },
    },
    components: {
      MuiButton: { defaultProps: { disableElevation: true } },
    },
  }), [mode]);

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
  return <AppearanceContext.Provider value={value}>
    <ThemeProvider theme={muiTheme}><CssBaseline />{children}</ThemeProvider>
  </AppearanceContext.Provider>;
}

export function useAppearance() {
  const value = useContext(AppearanceContext);
  if (!value) throw new Error('useAppearance must be used inside AppearanceProvider.');
  return value;
}
