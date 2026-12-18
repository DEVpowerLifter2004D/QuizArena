import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { GuestGuard } from '@/app/guards/GuestGuard';
import { AuthGuard } from '@/app/guards/AuthGuard';
import { AppLayout } from '@/layouts/AppLayout/AppLayout';
import { UnavailableDestination } from '@/layouts/AppLayout/UnavailableDestination';
import { WORKSPACE_NAVIGATION } from '@/layouts/AppLayout/navigation';
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage';
import { ProgressPage } from '@/features/progress/pages/ProgressPage';
import { ProfilePage } from '@/features/profile/pages/ProfilePage';
import { SettingsPage } from '@/features/settings/pages/SettingsPage';
import { QuizLibraryPage } from '@/features/learn/pages/QuizLibraryPage';
import { QuizDetailsPage } from '@/features/learn/pages/QuizDetailsPage';
import { QuizEditorPage } from '@/features/learn/pages/QuizEditorPage';
import { LearningSessionPage } from '@/features/learn/pages/LearningSessionPage';
import { DailyReviewPage } from '@/features/learn/pages/DailyReviewPage';
import { ReviewSessionPage } from '@/features/learn/pages/ReviewSessionPage';
import { SmartPracticePage } from '@/features/learn/pages/SmartPracticePage';
import { SmartPracticeSessionPage } from '@/features/learn/pages/SmartPracticeSessionPage';
import { MisconceptionsPage } from '@/features/learn/pages/MisconceptionsPage';
import { MisconceptionDetailPage } from '@/features/learn/pages/MisconceptionDetailPage';
import { BattleHubPage } from '@/features/battle/pages/BattleHubPage';
import { RoomBrowserPage } from '@/features/battle/pages/RoomBrowserPage';
import { CreateRoomPage } from '@/features/battle/pages/CreateRoomPage';
import { WaitingRoomPage } from '@/features/battle/pages/WaitingRoomPage';
import { RoomPlayPage } from '@/features/battle/pages/RoomPlayPage';
import { RoomResultsPage } from '@/features/battle/pages/RoomResultsPage';
import { RoomReviewPage } from '@/features/battle/pages/RoomReviewPage';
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
        <Route path="/learn" element={<QuizLibraryPage />} />
        {/* Learning Hub tabs. Static paths sit before ":quizSetId" so a tab name
            is never parsed as a quiz-set id. */}
        <Route path="/learn/review" element={<DailyReviewPage />} />
        <Route path="/learn/smart-practice" element={<SmartPracticePage />} />
        <Route path="/learn/misconceptions" element={<MisconceptionsPage />} />
        <Route path="/learn/misconceptions/:id" element={<MisconceptionDetailPage />} />
        <Route path="/learn/create" element={<QuizEditorPage />} />
        <Route path="/progress" element={<ProgressPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/battle" element={<BattleHubPage />} />
        <Route path="/battle/rooms" element={<RoomBrowserPage />} />
        {/* Static path must precede :roomId so "create" is never parsed as an id. */}
        <Route path="/battle/rooms/create" element={<CreateRoomPage />} />
        <Route path="/battle/rooms/:roomId" element={<WaitingRoomPage />} />
        <Route path="/battle/rooms/:roomId/results" element={<RoomResultsPage />} />
        <Route path="/battle/rooms/:roomId/review" element={<RoomReviewPage />} />
        <Route path="/learn/:quizSetId" element={<QuizDetailsPage />} />
        <Route path="/learn/:quizSetId/edit" element={<QuizEditorPage />} />
        {WORKSPACE_NAVIGATION.filter(item => !item.implemented).map(item =>
          <Route key={item.key} path={item.path} element={<UnavailableDestination />} />)}
      </Route>

      {/* Learning sessions use the focused LearningLayout, so they sit outside AppLayout. */}
      <Route path="/learn/:quizSetId/study" element={<AuthGuard><LearningSessionPage mode="LEARN" /></AuthGuard>} />
      <Route path="/learn/:quizSetId/flashcards" element={<AuthGuard><LearningSessionPage mode="FLASHCARD" /></AuthGuard>} />
      <Route path="/learn/:quizSetId/test" element={<AuthGuard><LearningSessionPage mode="TEST" /></AuthGuard>} />
      <Route path="/learn/:quizSetId/exam" element={<AuthGuard><LearningSessionPage mode="EXAM" /></AuthGuard>} />
      <Route path="/learn/review/session" element={<AuthGuard><ReviewSessionPage /></AuthGuard>} />
      <Route path="/learn/smart-practice/session" element={<AuthGuard><SmartPracticeSessionPage /></AuthGuard>} />

      {/* Live Room Battle uses its own focused shell, so it sits outside AppLayout (no Dock). */}
      <Route path="/battle/rooms/:roomId/play" element={<AuthGuard><RoomPlayPage /></AuthGuard>} />

      {/* Review is no longer a primary destination. Old links keep working. */}
      <Route path="/review" element={<Navigate to="/learn/review" replace />} />
      <Route path="/review/*" element={<Navigate to="/learn/review" replace />} />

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
