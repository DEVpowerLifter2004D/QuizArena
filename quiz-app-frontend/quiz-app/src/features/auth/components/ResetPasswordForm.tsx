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
        <Link to="/forgot-password" className="w-full mt-8 bg-primary-container text-on-primary-container py-4 rounded-lg font-headline-md text-headline-md tracking-wide shadow-[0_4px_15px_rgba(130,0,219,0.3)] hover:shadow-[0_0_25px_rgba(130,0,219,0.5)] hover:scale-[1.01] active:scale-95 transition-all duration-300 text-center no-underline">
          Request a new link
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="auth-sent-state">
        <div className="auth-sent-icon">
          <span className="material-symbols-outlined text-3xl">check_circle</span>
        </div>
        <p className="auth-sent-title">Password reset!</p>
        <p className="auth-sent-desc">Your password has been updated. You can now log in.</p>
        <button className="w-full mt-8 bg-primary-container text-on-primary-container py-4 rounded-lg font-headline-md text-headline-md tracking-wide shadow-[0_4px_15px_rgba(130,0,219,0.3)] hover:shadow-[0_0_25px_rgba(130,0,219,0.5)] hover:scale-[1.01] active:scale-95 transition-all duration-300" onClick={() => navigate('/login')}>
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

  return (
    <form className="space-y-5" onSubmit={handleSubmit} noValidate>
      {error && (
        <div className="auth-error">
          <span className="material-symbols-outlined text-[18px] text-[#fca5a5]">error</span>
          <span>{error}</span>
        </div>
      )}

      <p className="auth-subtitle">Enter your new password below.</p>

      <div className="space-y-2">
        <label className="font-label-md text-on-surface-variant ml-1 text-[12px] uppercase tracking-wider">New password</label>
        <div className="relative group">
          <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within:text-primary transition-colors text-[20px]">lock</span>
          <input
            type={showPwd ? 'text' : 'password'}
            placeholder="Min 8 chars, upper + lower + number"
            value={newPassword}
            onChange={(e) => { setNewPassword(e.target.value); setError(''); }}
            autoFocus
            disabled={isLoading}
            className="w-full bg-surface-container-lowest border border-white/10 rounded-lg py-4 pl-12 pr-12 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 text-on-surface font-body-md placeholder:opacity-20 transition-all disabled:opacity-50"
          />
          <button type="button" className="auth-eye-btn" onClick={() => setShowPwd(v => !v)} tabIndex={-1}>
            <span className="material-symbols-outlined text-[20px]">{showPwd ? 'visibility_off' : 'visibility'}</span>
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <label className="font-label-md text-on-surface-variant ml-1 text-[12px] uppercase tracking-wider">Confirm new password</label>
        <div className="relative group">
          <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within:text-primary transition-colors text-[20px]">verified_user</span>
          <input
            type={showConfirm ? 'text' : 'password'}
            placeholder="Repeat your new password"
            value={confirmNewPassword}
            onChange={(e) => { setConfirmNewPassword(e.target.value); setError(''); }}
            disabled={isLoading}
            className="w-full bg-surface-container-lowest border border-white/10 rounded-lg py-4 pl-12 pr-12 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 text-on-surface font-body-md placeholder:opacity-20 transition-all disabled:opacity-50"
          />
          <button type="button" className="auth-eye-btn" onClick={() => setShowConfirm(v => !v)} tabIndex={-1}>
            <span className="material-symbols-outlined text-[20px]">{showConfirm ? 'visibility_off' : 'visibility'}</span>
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={isLoading || !newPassword || !confirmNewPassword}
        className="w-full bg-primary-container text-on-primary-container py-4 rounded-lg font-headline-md text-headline-md tracking-wide shadow-[0_4px_15px_rgba(130,0,219,0.3)] hover:shadow-[0_0_25px_rgba(130,0,219,0.5)] hover:scale-[1.01] active:scale-95 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
      >
        {isLoading ? <span className="auth-spinner" /> : 'Reset password'}
      </button>

      <div className="text-center pt-2">
        <p className="font-body-md text-on-surface-variant opacity-70">
          Remember your password?{' '}
          <Link to="/login" className="text-secondary font-bold hover:underline underline-offset-4 transition-all ml-1">Sign In</Link>
        </p>
      </div>
    </form>
  );
}
