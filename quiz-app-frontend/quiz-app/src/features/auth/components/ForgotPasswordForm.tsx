import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../../../api/authApi';

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setIsLoading(true);
    setError('');
    try {
      await authApi.forgotPassword(email.trim());
      setSent(true);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="auth-sent-state">
        <div className="auth-sent-icon">
          <span className="material-symbols-outlined text-3xl">mail</span>
        </div>
        <p className="auth-sent-title">Check your email</p>
        <p className="auth-sent-desc">
          If <strong>{email}</strong> is registered, a reset link has been sent. Check your inbox (and spam folder).
        </p>
        <Link to="/login" className="w-full mt-8 bg-primary-container text-on-primary-container py-4 rounded-lg font-headline-md text-headline-md tracking-wide shadow-[0_4px_15px_rgba(130,0,219,0.3)] hover:shadow-[0_0_25px_rgba(130,0,219,0.5)] hover:scale-[1.01] active:scale-95 transition-all duration-300 text-center no-underline">
          Back to login
        </Link>
      </div>
    );
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit} noValidate>
      {error && (
        <div className="auth-error">
          <span className="material-symbols-outlined text-[18px] text-[#fca5a5]">error</span>
          <span>{error}</span>
        </div>
      )}

      <p className="auth-subtitle">
        Enter your email and we'll send you a link to reset your password.
      </p>

      <div className="space-y-2">
        <label className="font-label-md text-on-surface-variant ml-1 text-[12px] uppercase tracking-wider">Email Address</label>
        <div className="relative group">
          <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within:text-primary transition-colors text-[20px]">alternate_email</span>
          <input
            type="email"
            placeholder="challenger@arena.com"
            value={email}
            onChange={(e) => { setEmail(e.target.value); setError(''); }}
            autoFocus
            disabled={isLoading}
            className="w-full bg-surface-container-lowest border border-white/10 rounded-lg py-4 pl-12 pr-4 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 text-on-surface font-body-md placeholder:opacity-20 transition-all disabled:opacity-50"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isLoading || !email.trim()}
        className="w-full bg-primary-container text-on-primary-container py-4 rounded-lg font-headline-md text-headline-md tracking-wide shadow-[0_4px_15px_rgba(130,0,219,0.3)] hover:shadow-[0_0_25px_rgba(130,0,219,0.5)] hover:scale-[1.01] active:scale-95 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
      >
        {isLoading ? <span className="auth-spinner" /> : 'Send reset link'}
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
