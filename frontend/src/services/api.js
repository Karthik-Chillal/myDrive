import axios from 'axios';
import { useAuthStore } from '../../zustand/store';

const options = {
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000',
  withCredentials: true,
};
const api = axios.create(options);
const authBase = import.meta.env.VITE_USE_AUTH_PROXY ? '/api' : options.baseURL;
const auth = axios.create({ ...options, baseURL: authBase });

// Requests sent with the same expired token share one refresh.
const refreshes = new Map();
function refreshToken(token) {
  if (!refreshes.has(token)) {
    const request = auth
      .post('/auth/refresh', {}, { timeout: 90000 })
      .then(({ data }) => {
        if (typeof data?.accessToken !== 'string' || !data.accessToken) {
          throw new Error('Missing access token');
        }
        if (useAuthStore.getState().token === token) {
          useAuthStore.getState().setToken(data.accessToken);
        }
        return data.accessToken;
      })
      .finally(() => refreshes.delete(token));
    refreshes.set(token, request);
  }
  return refreshes.get(token);
}

api.interceptors.request.use((config) => {
  if (/^\/?auth\//.test(config.url)) config.baseURL = authBase;
  // Only use the Vercel rewrite when it targets the configured API.
  if (
    import.meta.env.VITE_USE_AUTH_PROXY &&
    options.baseURL.replace(/\/$/, '') === 'https://mydrive-8p7j.onrender.com' &&
    /^\/?folders(?:\/|$)/.test(config.url)
  ) {
    config.baseURL = '/api';
  }
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    const { token, clearToken } = useAuthStore.getState();
    if (
      error.response?.status !== 401 ||
      !request ||
      !token ||
      /^\/?auth\//.test(request.url) ||
      request.headers.Authorization !== `Bearer ${token}`
    ) {
      throw error;
    }

    if (request._retry) {
      clearToken();
      throw error;
    }
    request._retry = true;
    let renewed;
    try {
      renewed = await refreshToken(token);
    } catch (refreshError) {
      // Keep the session available for retry during temporary outages.
      if (
        refreshError.response?.status === 401 &&
        useAuthStore.getState().token === token
      ) {
        clearToken();
      }
      throw refreshError;
    }
    if (useAuthStore.getState().token !== renewed) throw error;
    return api(request);
  }
);

export default api;
