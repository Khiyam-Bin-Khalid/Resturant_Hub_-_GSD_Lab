import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    // Public display screens never need a session.
    if (window.location.pathname.startsWith('/display/')) {
      setChecking(false);
      return undefined;
    }
    api
      .get('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
    const onUnauthorized = () => setUser(null);
    window.addEventListener('restauranthub:unauthorized', onUnauthorized);
    return () => window.removeEventListener('restauranthub:unauthorized', onUnauthorized);
  }, []);

  const login = useCallback(async (email, password, remember) => {
    const d = await api.post('/auth/login', { email, password, remember });
    setUser(d.user);
    return d.user;
  }, []);

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => {});
    setUser(null);
  }, []);

  return <AuthContext.Provider value={{ user, checking, login, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

export const isAdmin = (user) => user?.role === 'super_admin';
/** Where each role starts after signing in. */
export const homeFor = (user) => (isAdmin(user) ? '/' : '/manager');
