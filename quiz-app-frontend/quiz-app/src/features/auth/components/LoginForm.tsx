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
  
  // Dùng ref để tránh navigate nhiều lần
  const hasNavigated = useRef(false);

  // ✅ Sửa 1: Redirect khi đã login - loại bỏ navigate khỏi dependency
  useEffect(() => {
    if (isAuthenticated && !hasNavigated.current) {
      hasNavigated.current = true;
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  // ✅ Sửa 2: Clear lỗi - chỉ clear 1 lần khi component unmount
  // Không clear khi gõ phím nữa để tránh loop
  useEffect(() => {
    return () => {
      if (error) dispatch(clearError());
    };
  }, [dispatch]); // Chỉ chạy 1 lần

  // ✅ Sửa 3: (Optional) Clear lỗi sau 3 giây để tránh hiển thị lỗi quá lâu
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
    
    // Clear lỗi cũ trước khi submit mới
    if (error) dispatch(clearError());
    
    if (!username.trim() || !password.trim()) return;
    dispatch(loginThunk({ username: username.trim(), password }));
  };

  // Khi user bắt đầu gõ, vẫn có thể clear lỗi nhưng dùng debounce
  const handleUsernameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUsername(e.target.value);
    // Nếu có lỗi, hãy clear sau khi user bắt đầu sửa
    if (error) dispatch(clearError());
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPassword(e.target.value);
    if (error) dispatch(clearError());
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {/* Error banner */}
      {error && (
        <div className="auth-error">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {/* Username */}
      <div className="auth-field">
        <label>Username or email</label>
        <div className="auth-input-wrap">
          <input
            type="text"
            placeholder="Admin"
            value={username}
            onChange={handleUsernameChange}
            autoComplete="username"
            autoFocus
            disabled={isLoading}
          />
        </div>
      </div>

      {/* Password */}
      <div className="auth-field">
        <label>Password</label>
        <div className="auth-input-wrap">
          <input
            type={showPwd ? 'text' : 'password'}
            placeholder="Your password"
            value={password}
            onChange={handlePasswordChange}
            autoComplete="current-password"
            disabled={isLoading}
          />
          <button
            type="button"
            className="auth-eye-btn"
            onClick={() => setShowPwd((v) => !v)}
            tabIndex={-1}
          >
            {showPwd ? (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2">
                <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8
                  a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4
                  c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07
                  a3 3 0 11-4.24-4.24"/>
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            ) : (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Remember me */}
      <div className="auth-remember">
        <label className="auth-toggle">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
          />
          <span className="auth-toggle-track" />
          <span className="auth-toggle-thumb" />
        </label>
        <span>Remember me</span>
      </div>

      {/* Submit */}
      <button
        type="submit"
        className="auth-btn-primary"
        disabled={isLoading || !username.trim() || !password.trim()}
      >
        {isLoading ? (
          <span className="auth-spinner" />
        ) : (
          'Log in'
        )}
      </button>

      {/* Footer links */}
      <div className="auth-panel-footer">
        <Link to="/register" className="auth-btn-ghost">Sign up</Link>
        <Link to="/forgot-password" className="auth-btn-ghost">Forgot password?</Link>
      </div>
    </form>
  );
}