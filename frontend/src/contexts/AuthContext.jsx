import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../lib/api';

const AuthContext = createContext(null);

const decodeToken = (t) => {
  try {
    return JSON.parse(atob(t.split('.')[1]));
  } catch {
    return null;
  }
};

const readStoredUser = () => {
  try {
    const raw = localStorage.getItem('insightiq_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => readStoredUser());
  const [token, setToken] = useState(() => localStorage.getItem('insightiq_token'));
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem('insightiq_token');
    localStorage.removeItem('insightiq_refresh_token');
    localStorage.removeItem('insightiq_user');
    api.clearCache();
    setToken(null);
    setUser(null);
  }, []);

  const persistSession = useCallback((userData, accessToken, refreshToken) => {
    api.clearCache();
    localStorage.setItem('insightiq_token', accessToken);
    if (refreshToken) {
      localStorage.setItem('insightiq_refresh_token', refreshToken);
    }
    const normalizedUser = userData || decodeToken(accessToken);
    if (normalizedUser) {
      localStorage.setItem('insightiq_user', JSON.stringify(normalizedUser));
    }
    setToken(accessToken);
    setUser(normalizedUser);
  }, []);

  useEffect(() => {
    let active = true;

    const hydrate = async () => {
      const storedToken = localStorage.getItem('insightiq_token');
      if (!storedToken) {
        if (active) setLoading(false);
        return;
      }

      const payload = decodeToken(storedToken);
      if (!payload || !payload.exp || payload.exp * 1000 <= Date.now()) {
        clearSession();
        if (active) setLoading(false);
        return;
      }

      // Optimistically set cached user or decoded fallback while hydrating from /auth/me
      const cachedUser = readStoredUser();
      if (active) {
        setUser(cachedUser || { id: payload.userId, ...payload });
      }

      try {
        const { data } = await api.get('/api/v1/auth/me');
        const hydratedUser = data?.data?.user;
        if (active && hydratedUser) {
          localStorage.setItem('insightiq_user', JSON.stringify(hydratedUser));
          setUser(hydratedUser);
        }
      } catch (err) {
        if (err?.response?.status === 401 || err?.response?.status === 403) {
          clearSession();
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    hydrate();
    return () => {
      active = false;
    };
  }, [clearSession]);

  const login = useCallback(
    async (email, password) => {
      const { data } = await api.post('/api/v1/auth/login', {
        email: email.trim().toLowerCase(),
        password,
      });
      const { user: userData, tokens } = data.data;
      persistSession(userData, tokens?.accessToken, tokens?.refreshToken);
      return data;
    },
    [persistSession]
  );

  const register = useCallback(
    async ({ fullName, email, password, company, jobRole }) => {
      const { data } = await api.post('/api/v1/auth/register', {
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        company: company?.trim() || undefined,
        jobRole: jobRole?.trim() || undefined,
      });
      const { user: userData, tokens } = data.data;
      persistSession(userData, tokens?.accessToken, tokens?.refreshToken);
      return data;
    },
    [persistSession]
  );

  const refreshUser = useCallback(async () => {
    const { data } = await api.get('/api/v1/auth/me');
    const hydratedUser = data?.data?.user;
    if (hydratedUser) {
      localStorage.setItem('insightiq_user', JSON.stringify(hydratedUser));
      setUser(hydratedUser);
    }
    return hydratedUser;
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem('insightiq_refresh_token');
    clearSession();
    if (refreshToken) {
      try {
        await api.post('/api/v1/auth/logout', { refreshToken });
      } catch {
        // Ignore network errors on logout cleanup
      }
    }
  }, [clearSession]);

  const isAuthenticated = Boolean(token && user);

  return (
    <AuthContext.Provider
      value={{ user, token, login, register, logout, refreshUser, isAuthenticated, loading }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside <AuthProvider>');
  return ctx;
};
