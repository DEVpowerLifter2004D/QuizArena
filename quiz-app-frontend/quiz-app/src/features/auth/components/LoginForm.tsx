import { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../../../store';
import { loginThunk, clearError } from '../../../store/authSlice';

export default function LoginForm() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { isLoading, error, isAuthenticated } = useSelector((s: RootState) => s.auth);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [remember, setRemember] = useState(false);

  const hasNavigated = useRef(false);

  useEffect(() => {
    if (isAuthenticated && !hasNavigated.current) {
      hasNavigated.current = true;
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    return () => {
      if (error) dispatch(clearError());
    };
  }, [dispatch]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => {
        dispatch(clearError());
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [error, dispatch]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (error) dispatch(clearError());
    if (!username.trim() || !password.trim()) return;
    dispatch(loginThunk({ username: username.trim(), password }));
  };

  const handleUsernameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUsername(e.target.value);
    if (error) dispatch(clearError());
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPassword(e.target.value);
    if (error) dispatch(clearError());
  };

  return (
    <form className="space-y-5" onSubmit={handleSubmit} noValidate>
      {error && (
        <div className="auth-error">
          <span className="material-symbols-outlined text-[18px] text-[#fca5a5]">error</span>
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-2">
        <label className="font-label-md text-on-surface-variant ml-1 text-[12px] uppercase tracking-wider">Username or email</label>
        <div className="relative group">
          <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within:text-primary transition-colors text-[20px]">person</span>
          <input
            type="text"
            placeholder="recruit_404"
            value={username}
            onChange={handleUsernameChange}
            autoComplete="username"
            autoFocus
            disabled={isLoading}
            className="w-full bg-surface-container-lowest border border-white/10 rounded-lg py-4 pl-12 pr-4 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 text-on-surface font-body-md placeholder:opacity-20 transition-all disabled:opacity-50"
          />
        </div>
      </div>

      <div className="space-y-2">
        <label className="font-label-md text-on-surface-variant ml-1 text-[12px] uppercase tracking-wider">Password</label>
        <div className="relative group">
          <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within:text-primary transition-colors text-[20px]">lock</span>
          <input
            type={showPwd ? 'text' : 'password'}
            placeholder="••••••••"
            value={password}
            onChange={handlePasswordChange}
            autoComplete="current-password"
            disabled={isLoading}
            className="w-full bg-surface-container-lowest border border-white/10 rounded-lg py-4 pl-12 pr-12 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 text-on-surface font-body-md placeholder:opacity-20 transition-all disabled:opacity-50"
          />
          <button type="button" className="auth-eye-btn" onClick={() => setShowPwd((v) => !v)} tabIndex={-1}>
            <span className="material-symbols-outlined text-[20px]">{showPwd ? 'visibility_off' : 'visibility'}</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3 px-1">
        <label className="auth-toggle">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          <span className="auth-toggle-track" />
          <span className="auth-toggle-thumb" />
        </label>
        <span className="font-label-md text-[13px] text-on-surface-variant/60">Remember me</span>
      </div>

      <button
        type="submit"
        disabled={isLoading || !username.trim() || !password.trim()}
        className="w-full bg-primary-container text-on-primary-container py-4 rounded-lg font-headline-md text-headline-md tracking-wide shadow-[0_4px_15px_rgba(130,0,219,0.3)] hover:shadow-[0_0_25px_rgba(130,0,219,0.5)] hover:scale-[1.01] active:scale-95 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
      >
        {isLoading ? <span className="auth-spinner" /> : 'Enter the Arena'}
      </button>

      <div className="text-center pt-2">
        <p className="font-body-md text-on-surface-variant opacity-70">
          New to QuizArena?{' '}
          <Link to="/register" className="text-secondary font-bold hover:underline underline-offset-4 transition-all ml-1">Create Account</Link>
        </p>
        <Link to="/forgot-password" className="font-label-md text-[13px] text-on-surface-variant/50 hover:text-primary transition-colors inline-block mt-3">Forgot your password?</Link>
      </div>
    </form>
  );
}
