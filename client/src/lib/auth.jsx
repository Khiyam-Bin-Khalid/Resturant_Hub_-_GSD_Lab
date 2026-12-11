import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    // Public display screens never need an admin session.
    if (window.location.pathname.startsWith('/display/')) {
      setChecking(false);
      return undefined;
    }
    api
      .get('/auth/me')
      .then((d) => setAdmin(d.admin))
      .catch(() => setAdmin(null))
      .finally(() => setChecking(false));
    const onUnauthorized = () => setAdmin(null);
    window.addEventListener('restauranthub:unauthorized', onUnauthorized);
    return () => window.removeEventListener('restauranthub:unauthorized', onUnauthorized);
  }, []);

  const login = useCallback(async (email, password, remember) => {
    const d = await api.post('/auth/login', { email, password, remember });
    setAdmin(d.admin);
    return d.admin;
  }, []);

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => {});
    setAdmin(null);
  }, []);

  return <AuthContext.Provider value={{ admin, checking, login, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
