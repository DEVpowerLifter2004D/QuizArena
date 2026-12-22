import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { getRedirectFromState } from '@/shared/auth/safeRedirect';
import { rememberOAuthDestination } from '../data/authDestination';
import {
  getOAuthLoginUrl,
  OAUTH_PROVIDERS,
} from '@/shared/config/env';
import type { OAuthProviderId } from '@/shared/config/env';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path
        d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.4a4.7 4.7 0 0 1-2 3.1v2.5h3.2c1.9-1.7 3-4.3 3-7.5Z"
        fill="#4285F4"
      />
      <path
        d="M12 22c2.7 0 5-.9 6.6-2.3l-3.2-2.5c-.9.6-2 1-3.4 1a5.9 5.9 0 0 1-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z"
        fill="#34A853"
      />
      <path
        d="M6.4 14.1a6 6 0 0 1 0-3.8V7.7H3.1a10 10 0 0 0 0 9l3.3-2.6Z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.9c1.5 0 2.8.5 3.9 1.5l2.9-2.9A10 10 0 0 0 3.1 7.7l3.3 2.6A5.9 5.9 0 0 1 12 5.9Z"
        fill="#EA4335"
      />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <circle cx="12" cy="12" r="9.2" fill="#1877F2" />
      <path
        d="M13.7 21v-7h2.4l.4-2.8h-2.8V9.4c0-.8.2-1.4 1.4-1.4h1.5V5.5c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H8v2.8h2.4V21h3.3Z"
        fill="#fff"
      />
    </svg>
  );
}

const PROVIDER_ICONS: Record<OAuthProviderId, () => ReactElement> = {
  google: GoogleIcon,
  facebook: FacebookIcon,
};

export function SocialLoginButtons() {
  const { t } = useTranslation();
  const location = useLocation();
  const enabledProviders = OAUTH_PROVIDERS.filter((provider) => provider.enabled);

  if (enabledProviders.length === 0) return null;

  return (
    <div className="auth-social">
      <div className="auth-divider">
        <span>{t('or continue with')}</span>
      </div>
      <div className="auth-social-grid">
        {enabledProviders.map((provider) => {
          const Icon = PROVIDER_ICONS[provider.id];
          return (
            <a
              key={provider.id}
              className="auth-social-btn"
              href={getOAuthLoginUrl(provider.id)}
              onClick={() => rememberOAuthDestination(getRedirectFromState(location.state))}
              aria-label={t('auth.continueWith', { provider: provider.label })}
            >
              <Icon />
              <span>{provider.label}</span>
            </a>
          );
        })}
      </div>
    </div>
  );
}
