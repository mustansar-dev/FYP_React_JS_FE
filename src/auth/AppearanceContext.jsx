import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const AppearanceContext = createContext(null);
const STORAGE_KEY = 'playspot-web.appearance.v1';

function initialMode() {
  try { return window.localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light'; }
  catch { return 'light'; }
}

export function AppearanceProvider({ children }) {
  const [mode, setMode] = useState(initialMode);
  useEffect(() => {
    document.documentElement.dataset.appearance = mode;
    try { window.localStorage.setItem(STORAGE_KEY, mode); } catch { /* Browser storage is optional. */ }
  }, [mode]);
  const value = useMemo(() => ({ mode, setMode, toggleMode: () => setMode(current => current === 'light' ? 'dark' : 'light') }), [mode]);
  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance() {
  const value = useContext(AppearanceContext);
  if (!value) throw new Error('useAppearance must be used inside AppearanceProvider.');
  return value;
}
