import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, session } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = still checking
  // True only right after a sign-in, for things that appear once on entry.
  const [justLoggedIn, setJustLoggedIn] = useState(false);

  const load = useCallback(async () => {
    if (!session.get()) return setUser(null);
    try {
      setUser(await api('/auth/me'));
    } catch {
      setUser(null);
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  // The session can no longer be renewed: show the sign-in screen.
  useEffect(() => {
    const end = () => setUser(null);
    window.addEventListener('session-ended', end);
    return () => window.removeEventListener('session-ended', end);
  }, []);

  const enter = async (path, body) => {
    session.set(await api(path, { method: 'POST', body }));
    await load();
    setJustLoggedIn(true);
  };

  const value = {
    user,
    reload: load,
    justLoggedIn,
    clearJustLoggedIn: useCallback(() => setJustLoggedIn(false), []),
    login: (email, password) => enter('/auth/login', { email, password }),
    setPassword: (token, password) => enter('/auth/set-password', { token, password }),
    logout: () => { session.set(null); setUser(null); },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
