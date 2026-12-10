import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRouter, useSegments } from 'expo-router';
import {
  authApi,
  AuthUser,
  extractToken,
  setUnauthorizedHandler,
  userApi,
} from '../lib/api';
import { storage, STORAGE_KEYS } from '../lib/storage';

interface SignupInput {
  firstName: string;
  lastName?: string;
  email: string;
  mobileNo: string;
  password: string;
}

interface AuthContextValue {
  token: string | null;
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: SignupInput) => Promise<void>;
  signOut: () => void;
  refreshUser: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const PUBLIC_SEGMENTS = new Set(['welcome', 'auth', 'states']);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const segments = useSegments();

  const [token, setToken] = useState<string | null>(() => storage.getString(STORAGE_KEYS.AUTH_TOKEN));
  const [user, setUser] = useState<AuthUser | null>(() => {
    const raw = storage.getString(STORAGE_KEYS.AUTH_USER);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const persistSession = useCallback((nextToken: string, nextUser: AuthUser) => {
    storage.set(STORAGE_KEYS.AUTH_TOKEN, nextToken);
    storage.set(STORAGE_KEYS.AUTH_USER, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const signOut = useCallback(() => {
    storage.remove(STORAGE_KEYS.AUTH_TOKEN);
    storage.remove(STORAGE_KEYS.AUTH_USER);
    setToken(null);
    setUser(null);
    router.replace('/welcome');
  }, [router]);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const res = await userApi.getMe();
      if (res?.data) {
        storage.set(STORAGE_KEYS.AUTH_USER, JSON.stringify(res.data));
        setUser(res.data);
        return res.data;
      }
      return null;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(signOut);
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  useEffect(() => {
    let mounted = true;
    const bootstrap = async () => {
      const storedToken = storage.getString(STORAGE_KEYS.AUTH_TOKEN);
      if (storedToken) {
        try {
          const res = await userApi.getMe();
          if (mounted && res?.data) {
            storage.set(STORAGE_KEYS.AUTH_USER, JSON.stringify(res.data));
            setUser(res.data);
          }
        } catch {
          // 401 is handled by unauthorizedHandler; keep cached user on network error
        }
      }
      if (mounted) {
        setIsLoading(false);
      }
    };
    bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  // Route guard
  useEffect(() => {
    if (isLoading) return;

    const firstSegment = segments[0] as string | undefined;
    const isRoot = !firstSegment || firstSegment === 'index';
    const isPublic = isRoot || PUBLIC_SEGMENTS.has(firstSegment);
    const isAuthenticated = Boolean(token);

    if (!isAuthenticated && !isPublic) {
      router.replace('/welcome');
    } else if (isAuthenticated && (isRoot || firstSegment === 'welcome' || firstSegment === 'auth')) {
      router.replace('/(tabs)/dashboard');
    }
  }, [isLoading, token, segments, router]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const res = await authApi.login(email, password);
      const accessToken = extractToken(res.token);
      persistSession(accessToken, res.userData);
    },
    [persistSession]
  );

  const signUp = useCallback(
    async (input: SignupInput) => {
      const res = await authApi.signup(input);
      const accessToken = extractToken(res.token);
      persistSession(accessToken, res.userData);
    },
    [persistSession]
  );

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isLoading,
        isAuthenticated: Boolean(token),
        signIn,
        signUp,
        signOut,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
