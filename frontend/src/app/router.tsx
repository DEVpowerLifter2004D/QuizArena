import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { GuestGuard } from '@/app/guards/GuestGuard';
import { AuthGuard } from '@/app/guards/AuthGuard';
import { AppLayout } from '@/layouts/AppLayout/AppLayout';
import { UnavailableDestination } from '@/layouts/AppLayout/UnavailableDestination';
import { WORKSPACE_NAVIGATION } from '@/layouts/AppLayout/navigation';
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage';
import { LandingPage } from '@/features/landing/pages/LandingPage';
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { LogoutPage } from '@/features/auth/pages/LogoutPage';
import { OAuthCallbackPage } from '@/features/auth/pages/OAuthCallbackPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage';
import { AuthLayout } from '@/layouts/AuthLayout/AuthLayout';

function OAuthAliasRedirect() {
  const location = useLocation();
  return <Navigate to={`/auth-callback${location.search}`} replace />;
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route element={<AuthGuard><AppLayout /></AuthGuard>}>
        <Route path="/home" element={<DashboardPage />} />
        <Route path="/dashboard" element={<Navigate to="/home" replace />} />
        {WORKSPACE_NAVIGATION.filter(item => !item.implemented).map(item =>
          <Route key={item.key} path={item.path} element={<UnavailableDestination />} />)}
      </Route>

      {/* The backend only implements email OTP inside registration. */}
      <Route path="/verify-email" element={<Navigate to="/register" replace />} />

      {/* Preserve the backend's historical callback path. */}
      <Route path="/auth/callback" element={<OAuthAliasRedirect />} />

      <Route element={<AuthLayout />}>
        <Route
          path="/login"
          element={
            <GuestGuard>
              <LoginPage />
            </GuestGuard>
          }
        />
        <Route
          path="/register"
          element={
            <GuestGuard>
              <RegisterPage />
            </GuestGuard>
          }
        />
        <Route
          path="/forgot-password"
          element={
            <GuestGuard>
              <ForgotPasswordPage />
            </GuestGuard>
          }
        />
        <Route
          path="/reset-password"
          element={
            <GuestGuard>
              <ResetPasswordPage />
            </GuestGuard>
          }
        />
        <Route path="/auth-callback" element={<OAuthCallbackPage />} />
        {/* Kept outside AuthGuard: logout must work even after the session
            has already been cleared (and it clears the session itself). */}
        <Route path="/logout" element={<LogoutPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
