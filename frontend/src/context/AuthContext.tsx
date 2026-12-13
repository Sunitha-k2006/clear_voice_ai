import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  signIn, signOut, signUp, confirmSignUp,
  resetPassword, confirmResetPassword,
  getCurrentUser, fetchAuthSession,
} from 'aws-amplify/auth';
import type { AuthState } from '../types';
import api from '../services/api';

const LOCAL_USER_KEY = 'cv_local_user';
const LOCAL_SIGNED_OUT_KEY = 'cv_local_signed_out';

interface LocalAuthResponse {
  access_token: string;
  user: { id: string; email: string; name: string };
}

interface AuthContextType extends AuthState {
  isLocalAccountMode: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  confirmEmail: (email: string, code: string) => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  confirmForgotPassword: (email: string, code: string, newPassword: string) => Promise<void>;
  refreshToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AuthState>({ user: null, token: null, isLoading: true });
  const isLocalGuestMode =
    import.meta.env.DEV &&
    !import.meta.env.VITE_COGNITO_USER_POOL_ID &&
    !import.meta.env.VITE_COGNITO_CLIENT_ID &&
    ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

  const refreshToken = useCallback(async (): Promise<string | null> => {
    try {
      const session = await fetchAuthSession();
      const token = session.tokens?.idToken?.toString() ?? null;
      if (token) localStorage.setItem('cv_token', token);
      return token;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (isLocalGuestMode) {
      const token = localStorage.getItem('cv_token');
      const savedUser = localStorage.getItem(LOCAL_USER_KEY);
      if (token && savedUser) {
        try {
          setState({ user: JSON.parse(savedUser), token, isLoading: false });
          return;
        } catch {
          localStorage.removeItem(LOCAL_USER_KEY);
        }
      }
      localStorage.removeItem('cv_token');
      localStorage.removeItem(LOCAL_USER_KEY);
      setState({
        user: localStorage.getItem(LOCAL_SIGNED_OUT_KEY) ? null : { id: 'local-development-user', email: 'Local guest', name: 'Local guest' },
        token: null,
        isLoading: false,
      });
      return;
    }

    (async () => {
      try {
        const cognitoUser = await getCurrentUser();
        const token = await refreshToken();
        setState({
          user: { id: cognitoUser.userId, email: cognitoUser.signInDetails?.loginId ?? '', name: '' },
          token,
          isLoading: false,
        });
      } catch {
        localStorage.removeItem('cv_token');
        setState({ user: null, token: null, isLoading: false });
      }
    })();
  }, [isLocalGuestMode, refreshToken]);

  const login = async (email: string, password: string) => {
    if (isLocalGuestMode) {
      const { data } = await api.post<LocalAuthResponse>('/auth/login', { email, password });
      localStorage.setItem('cv_token', data.access_token);
      localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(data.user));
      localStorage.removeItem(LOCAL_SIGNED_OUT_KEY);
      setState({ user: data.user, token: data.access_token, isLoading: false });
      return;
    }
    await signIn({ username: email, password });
    const cognitoUser = await getCurrentUser();
    const token = await refreshToken();
    setState({
      user: { id: cognitoUser.userId, email, name: '' },
      token,
      isLoading: false,
    });
  };

  const logout = async () => {
    if (!isLocalGuestMode) await signOut();
    localStorage.removeItem('cv_token');
    localStorage.removeItem(LOCAL_USER_KEY);
    if (isLocalGuestMode) localStorage.setItem(LOCAL_SIGNED_OUT_KEY, 'true');
    setState({ user: null, token: null, isLoading: false });
  };

  const register = async (name: string, email: string, password: string) => {
    if (isLocalGuestMode) {
      const { data } = await api.post<LocalAuthResponse>('/auth/register', { name, email, password });
      localStorage.setItem('cv_token', data.access_token);
      localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(data.user));
      localStorage.removeItem(LOCAL_SIGNED_OUT_KEY);
      setState({ user: data.user, token: data.access_token, isLoading: false });
      return;
    }
    await signUp({
      username: email,
      password,
      options: { userAttributes: { email, name } },
    });
  };

  const confirmEmail = async (email: string, code: string) => {
    await confirmSignUp({ username: email, confirmationCode: code });
  };

  const forgotPassword = async (email: string) => {
    await resetPassword({ username: email });
  };

  const confirmForgotPassword = async (email: string, code: string, newPassword: string) => {
    await confirmResetPassword({ username: email, confirmationCode: code, newPassword });
  };

  return (
    <AuthContext.Provider value={{ ...state, isLocalAccountMode: isLocalGuestMode, login, logout, register, confirmEmail, forgotPassword, confirmForgotPassword, refreshToken }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
