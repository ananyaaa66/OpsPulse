import axios from 'axios';

export class ApiError extends Error {
  constructor(message, status = 500, code = 'INTERNAL_ERROR', details = undefined) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
}

const AUTH_EXEMPT_PATHS = ['/auth/me', '/auth/login', '/auth/register', '/auth/logout'];

export function resolveApiBaseUrl(rawValue = import.meta.env.VITE_API_BASE_URL) {
  const trimmed =
    typeof rawValue === 'string' ? rawValue.trim().replace(/\/+$/, '') : '';
  if (!trimmed) return '/api';
  if (trimmed === '/api' || trimmed.endsWith('/api')) return trimmed;
  return `${trimmed}/api`;
}

export const apiClient = axios.create({
  baseURL: resolveApiBaseUrl(),
  withCredentials: true,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status ?? 0;
    const errorPayload = error.response?.data?.error;

    const message =
      errorPayload?.message ||
      (status === 0
        ? 'Unable to reach OpsPulse API. Please check your connection.'
        : error.message || 'An unexpected request error occurred');

    const code = errorPayload?.code || (status === 0 ? 'NETWORK_ERROR' : 'REQUEST_FAILED');
    const details = errorPayload?.details;

    const requestUrl = error.config?.url || '';
    const isAuthExempt = AUTH_EXEMPT_PATHS.some((path) => requestUrl.includes(path));

    if (status === 401 && !isAuthExempt && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler();
    }

    return Promise.reject(new ApiError(message, status, code, details));
  }
);
