import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import * as authService from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => authService.getStoredSession());

  const signIn = useCallback(async (credentials) => {
    const nextSession = await authService.login(credentials);
    setSession(nextSession);
    return nextSession.user;
  }, []);

  const signUp = useCallback(async (form) => {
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

  const value = useMemo(() => ({
    user: session?.user || null,
    token: session?.token || null,
    isAuthenticated: Boolean(session?.user),
    signIn,
    signUp,
    signOut,
    saveProfile,
  }), [session, signIn, signUp, signOut, saveProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Context hooks are intentionally exported alongside their provider.
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider.');
  return context;
}
