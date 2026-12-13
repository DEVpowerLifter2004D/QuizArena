import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { PrivateRoute } from './PrivateRoute';
import RoomPage from '../pages/RoomPage';
import AnswerReviewPage from '../features/room/components/AnswerReviewPage';

const LandingPage       = lazy(() => import('../pages/LandingPage'));
const HomePage          = lazy(() => import('../pages/HomePage'));
const LoginPage         = lazy(() => import('../pages/LoginPage'));
const RegisterPage      = lazy(() => import('../pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('../pages/ForgotPasswordPage'));
const ResetPasswordPage  = lazy(() => import('../pages/ResetPasswordPage'));

const DashboardPage = lazy(() => import('../pages/DashboardPage'));
const QuizSetsPage  = lazy(() => import('../pages/QuizSetsPage'));
const QuizPlayPage  = lazy(() => import('../pages/QuizPlayPage'));
const ArenaPage     = lazy(() => import('../pages/ArenaPage'));
const QuickMatchPage = lazy(() => import('../features/quickmatch/pages/QuickMatchPage'));
const AiBattlePage   = lazy(() => import('../features/aibattle/pages/AiBattlePage'));
const FlashcardPage = lazy(() => import('../pages/FlashcardPage'));
const TestPage      = lazy(() => import('../pages/TestPage'));
const SmartPracticePage = lazy(() => import('../pages/SmartPracticePage'));
const ExamPage      = lazy(() => import('../pages/ExamPage'));
const AnalyticsPage = lazy(() => import('../pages/AnalyticsPage'));
const SrsReviewPage = lazy(() => import('../pages/SrsReviewPage'));
const LearningProgressPage = lazy(() => import('../pages/LearningProgressPage'));

const AppRouter = () => {
  return (
    <Suspense fallback={<div className="loading-screen">Loading...</div>}>
      <Routes>
        {/* PUBLIC */}
        <Route path="/"                element={<LandingPage />} />
        <Route path="/login"           element={<LoginPage />} />
        <Route path="/register"        element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password"  element={<ResetPasswordPage />} />

        {/* PRIVATE */}
        <Route element={<PrivateRoute />}>
          <Route path="/home"      element={<HomePage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/quiz-sets" element={<QuizSetsPage />} />
          <Route path="/quiz/:quizSetId" element={<QuizPlayPage />} />
          <Route path="/arena"     element={<ArenaPage />} />
          <Route path="/quick-match" element={<QuickMatchPage />} />
          <Route path="/ai-battle" element={<AiBattlePage />} />
          <Route path="/room/:roomCode/review" element={<AnswerReviewPage />} />
          <Route path="/room/:roomCode" element={<RoomPage />} />
          <Route path="/flashcard/:quizSetId" element={<FlashcardPage />} />
          <Route path="/test/:quizSetId" element={<TestPage />} />
          <Route path="/smart-practice/:quizSetId" element={<SmartPracticePage />} />
          <Route path="/exam/:quizSetId" element={<ExamPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/srs" element={<SrsReviewPage />} />
          <Route path="/learning-progress" element={<LearningProgressPage />} />
          <Route path="/learning-progress/diagnoses/:diagnosisId" element={<LearningProgressPage />} />
        </Route>

        {/* REDIRECT */}
        <Route path="*"  element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
};

export default AppRouter;
