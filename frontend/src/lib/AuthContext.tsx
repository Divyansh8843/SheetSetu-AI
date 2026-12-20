import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { setAuthToken } from './api';
import {
  confirmNewPassword,
  getCurrentSession,
  getIdTokenAndRole,
  isCognitoConfigured,
  signInUser,
  signOutUser,
  type AuthSessionInfo,
  type SignInOutcome,
} from './auth';
import { useSheetSetu } from './mockApi';
import type { UserRole } from './types';

export interface AuthUser {
  username: string;
}

export interface ProfileDetails {
  displayName: string;
  email: string;
  phone: string;
  organization: string;
  image: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  role: UserRole;
  isLoading: boolean;
  isConfigured: boolean;
  demoMode: boolean;
  signIn: (username: string, password: string) => Promise<SignInOutcome>;
  completeNewPassword: (newPassword: string) => Promise<AuthSessionInfo>;
  signOut: () => Promise<void>;
  profile: ProfileDetails;
  updateProfile: (profile: ProfileDetails) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const REFRESH_BUFFER_MS = 120_000;
const MIN_REFRESH_DELAY_MS = 30_000;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setRole: setAppRole } = useSheetSetu();
  const isConfigured = isCognitoConfigured();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [role, setRole] = useState<UserRole>('requester');
  const [isLoading, setIsLoading] = useState<boolean>(isConfigured);
  const [demoMode, setDemoMode] = useState<boolean>(false);
  const [profile, setProfile] = useState<ProfileDetails>(() => {
    const fallbackEmail = 'test@sheetsetu.local';
    try {
      const saved = window.localStorage.getItem('sheetsetu_profile');
      if (saved) return JSON.parse(saved) as ProfileDetails;
    } catch {
      // Keep an in-memory profile if storage is unavailable.
    }
    return {
      displayName: 'SheetSetu User',
      email: fallbackEmail,
      phone: '',
      organization: '',
      image: '',
    };
  });

  const refreshTimerRef = useRef<number | null>(null);

  const clearRefreshTimer = useCallback(() => {
    if (refreshTimerRef.current !== null) {
      window.clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
  }, []);

  const scheduleRefresh = useCallback(
    (expiresAtMs: number | null) => {
      clearRefreshTimer();
      if (!isConfigured || expiresAtMs === null) return;

      const delay = Math.max(MIN_REFRESH_DELAY_MS, expiresAtMs - Date.now() - REFRESH_BUFFER_MS);
      refreshTimerRef.current = window.setTimeout(() => {
        void (async () => {
          try {
            const refreshed = await getIdTokenAndRole(true);
            setAuthToken(refreshed.idToken);
            setRole(refreshed.role);
            setAppRole(refreshed.role);
            scheduleRefresh(refreshed.expiresAtMs);
          } catch {
            setAuthToken(null);
            setUser(null);
          }
        })();
      }, delay);
    },
    [clearRefreshTimer, isConfigured, setAppRole]
  );

  const updateProfile = useCallback((nextProfile: ProfileDetails) => {
    setProfile(nextProfile);
    try {
      window.localStorage.setItem('sheetsetu_profile', JSON.stringify(nextProfile));
    } catch {
      // Profile remains available for the current session.
    }
  }, []);

  const applyAuthenticatedSession = useCallback(
    (session: AuthSessionInfo) => {
      setUser({ username: session.username });
      setProfile((current) => {
        const claimedEmail = session.email?.trim() || '';
        const looksLikeEmail = claimedEmail.includes('@');
        const next = looksLikeEmail
          ? { ...current, email: claimedEmail }
          : current;
        try {
          window.localStorage.setItem('sheetsetu_profile', JSON.stringify(next));
        } catch {
          // Profile remains available for the current session.
        }
        return next;
      });
      setRole(session.role);
      setAppRole(session.role);
      setDemoMode(false);
      setAuthToken(session.idToken);
      scheduleRefresh(session.expiresAtMs);
    },
    [scheduleRefresh, setAppRole]
  );

  useEffect(() => {
    if (!isConfigured) {
      setAuthToken(null);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const session = await getCurrentSession();
        if (cancelled) return;
        if (session) {
          applyAuthenticatedSession(session);
        } else {
          setAuthToken(null);
        }
      } catch {
        if (!cancelled) {
          setAuthToken(null);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      clearRefreshTimer();
    };
  }, [isConfigured, applyAuthenticatedSession, clearRefreshTimer]);

  const signIn = useCallback(
    async (username: string, password: string): Promise<SignInOutcome> => {
      const outcome = await signInUser(username, password);
      if (outcome.status === 'SIGNED_IN') {
        applyAuthenticatedSession(outcome);
      }
      return outcome;
    },
    [applyAuthenticatedSession]
  );

  const completeNewPassword = useCallback(
    async (newPassword: string): Promise<AuthSessionInfo> => {
      const session = await confirmNewPassword(newPassword);
      applyAuthenticatedSession(session);
      return session;
    },
    [applyAuthenticatedSession]
  );

  const signOut = useCallback(async () => {
    clearRefreshTimer();
    setAuthToken(null);
    setUser(null);
    setRole('requester');
    setDemoMode(false);
    await signOutUser();
  }, [clearRefreshTimer]);

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        isLoading,
        isConfigured,
        demoMode,
        signIn,
        completeNewPassword,
        signOut,
        profile,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
