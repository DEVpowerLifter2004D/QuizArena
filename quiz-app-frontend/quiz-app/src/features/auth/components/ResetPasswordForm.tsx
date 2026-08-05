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
      <div className="p-8 rounded-2xl backdrop-blur-sm bg-black/50 border border-white/10">
        <div className="flex flex-col items-center text-center">
          <p className="text-xl font-bold text-red-400 mb-3">Invalid link</p>
          <p className="text-sm text-white/50 leading-relaxed">This reset link is missing or invalid.</p>
          <Link to="/forgot-password" className="w-full mt-8 bg-primary hover:bg-primary-hover text-white py-4 rounded-lg font-semibold tracking-wide shadow-lg shadow-primary/20 hover:shadow-primary/40 hover:scale-[1.01] active:scale-95 transition-all duration-300 text-center no-underline">
            Request a new link
          </Link>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="p-8 rounded-2xl backdrop-blur-sm bg-black/50 border border-white/10">
        <div className="flex flex-col items-center text-center">
          <div className="w-[72px] h-[72px] border border-primary/25 rounded-full flex items-center justify-center text-primary mb-6">
            <span className="material-symbols-outlined text-3xl">check_circle</span>
          </div>
          <p className="text-xl font-bold text-white mb-3">Password reset!</p>
          <p className="text-sm text-white/50 leading-relaxed">Your password has been updated. You can now log in.</p>
          <button className="w-full mt-8 bg-primary hover:bg-primary-hover text-white py-4 rounded-lg font-semibold tracking-wide shadow-lg shadow-primary/20 hover:shadow-primary/40 hover:scale-[1.01] active:scale-95 transition-all duration-300" onClick={() => navigate('/login')}>
            Go to login
          </button>
        </div>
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
      const data = err?.response?.data;
      const firstError = data?.errors
        ? Object.values(data.errors).flat().filter(Boolean).join('. ')
        : null;
      setError(data?.message || firstError || 'Reset failed. The link may have expired.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-8 rounded-2xl backdrop-blur-sm bg-black/50 border border-white/10">
      <div className="text-center mb-6">
        <h2 className="text-3xl font-bold text-white">QuizArena</h2>
        <p className="text-white/50 text-sm mt-1">Choose a new password for your account</p>
      </div>
      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="auth-error">
            <span className="material-symbols-outlined text-[18px] text-[#fca5a5]">error</span>
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-white/60 text-[12px] uppercase tracking-wider ml-1">New password</label>
          <div className="relative group">
            <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-white/40 group-focus-within:text-primary transition-colors text-[20px]">lock</span>
            <input
              type={showPwd ? 'text' : 'password'}
              placeholder="Min 8 chars, upper + lower + number"
              value={newPassword}
              onChange={(e) => { setNewPassword(e.target.value); setError(''); }}
              autoFocus
              disabled={isLoading}
              className="w-full bg-white/5 border border-white/10 rounded-lg py-4 pl-12 pr-12 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 text-white placeholder-white/40 transition-all disabled:opacity-50"
            />
            <button type="button" className="auth-eye-btn" onClick={() => setShowPwd(v => !v)} tabIndex={-1}>
              <span className="material-symbols-outlined text-[20px]">{showPwd ? 'visibility_off' : 'visibility'}</span>
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-white/60 text-[12px] uppercase tracking-wider ml-1">Confirm new password</label>
          <div className="relative group">
            <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-white/40 group-focus-within:text-primary transition-colors text-[20px]">verified_user</span>
            <input
              type={showConfirm ? 'text' : 'password'}
              placeholder="Repeat your new password"
              value={confirmNewPassword}
              onChange={(e) => { setConfirmNewPassword(e.target.value); setError(''); }}
              disabled={isLoading}
              className="w-full bg-white/5 border border-white/10 rounded-lg py-4 pl-12 pr-12 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 text-white placeholder-white/40 transition-all disabled:opacity-50"
            />
            <button type="button" className="auth-eye-btn" onClick={() => setShowConfirm(v => !v)} tabIndex={-1}>
              <span className="material-symbols-outlined text-[20px]">{showConfirm ? 'visibility_off' : 'visibility'}</span>
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading || !newPassword || !confirmNewPassword}
          className="w-full bg-primary hover:bg-primary-hover text-white py-4 rounded-lg font-semibold tracking-wide shadow-lg shadow-primary/20 hover:shadow-primary/40 hover:scale-[1.01] active:scale-95 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
        >
          {isLoading ? <span className="auth-spinner" /> : 'Reset password'}
        </button>

        <div className="text-center pt-2">
          <p className="text-white/60 text-sm">
            Remember your password?{' '}
            <Link to="/login" className="text-primary font-bold hover:underline underline-offset-4 transition-all ml-1">Sign In</Link>
          </p>
        </div>
      </form>
    </div>
  );
}
