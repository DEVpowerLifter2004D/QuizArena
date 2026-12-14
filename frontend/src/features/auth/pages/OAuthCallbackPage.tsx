import { useEffect, useRef, useState } from 'react';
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
      return 'The provider did not return a usable sign-in response. Please try again.';
    }
    if (!token) {
      return 'The sign-in callback did not include a session token. Please start the sign-in again.';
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
            : 'We could not finish the sign-in. Please try again.',
        );
      });
  }, [callbackError, destination, dispatch, navigate, token]);

  if (status === 'working') {
    return (
      <>
        <div className="auth-card-head">
          <p className="auth-eyebrow">Secure sign-in</p>
          <h1 className="auth-title">Finishing your sign-in.</h1>
          <p className="auth-subtitle">
            Hold tight while we set up your session
            {provider ? ` with ${provider}` : ''}.
          </p>
        </div>

        <div className="auth-progress" aria-hidden="true">
          <span />
        </div>

        <p className="auth-status" role="status">
          <span className="auth-spinner auth-spinner--ink" aria-hidden="true" />
          Verifying your pass…
        </p>
      </>
    );
  }

  return (
    <>
      <div className="auth-card-head">
        <p className="auth-eyebrow">Sign-in interrupted</p>
        <h1 className="auth-title">That pass didn&apos;t scan.</h1>
        <p className="auth-subtitle">
          We could not complete the external sign-in. No session was created.
        </p>
      </div>

      <AuthFeedback tone="error">{message}</AuthFeedback>

      <div className="auth-actions">
        <Link className="btn" to="/login">
          Back to Sign In
        </Link>
        <Link className="btn s" to="/">
          Back to Arena
        </Link>
      </div>
    </>
  );
}
