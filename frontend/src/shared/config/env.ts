/* ── Environment configuration ──
   The backend runs on http://localhost:5034 with the `http` launch profile.
   Override with VITE_API_BASE_URL when the API host changes.

   OAuth buttons are only rendered when the matching flag is explicitly set
   AND the backend has credentials configured. The backend endpoints exist,
   but no Google/Facebook credentials are committed to the repository.
──────────────────────────────────────────────────────────────── */

const DEFAULT_API_BASE_URL = 'http://localhost:5034';

function normalizeBaseUrl(value: string | undefined): string {
  const configured = value?.trim();
  const base = configured && configured.length > 0 ? configured : DEFAULT_API_BASE_URL;
  return base.replace(/\/+$/, '');
}

function readBooleanFlag(value: string | undefined): boolean {
  return value?.trim().toLowerCase() === 'true';
}

export const API_BASE_URL = normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL);

export type OAuthProviderId = 'google' | 'facebook';

export interface OAuthProviderConfig {
  id: OAuthProviderId;
  label: string;
  enabled: boolean;
}

export const OAUTH_PROVIDERS: OAuthProviderConfig[] = [
  {
    id: 'google',
    label: 'Google',
    enabled: readBooleanFlag(import.meta.env.VITE_AUTH_GOOGLE_ENABLED),
  },
  {
    id: 'facebook',
    label: 'Facebook',
    enabled: readBooleanFlag(import.meta.env.VITE_AUTH_FACEBOOK_ENABLED),
  },
];

export function getOAuthLoginUrl(provider: OAuthProviderId): string {
  return `${API_BASE_URL}/api/auth/${provider}`;
}
