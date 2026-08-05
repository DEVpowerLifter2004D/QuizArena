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
      <div className="p-8 rounded-2xl backdrop-blur-sm bg-black/50 border border-white/10">
        <div className="flex flex-col items-center text-center">
          <div className="w-[72px] h-[72px] border border-primary/25 rounded-full flex items-center justify-center text-primary mb-6">
            <span className="material-symbols-outlined text-3xl">mail</span>
          </div>
          <p className="text-xl font-bold text-white mb-3">Check your email</p>
          <p className="text-sm text-white/50 leading-relaxed max-w-[300px]">
            If <strong className="text-white">{email}</strong> is registered, a reset link has been sent. Check your inbox (and spam folder).
          </p>
          <Link to="/login" className="w-full mt-8 bg-primary hover:bg-primary-hover text-white py-4 rounded-lg font-semibold tracking-wide shadow-lg shadow-primary/20 hover:shadow-primary/40 hover:scale-[1.01] active:scale-95 transition-all duration-300 text-center no-underline">
            Back to login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 rounded-2xl backdrop-blur-sm bg-black/50 border border-white/10">
      <div className="text-center mb-6">
        <h2 className="text-3xl font-bold text-white">QuizArena</h2>
        <p className="text-white/50 text-sm mt-1">Enter your email to reset your password</p>
      </div>
      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="auth-error">
            <span className="material-symbols-outlined text-[18px] text-[#fca5a5]">error</span>
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-white/60 text-[12px] uppercase tracking-wider ml-1">Email Address</label>
          <div className="relative group">
            <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-white/40 group-focus-within:text-primary transition-colors text-[20px]">alternate_email</span>
            <input
              type="email"
              placeholder="challenger@arena.com"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setError(''); }}
              autoFocus
              disabled={isLoading}
              className="w-full bg-white/5 border border-white/10 rounded-lg py-4 pl-12 pr-4 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 text-white placeholder-white/40 transition-all disabled:opacity-50"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading || !email.trim()}
          className="w-full bg-primary hover:bg-primary-hover text-white py-4 rounded-lg font-semibold tracking-wide shadow-lg shadow-primary/20 hover:shadow-primary/40 hover:scale-[1.01] active:scale-95 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
        >
          {isLoading ? <span className="auth-spinner" /> : 'Send reset link'}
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
