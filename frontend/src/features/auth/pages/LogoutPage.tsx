import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { stopRoomSocket } from '@/features/battle/realtime/roomSocket';
import { useAppDispatch } from '../store/hooks';
import { logoutThunk } from '../store/authSlice';

export function LogoutPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    // Drop room connection ownership before the session disappears; the
    // backend keeps membership and applies its normal disconnect policy.
    stopRoomSocket();

    // The thunk clears the local session synchronously before its first await,
    // so we can leave the logout screen immediately and let the best-effort
    // server call settle in the background.
    void dispatch(logoutThunk());
    navigate('/', { replace: true });
  }, [dispatch, navigate]);

  return (
    <>
      <div className="auth-card-head">
        <p className="auth-eyebrow">{t('Session')}</p>
        <h1 className="auth-title">{t('Signing you out.')}</h1>
        <p className="auth-subtitle">
          {t('Closing your session and returning you to the arena.')}
        </p>
      </div>

      <div className="auth-progress" aria-hidden="true">
        <span />
      </div>

      <p className="auth-status" role="status">
        <span className="auth-spinner auth-spinner--ink" aria-hidden="true" />
        {t('Clearing your session…')}
      </p>
    </>
  );
}
