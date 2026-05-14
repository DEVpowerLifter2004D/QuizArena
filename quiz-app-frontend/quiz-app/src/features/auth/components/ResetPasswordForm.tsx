import { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { authApi } from '../../../api/authApi';

export default function ResetPasswordForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  if (!token) {
    return (
      <div className="auth-sent-state">
        <p className="auth-sent-title" style={{ color: '#fca5a5' }}>Invalid link</p>
        <p className="auth-sent-desc">This reset link is missing or invalid.</p>
        <Link to="/forgot-password" className="auth-btn-ghost" style={{ marginTop: '24px', display: 'flex' }}>
          Request a new link
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="auth-sent-state">
        <div className="auth-sent-icon">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
          </svg>
        </div>
        <p className="auth-sent-title">Password reset!</p>
        <p className="auth-sent-desc">Your password has been updated. You can now log in.</p>
        <button className="auth-btn-primary" style={{ marginTop: '24px' }} onClick={() => navigate('/login')}>
          Go to login
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      await authApi.resetPasswordWithToken({ token, newPassword, confirmNewPassword });
      setDone(true);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Reset failed. The link may have expired.');
    } finally {
      setIsLoading(false);
    }
  };

  const EyeOff = () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
  const EyeOn = () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
    </svg>
  );

  return (
    <form onSubmit={handleSubmit} noValidate>
      {error && (
        <div className="auth-error">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      <p className="auth-subtitle">Enter your new password below.</p>

      <div className="auth-field">
        <label>New password</label>
        <div className="auth-input-wrap">
          <input
            type={showPwd ? 'text' : 'password'}
            placeholder="Min 8 chars, upper + lower + number"
            value={newPassword}
            onChange={(e) => { setNewPassword(e.target.value); setError(''); }}
            autoFocus
            disabled={isLoading}
          />
          <button type="button" className="auth-eye-btn" onClick={() => setShowPwd(v => !v)} tabIndex={-1}>
            {showPwd ? <EyeOff /> : <EyeOn />}
          </button>
        </div>
      </div>

      <div className="auth-field">
        <label>Confirm new password</label>
        <div className="auth-input-wrap">
          <input
            type={showConfirm ? 'text' : 'password'}
            placeholder="Repeat your new password"
            value={confirmNewPassword}
            onChange={(e) => { setConfirmNewPassword(e.target.value); setError(''); }}
            disabled={isLoading}
          />
          <button type="button" className="auth-eye-btn" onClick={() => setShowConfirm(v => !v)} tabIndex={-1}>
            {showConfirm ? <EyeOff /> : <EyeOn />}
          </button>
        </div>
      </div>

      <button
        type="submit"
        className="auth-btn-primary"
        disabled={isLoading || !newPassword || !confirmNewPassword}
      >
        {isLoading ? <span className="auth-spinner" /> : 'Reset password'}
      </button>

      <div className="auth-panel-footer">
        <Link to="/login" className="auth-btn-ghost">Back to login</Link>
      </div>
    </form>
  );
}