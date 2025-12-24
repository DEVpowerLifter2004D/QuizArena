// src/app/router.tsx
import { createBrowserRouter } from 'react-router-dom';
import MainLayout from '../components/layout/MainLayout';
import HomePage from '../../src/features/home/pages/homePage.tsx';
import LoginPage from '../features/auth/pages/LoginPage';
import RegisterPage from '../features/auth/pages/RegisterPage';
import ForgotPasswordPage from '../features/auth/pages/ForgotPasswordPage';
import ResetPasswordPage from '../features/auth/pages/ResetPasswordPage';
import LobbyPage from '../features/quiz/pages/LobbyPage';
import CreateRoomPage from '../features/quiz/pages/CreateRoomPage';
import WaitingRoomPage from '../features/quiz/pages/WaitingRoomPage';
import GamePage from '../features/quiz/pages/GamePage';
import ResultPage from '../features/quiz/pages/ResultPage';

export const router = createBrowserRouter([
  // Public routes
  {
    path: '/',
    element: <MainLayout><HomePage /></MainLayout>,
  },
  
  // Auth routes (no layout)
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/register',
    element: <RegisterPage />,
  },
  {
    path: '/forgot-password',
    element: <ForgotPasswordPage />,
  },
  {
    path: '/reset-password',
    element: <ResetPasswordPage />,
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
  
  // Game routes (no layout - fullscreen)
  {
    path: '/game/:roomId',
    element: <GamePage />,
  },
  {
    path: '/result/:roomId',
    element: <ResultPage />,
  },
]);