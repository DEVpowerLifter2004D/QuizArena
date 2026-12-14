import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import {
  getRedirectFromState,
  getSafeRedirect,
} from '@/shared/auth/safeRedirect';
import { useAppSelector } from '@/features/auth/store/hooks';
import { POST_AUTH_REDIRECT } from '@/features/auth/data/authDestination';

interface GuestGuardProps {
  children: ReactNode;
}

export function GuestGuard({ children }: GuestGuardProps) {
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const location = useLocation();

  if (isAuthenticated) {
    const destination = getSafeRedirect(
      getRedirectFromState(location.state),
      POST_AUTH_REDIRECT,
    );
    return <Navigate to={destination} replace />;
  }

  return <>{children}</>;
}
