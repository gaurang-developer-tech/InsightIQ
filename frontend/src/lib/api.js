import axios from 'axios';
import toast from 'react-hot-toast';

const BASE_URL =
  import.meta.env.VITE_API_URL ||
  'https://insightiq-backend-36l1.onrender.com';

if (
  typeof window !== 'undefined' &&
  !['localhost', '127.0.0.1'].includes(window.location.hostname) &&
  /localhost|127\.0\.0\.1/.test(BASE_URL)
) {
  console.warn(
    `[InsightIQ] VITE_API_URL is pointing to "${BASE_URL}" in a non-local environment (${window.location.hostname}).`
  );
}

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 60000,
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

const MAX_TRANSIENT_RETRIES = 2;

const isTransientRetryableError = (error) => {
  const status = error?.response?.status;
  if (!error?.config) return false;
  // Never retry 4xx client/auth/validation errors
  if (status && status >= 400 && status < 500) return false;

  const isRetryableStatus = status === 502 || status === 503 || status === 504;
  const isNetworkOrTimeout =
    error.code === 'ERR_NETWORK' ||
    error.code === 'ECONNABORTED' ||
    /timeout/i.test(error.message || '') ||
    !error.response;

  if (!isRetryableStatus && !isNetworkOrTimeout) return false;

  const method = (error.config.method || 'get').toLowerCase();
  const url = error.config.url || '';
  return method === 'get' || isPublicAuthRequest(url);
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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

    // Check cache for GET requests (skip cache on retries)
    if (config.method === 'get' && !config.__retryCount) {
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

// ── Response interceptor — retry transient cold starts, handle 401 & cache ──
api.interceptors.response.use(
  (response) => {
    if (response.config.method === 'get' && response.config.responseType !== 'blob') {
      const key = `${response.config.url}?${new URLSearchParams(response.config.params || {}).toString()}`;
      cache.set(key, { data: response.data, timestamp: Date.now() });
    }
    return response;
  },
  async (error) => {
    const config = error.config;

    // Retry transient network / cold-start 502-504 / timeout errors with backoff
    if (config && isTransientRetryableError(error)) {
      config.__retryCount = config.__retryCount || 0;
      if (config.__retryCount < MAX_TRANSIENT_RETRIES) {
        config.__retryCount += 1;
        const backoffMs = 1500 * config.__retryCount;
        await sleep(backoffMs);
        return api.request(config);
      }
    }

    const status = error.response?.status;
    const reqUrl = config?.url || '';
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
        toast.error('Session expired. Please log in again.', { id: 'api-session-expired' });
        window.location.href = '/login';
      }
    } else if (!isAuthCall) {
      if (classified.category === 'timeout') {
        toast.error('Server wake-up timed out. Please retry in a moment.', { id: 'api-timeout-err' });
      } else if (status >= 500) {
        toast.error('Server error. The AI Intelligence engine may be starting up.', { id: 'api-server-err' });
      } else if (classified.category === 'network') {
        toast.error('Network Error: Unable to reach the server.', { id: 'api-network-err' });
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
