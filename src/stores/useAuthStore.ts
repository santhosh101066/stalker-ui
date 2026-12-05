import { create } from 'zustand';
import { api } from '@/services/api';

export interface User {
  id: number;
  email: string;
  name: string;
  role: 'admin' | 'user';
  avatarUrl?: string;

  preferences: {
    preferredContentType?: 'movie' | 'series' | 'tv';
    favorites?: string[];
    recentChannels?: string[];
    videoFitMode?: string;
    lastSelectedCategory?: Record<string, string>;
    lastSelectedCategoryTitle?: Record<string, string>;
    recentCategories?: Record<string, string[]>;
    pinnedCategories?: Record<string, string[]>;
    pinnedCategoryTitles?: string[];
    preferredLanguage?: string;
    groups?: string[];
  };
}

interface CustomWindow extends Window {
  __isSyncingFromServer?: boolean;
  tizen?: unknown;
}

export interface AuthState {
  token: string | null;
  refreshToken: string | null;
  user: User | null;
  loading: boolean;
  isLoggedIn: boolean;

  // Actions
  initializeAuth: () => Promise<void>;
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
  refreshProfile: () => Promise<void>;
  setTokens: (token: string | null, refreshToken: string | null) => void;
  setUser: (user: User | null) => void;
}

const getInitialUser = (): User | null => {
  try {
    const savedUser = localStorage.getItem('auth_user');
    return savedUser ? JSON.parse(savedUser) : null;
  } catch {
    return null;
  }
};

const initialToken = localStorage.getItem('auth_token');
const initialRefreshToken = localStorage.getItem('refresh_token');
const initialUser = getInitialUser();

export const useAuthStore = create<AuthState>((set, get) => ({
  token: initialToken,
  refreshToken: initialRefreshToken,
  user: initialUser,
  loading: true,
  isLoggedIn: !!initialToken,

  setTokens: (token, refreshToken) => {
    if (token) {
      localStorage.setItem('auth_token', token);
    } else {
      localStorage.removeItem('auth_token');
    }

    if (refreshToken) {
      localStorage.setItem('refresh_token', refreshToken);
    } else {
      localStorage.removeItem('refresh_token');
    }

    set({ token, refreshToken, isLoggedIn: !!token });
  },

  setUser: (user) => {
    if (user) {
      localStorage.setItem('auth_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('auth_user');
    }
    set({ user });
  },

  refreshProfile: async () => {
    const token = get().token;
    if (!token) return;
    try {
      const response = await api.get<User>('/user/profile');
      if (response.data) {
        get().setUser(response.data);
      }
    } catch (error) {
      console.error('Failed to refresh user profile:', error);
    }
  },

  initializeAuth: async () => {
    // Dynamically load Google Sign-In SDK if not already present
    if (!document.querySelector('script[src="https://accounts.google.com/gsi/client"]')) {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.body.appendChild(script);
    }

    const token = get().token;
    if (token) {
      await get().refreshProfile();
    }
    set({ loading: false });
  },

  loginWithGoogle: async (idToken: string) => {
    try {
      const isTv =
        !!(window as CustomWindow).tizen ||
        (window.innerHeight === 1080 && window.innerWidth === 1920);

      const response = await api.post<{
        accessToken: string;
        refreshToken: string;
        user: User;
      }>('/auth/google', {
        idToken,
        clientType: isTv ? 'tv' : 'web',
      });

      if (response.data) {
        const {
          accessToken,
          refreshToken: newRefreshToken,
          user: userData,
        } = response.data;

        get().setTokens(accessToken, newRefreshToken);
        get().setUser(userData);
      }
    } catch (error) {
      console.error('Google Sign-In failed:', error);
      throw error;
    }
  },

  loginWithCredentials: async (email: string, password: string) => {
    try {
      const isTv =
        !!(window as CustomWindow).tizen ||
        (window.innerHeight === 1080 && window.innerWidth === 1920);

      const response = await api.post<{
        accessToken: string;
        refreshToken: string;
        user: User;
      }>('/auth/login', {
        email,
        password,
        clientType: isTv ? 'tv' : 'web',
      });

      if (response.data) {
        const {
          accessToken,
          refreshToken: newRefreshToken,
          user: userData,
        } = response.data;

        get().setTokens(accessToken, newRefreshToken);
        get().setUser(userData);
      }
    } catch (error) {
      console.error('Credentials login failed:', error);
      throw error;
    }
  },

  logout: () => {
    get().setTokens(null, null);
    get().setUser(null);
    window.location.hash = '/home';
  },

  updatePreferences: async (newPrefs: Partial<User['preferences']>) => {
    const { token, user } = get();
    if (!token || !user) return {};

    try {
      const response = await api.put<{
        success: boolean;
        preferences: User['preferences'];
      }>('/user/preferences', newPrefs);

      if (response.data?.preferences) {
        const updatedUser: User = {
          ...user,
          preferences: response.data.preferences,
        };
        get().setUser(updatedUser);
        return response.data.preferences;
      }
    } catch (error) {
      console.error('Failed to sync preferences:', error);
    }
    return get().user?.preferences || {};
  },

  syncProgress: async (
    mediaId: string,
    progress: number,
    completed: boolean
  ) => {
    const token = get().token;
    if (!token) return;

    try {
      await api.put('/user/progress', {
        mediaId,
        progress,
        completed,
      });
    } catch (error) {
      console.error('Failed to sync progress:', error);
    }
  },
}));

// Listen to auth-expired event across window
if (typeof window !== 'undefined') {
  window.addEventListener('auth-expired', () => {
    useAuthStore.getState().logout();
  });
}
