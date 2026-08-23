import React, { useEffect } from 'react';
import { useAuthStore, type User } from '@/stores/useAuthStore';

export type { User };

export interface AuthContextType {
  token: string | null;
  refreshToken: string | null;
  user: User | null;
  loading: boolean;
  loginWithGoogle: (idToken: string) => Promise<void>;
  loginWithCredentials: (email: string, password: string) => Promise<void>;
  logout: () => void;
  updatePreferences: (
    newPrefs: Partial<User['preferences']>
  ) => Promise<User['preferences']>;
  syncProgress: (
    mediaId: string,
    progress: number,
    completed: boolean
  ) => Promise<void>;
  isLoggedIn: boolean;
  refreshProfile: () => Promise<void>;
}

/**
 * Compatibility Provider that initializes the auth store lifecycle.
 */
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const initializeAuth = useAuthStore((state) => state.initializeAuth);

  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  return <>{children}</>;
};

/**
 * useAuth hook adapter backed by Zustand.
 * Existing components using useAuth() continue to work seamlessly without breaking changes.
 */
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = (): AuthContextType => {
  const token = useAuthStore((state) => state.token);
  const refreshToken = useAuthStore((state) => state.refreshToken);
  const user = useAuthStore((state) => state.user);
  const loading = useAuthStore((state) => state.loading);
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const loginWithGoogle = useAuthStore((state) => state.loginWithGoogle);
  const loginWithCredentials = useAuthStore((state) => state.loginWithCredentials);
  const logout = useAuthStore((state) => state.logout);
  const updatePreferences = useAuthStore((state) => state.updatePreferences);
  const syncProgress = useAuthStore((state) => state.syncProgress);
  const refreshProfile = useAuthStore((state) => state.refreshProfile);

  return {
    token,
    refreshToken,
    user,
    loading,
    loginWithGoogle,
    loginWithCredentials,
    logout,
    updatePreferences,
    syncProgress,
    isLoggedIn,
    refreshProfile,
  };
};
