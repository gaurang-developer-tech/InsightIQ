import axios from 'axios';
import toast from 'react-hot-toast';

const BASE_URL =
  import.meta.env.VITE_API_URL ||
  'https://insightiq-backend-361i.onrender.com';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 120000,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

// Simple in-memory cache for GET requests (TTL: 60 seconds)
const cache = new Map();
const CACHE_TTL_MS = 60000;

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
        config.adapter = () => Promise.resolve({
          data: cached.data,
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          request: {}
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
    if (error.response?.status === 401) {
      localStorage.removeItem('insightiq_token');
      localStorage.removeItem('insightiq_user');
      toast.error("Session expired. Please log in again.");
      window.location.href = '/login';
    } else if (error.response?.status >= 500) {
      toast.error("Server error. The AI Intelligence engine may be currently unavailable.");
    } else if (error.code === 'ERR_NETWORK') {
      toast.error("Network Error: Unable to reach the server.");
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