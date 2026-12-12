import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as authService from '../services/authService';
import { USE_MOCK_API } from '../services/config';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => authService.getStoredSession());
  const [restoringSession, setRestoringSession] = useState(
    () => !USE_MOCK_API && Boolean(authService.getStoredSession()?.token),
  );
  const [sessionNotice, setSessionNotice] = useState('');

  useEffect(() => {
    const onExpired = (event) => {
      authService.logout();
      setSession(null);
      setRestoringSession(false);
      setSessionNotice(event?.detail?.message || 'Your session has expired. Please sign in again.');
    };
    window.addEventListener('unicare:session-expired', onExpired);
    return () => window.removeEventListener('unicare:session-expired', onExpired);
  }, []);

  useEffect(() => {
    if (USE_MOCK_API) return undefined;
    const stored = authService.getStoredSession();
    if (!stored?.token) return undefined;
    let active = true;
    authService.fetchCurrentUser(stored.token)
      .then((user) => {
        if (active) {
          setSession({ user, token: stored.token });
          setRestoringSession(false);
        }
      })
      .catch((err) => {
        if (active) {
          if (err?.status === 401) {
            authService.logout();
            setSession(null);
          }
          setRestoringSession(false);
        }
      });
    return () => { active = false; };
  }, []);

  const signIn = useCallback(async (credentials) => {
    setSessionNotice('');
    const nextSession = await authService.login(credentials);
    setSession(nextSession);
    return nextSession.user;
  }, []);

  const signUp = useCallback(async (form) => {
    setSessionNotice('');
    const nextSession = await authService.register(form);
    setSession(nextSession);
    return nextSession.user;
  }, []);

  const signOut = useCallback(() => {
    authService.logout();
    setSession(null);
  }, []);

  const saveProfile = useCallback(async (updates) => {
    if (!session?.user) throw new Error('Please sign in again to update your profile.');
    const user = await authService.updateProfile(session.user, updates, session.token);
    const nextSession = { ...session, user };
    setSession(nextSession);
    return user;
  }, [session]);

  const clearSessionNotice = useCallback(() => setSessionNotice(''), []);

  const value = useMemo(() => ({
    user: session?.user || null,
    token: session?.token || null,
    isAuthenticated: Boolean(session?.user && session?.token),
    restoringSession,
    sessionNotice,
    clearSessionNotice,
    signIn,
    signUp,
    signOut,
    saveProfile,
  }), [
    session,
    restoringSession,
    sessionNotice,
    clearSessionNotice,
    signIn,
    signUp,
    signOut,
    saveProfile,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Context hooks are intentionally exported alongside their provider.
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider.');
  return context;
}
