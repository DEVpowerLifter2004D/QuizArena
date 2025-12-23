// src/app/router.tsx
import { createBrowserRouter } from 'react-router-dom';
import App from '../App.tsx';
import HomePage from '../../src/features/home/pages/homePage.tsx';
import LoginPage from '../features/auth/pages/LoginPage';
import RegisterPage from '../features/auth/pages/RegisterPage';
import ForgotPasswordPage from '../features/auth/pages/ForgotPasswordPage';
import ResetPasswordPage from '../features/auth/pages/ResetPasswordPage';
import LobbyPage from '../features/quiz/pages/LobbyPage';
// import CreateRoomPage from '@/features/quiz/pages/CreateRoomPage';
// import WaitingRoomPage from '@/features/quiz/pages/WaitingRoomPage';
// import GamePage from '@/features/quiz/pages/GamePage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { 
        path: '/', 
        element: <HomePage /> 
      },
      { 
        path: '/login', 
        element: <LoginPage /> 
      },
      { 
        path: '/register', 
        element: <RegisterPage /> 
      },
      { 
        path: '/forgot-password', 
        element: <ForgotPasswordPage /> 
      },
      { 
        path: '/reset-password', 
        element: <ResetPasswordPage /> 
      },



      
{ path: '/lobby', element: <LobbyPage /> },
// { path: '/create-room', element: <CreateRoomPage /> },
// { path: '/room/:roomCode', element: <WaitingRoomPage /> },
// { path: '/game/:roomId', element: <GamePage /> },
    ],
  },
]);