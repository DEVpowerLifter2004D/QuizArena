import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { PrivateRoute } from './PrivateRoute';
import RoomPage from '../pages/RoomPage';

const LandingPage       = lazy(() => import('../pages/LandingPage'));
const HomePage          = lazy(() => import('../pages/HomePage'));
const LoginPage         = lazy(() => import('../pages/LoginPage'));
const RegisterPage      = lazy(() => import('../pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('../pages/ForgotPasswordPage'));
const ResetPasswordPage  = lazy(() => import('../pages/ResetPasswordPage'));

const DashboardPage = lazy(() => import('../pages/DashboardPage'));
const QuizSetsPage  = lazy(() => import('../pages/QuizSetsPage'));
const ArenaPage     = lazy(() => import('../pages/ArenaPage'));      // ← THÊM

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
          <Route path="/arena"     element={<ArenaPage />} />   {/* ← THÊM */}
          <Route path="/room/:roomCode" element={<RoomPage />} />  {/* ← THÊM */}
    
        </Route>

        {/* REDIRECT */}
        <Route path="*"  element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
};

export default AppRouter;
