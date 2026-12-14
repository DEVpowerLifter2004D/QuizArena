import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Provider } from 'react-redux';
import { store } from '@/app/store';
import {
  AUTH_UNAUTHORIZED_EVENT,
} from '@/shared/api/httpClient';
import { sessionCleared } from '@/features/auth/store/authSlice';
import { clearPersistedSession } from '@/features/auth/store/sessionStorage';
import { useAppDispatch, useAppSelector } from '@/features/auth/store/hooks';
import { setDashboardOwner } from '@/features/dashboard/api/dashboard.api';

function AuthSessionWatcher() {
  const dispatch = useAppDispatch();
  const owner = useAppSelector(state => state.auth.isAuthenticated ? `${state.auth.user?.id ?? ''}:${state.auth.token ?? ''}` : null);
  useEffect(() => { setDashboardOwner(owner); }, [owner]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearPersistedSession();
      dispatch(sessionCleared());
    };

    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    return () =>
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
  }, [dispatch]);

  return null;
}

interface AppProvidersProps {
  children: ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <Provider store={store}>
      <AuthSessionWatcher />
      {children}
    </Provider>
  );
}
