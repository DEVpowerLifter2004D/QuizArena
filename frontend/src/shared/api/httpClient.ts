/* ── Centralized HTTP client ──
   One Axios instance for the whole application. The JWT lives in localStorage
   (the verified existing strategy) and is attached as a Bearer token. The
   backend also accepts its HttpOnly cookie, so credentials are enabled.

   The backend has no refresh-token endpoint. A 401 therefore means the session
   is no longer valid; we emit a browser event so the auth store can clear the
   local session. Authentication endpoints are excluded to avoid loops.
──────────────────────────────────────────────────────────────── */

import axios from 'axios';
import { API_BASE_URL } from '@/shared/config/env';

export const AUTH_UNAUTHORIZED_EVENT = 'quizarena:auth-unauthorized';

type AccessTokenGetter = () => string | null;

let accessTokenGetter: AccessTokenGetter = () => null;

export function configureAccessToken(getter: AccessTokenGetter): void {
  accessTokenGetter = getter;
}

export const httpClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  withCredentials: true,
  // No default Content-Type: axios sets application/json for JSON bodies, and
  // the browser must set multipart/form-data *with its boundary* for uploads.
  headers: {
    Accept: 'application/json',
  },
});

const AUTH_ENDPOINT_PATHS = [
  '/user/login',
  '/user/register',
  '/user/send-verification',
  '/user/forgot-password',
  '/user/reset-password',
  '/user/reset-password-token',
  '/user/logout',
];

function isAuthEndpoint(url: string | undefined): boolean {
  if (!url) return false;
  const normalized = url.toLowerCase();
  return AUTH_ENDPOINT_PATHS.some((path) => normalized.includes(path));
}

httpClient.interceptors.request.use((config) => {
  const token = accessTokenGetter();
  // Per-request overrides (used by the OAuth callback to validate the token
  // returned by the provider) take precedence over the stored session token.
  if (token && !config.headers.has('Authorization')) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

httpClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      !isAuthEndpoint(error.config?.url)
    ) {
      window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT));
    }
    return Promise.reject(error);
  },
);
