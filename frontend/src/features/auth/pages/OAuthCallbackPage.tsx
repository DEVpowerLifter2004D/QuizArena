import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { AuthFeedback } from '../components/AuthFeedback';
import { clearOAuthDestination, readOAuthDestination } from '../data/authDestination';
import { useAppDispatch } from '../store/hooks';
import { completeOAuthThunk } from '../store/authSlice';

type CallbackStatus = 'working' | 'error';

function readProvider(value: string | null): string | null {
  if (value === 'google') return 'Google';
  if (value === 'facebook') return 'Facebook';
  return null;
}

export function OAuthCallbackPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const startedRef = useRef(false);
  const isMountedRef = useRef(true);

  const [initialParams] = useState(() => new URLSearchParams(window.location.search));
  const [destination] = useState(readOAuthDestination);
  const [token] = useState(() => initialParams.get('token')?.trim() ?? '');
  const [provider] = useState(() => readProvider(initialParams.get('provider')));
  const [callbackError] = useState(() => initialParams.get('error') ?? '');

  const [status, setStatus] = useState<CallbackStatus>(
    token && !callbackError ? 'working' : 'error',
  );
  const [message, setMessage] = useState(() => {
    if (callbackError) {
      return t('The provider did not return a usable sign-in response. Please try again.');
    }
    if (!token) {
      return t('The sign-in callback did not include a session token. Please start the sign-in again.');
    }
    return '';
  });

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Remove the token from the address bar immediately.
  useEffect(() => {
    if (token || provider) {
      navigate('/auth-callback', { replace: true });
    }
  }, [navigate, provider, token]);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    if (!token || callbackError) return;

    dispatch(completeOAuthThunk({ token }))
      .unwrap()
      .then(() => {
        if (isMountedRef.current) {
          clearOAuthDestination();
          navigate(destination, { replace: true });
        }
      })
      .catch((error: unknown) => {
        if (!isMountedRef.current) return;
        setStatus('error');
        setMessage(
          typeof error === 'string'
            ? error
            : t('We could not finish the sign-in. Please try again.'),
        );
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callbackError, destination, dispatch, navigate, token]);

  if (status === 'working') {
    return (
      <>
        <div className="auth-card-head">
          <p className="auth-eyebrow">{t('Secure sign-in')}</p>
          <h1 className="auth-title">{t('Finishing your sign-in.')}</h1>
          <p className="auth-subtitle">
            {provider
              ? t('Hold tight while we set up your session with {{provider}}.', { provider })
              : t('Hold tight while we set up your session.')}
          </p>
        </div>

        <div className="auth-progress" aria-hidden="true">
          <span />
        </div>

        <p className="auth-status" role="status">
          <span className="auth-spinner auth-spinner--ink" aria-hidden="true" />
          {t('Verifying your pass…')}
        </p>
      </>
    );
  }

  return (
    <>
      <div className="auth-card-head">
        <p className="auth-eyebrow">{t('Sign-in interrupted')}</p>
        <h1 className="auth-title">{t("That pass didn't scan.")}</h1>
        <p className="auth-subtitle">
          {t('We could not complete the external sign-in. No session was created.')}
        </p>
      </div>

      <AuthFeedback tone="error">{message}</AuthFeedback>

      <div className="auth-actions">
        <Link className="btn" to="/login">
          {t('Back to Sign In')}
        </Link>
        <Link className="btn s" to="/">
          {t('Back to Arena')}
        </Link>
      </div>
    </>
  );
}
