// src/app/router.tsx
import { createBrowserRouter } from 'react-router-dom';
import MainLayout from '../components/layout/MainLayout';
import HomePage from '../../src/features/home/pages/homePage.tsx';
import LoginPage from '../features/auth/pages/LoginPage';
import RegisterPage from '../features/auth/pages/RegisterPage';
import ForgotPasswordPage from '../features/auth/pages/ForgotPasswordPage';
import ResetPasswordPage from '../features/auth/pages/ResetPasswordPage';
import LobbyPage from '../features/lobby/pages/LobbyPage';
import CreateRoomPage from '../features/quiz/pages/CreateRoomPage';
import WaitingRoomPage from '../features/room/pages/WaitingRoomPage';
import GamePage from '../features/quiz/pages/GamePage';
import ResultPage from '../features/quiz/pages/ResultPage';
import AuthCallbackPage from '../features/auth/pages/AuthCallbackPage.tsx';

export const router = createBrowserRouter([
  // Public routes
  {
    path: '/',
    element: <MainLayout><HomePage /></MainLayout>,
  },
  
  // Auth routes
  {
    path: '/login',
    element: <MainLayout><LoginPage /></MainLayout>,
  },
  {
    path: '/register',
    element: <MainLayout><RegisterPage /></MainLayout>,
  },
  {
    path: '/forgot-password',
    element: <MainLayout><ForgotPasswordPage /></MainLayout>,
  },
  {
    path: '/reset-password',
    element: <MainLayout><ResetPasswordPage /></MainLayout>,
  },
  {
    path: '/auth-callback',
    element: <MainLayout><AuthCallbackPage /></MainLayout>,
  },
  
  // Protected routes (with layout)
  {
    path: '/lobby',
    element: <MainLayout><LobbyPage /></MainLayout>,
  },
  {
    path: '/create-room',
    element: <MainLayout><CreateRoomPage /></MainLayout>,
  },
  {
    path: '/room/:roomCode',
    element: <MainLayout><WaitingRoomPage /></MainLayout>,
  },
  
  // 🔥 Game routes - DÙNG roomCode (không phải roomId)
  {
    path: '/game/:roomCode', // 🔥 ĐỔI TỪ roomId SANG roomCode
    element: <GamePage />, // 🔥 Không có MainLayout để fullscreen
  },
  {
    path: '/result/:roomCode', // 🔥 ĐỔI TỪ roomId SANG roomCode (consistency)
    element: <ResultPage />,
  },
]);