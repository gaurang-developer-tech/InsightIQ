import axios from 'axios';
import toast from 'react-hot-toast';

const BASE_URL =
  import.meta.env.VITE_API_URL ||
  'https://insightiq-backend-36l1.onrender.com';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 120000,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

// Simple in-memory cache for GET requests (TTL: 60 seconds)
const cache = new Map();
const CACHE_TTL_MS = 60000;

const PUBLIC_AUTH_PATHS = [
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/forgot-password',
  '/api/v1/auth/reset-password',
];

const isPublicAuthRequest = (url = '') =>
  PUBLIC_AUTH_PATHS.some((path) => url.includes(path));

/**
 * Classify an Axios error into a clear, user-facing message and category.
 */
export function classifyApiError(error, fallbackMessage = 'An unexpected error occurred.') {
  if (!error) {
    return { category: 'unknown', message: fallbackMessage };
  }

  const status = error.response?.status;
  const serverMessage =
    error.response?.data?.errors?.[0]?.message ||
    error.response?.data?.message;

  if (error.code === 'ECONNABORTED' || /timeout/i.test(error.message || '')) {
    return {
      category: 'timeout',
      message: 'Backend request timed out (server may be waking up from a cold start). Please try again.',
    };
  }

  if (error.code === 'ERR_NETWORK' || !error.response) {
    return {
      category: 'network',
      message: 'Unable to reach the server. Check your internet connection, API URL, or CORS configuration.',
    };
  }

  if (status === 401) {
    return {
      category: 'auth',
      message: serverMessage || 'Invalid email or password.',
    };
  }

  if (status === 429) {
    return {
      category: 'rate_limit',
      message: serverMessage || 'Too many requests. Please wait a moment and try again.',
    };
  }

  if (status >= 500) {
    return {
      category: 'server',
      message: serverMessage || 'Server error. The backend service may be starting up or temporarily unavailable.',
    };
  }

  return {
    category: 'client',
    message: serverMessage || fallbackMessage,
  };
}

// ── Request interceptor — attach JWT & return cache ────────
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('insightiq_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;

    // Check cache for GET requests
    if (config.method === 'get') {
      const key = `${config.url}?${new URLSearchParams(config.params || {}).toString()}`;
      const cached = cache.get(key);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
        config.adapter = () =>
          Promise.resolve({
            data: cached.data,
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            request: {},
          });
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Response interceptor — handle 401 & set cache ─────────
api.interceptors.response.use(
  (response) => {
    if (response.config.method === 'get') {
      const key = `${response.config.url}?${new URLSearchParams(response.config.params || {}).toString()}`;
      cache.set(key, { data: response.data, timestamp: Date.now() });
    }
    return response;
  },
  (error) => {
    const status = error.response?.status;
    const reqUrl = error.config?.url || '';
    const isAuthCall = isPublicAuthRequest(reqUrl);
    const onLoginPage = typeof window !== 'undefined' && window.location.pathname === '/login';

    const classified = classifyApiError(error);
    error.errorCategory = classified.category;
    error.friendlyMessage = classified.message;

    if (status === 401 && !isAuthCall) {
      localStorage.removeItem('insightiq_token');
      localStorage.removeItem('insightiq_refresh_token');
      localStorage.removeItem('insightiq_user');
      cache.clear();
      if (!onLoginPage) {
        toast.error('Session expired. Please log in again.');
        window.location.href = '/login';
      }
    } else if (!isAuthCall) {
      if (classified.category === 'timeout') {
        toast.error('Server wake-up timed out. Please retry in a moment.');
      } else if (status >= 500) {
        toast.error('Server error. The AI Intelligence engine may be currently unavailable.');
      } else if (classified.category === 'network') {
        toast.error('Network Error: Unable to reach the server.');
      }
    }

    return Promise.reject(error);
  }
);

// Expose cache clearing utility
api.clearCache = (urlPattern) => {
  if (urlPattern) {
    for (const key of cache.keys()) {
      if (key.includes(urlPattern)) {
        cache.delete(key);
      }
    }
  } else {
    cache.clear();
  }
};

export default api;
