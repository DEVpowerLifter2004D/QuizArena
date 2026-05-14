import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { PrivateRoute } from './PrivateRoute';
import RoomPage from '../pages/RoomPage';

const LoginPage         = lazy(() => import('../pages/LoginPage'));
const RegisterPage      = lazy(() => import('../pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('../pages/ForgotPasswordPage'));
const ResetPasswordPage  = lazy(() => import('../pages/ResetPasswordPage'));

const DashboardPage = lazy(() => import('../pages/DashboardPage'));
const ArenaPage     = lazy(() => import('../pages/ArenaPage'));      // ← THÊM

const AppRouter = () => {
  return (
    <Suspense fallback={<div className="loading-screen">Loading...</div>}>
      <Routes>
        {/* PUBLIC */}
        <Route path="/login"           element={<LoginPage />} />
        <Route path="/register"        element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password"  element={<ResetPasswordPage />} />

        {/* PRIVATE */}
        <Route element={<PrivateRoute />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/arena"     element={<ArenaPage />} />   {/* ← THÊM */}
          <Route path="/room/:roomCode" element={<RoomPage />} />  {/* ← THÊM */}
    
        </Route>

        REDIRECT
        <Route path="/"  element={<Navigate to="/dashboard" replace />} />
        <Route path="*"  element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Suspense>
  );
};

export default AppRouter;