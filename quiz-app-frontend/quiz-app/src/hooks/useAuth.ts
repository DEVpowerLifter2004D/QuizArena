import { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import type { AppDispatch, RootState } from '../store';
import { logout as logoutAction } from '../store/authSlice';

export function useAuth() {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const { user, token, isAuthenticated, isLoading, error } = useSelector((state: RootState) => state.auth);

  const logout = useCallback(() => {
    dispatch(logoutAction());
    navigate('/login', { replace: true });
  }, [dispatch, navigate]);

  return {
    user,
    token,
    isAuthenticated,
    isLoading,
    status: isLoading ? 'loading' : 'idle',
    error,
    logout,
  };
}
