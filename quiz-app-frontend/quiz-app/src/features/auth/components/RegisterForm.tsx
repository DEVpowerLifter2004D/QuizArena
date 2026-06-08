import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authApi } from '../../../api/authApi';

type Step = 'email' | 'form';

export default function RegisterForm() {
  const navigate = useNavigate();

  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [countdown, setCountdown] = useState(0);

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setIsSending(true);
    setError('');
    try {
      await authApi.sendVerification(email.trim());
      setSuccess('Verification code sent! Please check your email.');
      setStep('form');
      setCountdown(60);
      const timer = setInterval(() => {
        setCountdown((v) => {
          if (v <= 1) { clearInterval(timer); return 0; }
          return v - 1;
        });
      }, 1000);
    } catch (err: any) {
      const data = err?.response?.data;
      setError(
        data?.message || data?.error || (typeof data === 'string' ? data : 'Failed to send verification code.')
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0 || isSending) return;
    setIsSending(true);
    setError('');
    setSuccess('');
    try {
      await authApi.sendVerification(email.trim());
      setSuccess('New code sent!');
      setCountdown(60);
      const timer = setInterval(() => {
        setCountdown((v) => {
          if (v <= 1) { clearInterval(timer); return 0; }
          return v - 1;
        });
      }, 1000);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to resend.');
    } finally {
      setIsSending(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setIsLoading(true);
    try {
      await authApi.register({
        username: username.trim(),
        email: email.trim(),
        password,
        confirmPassword,
        verificationCode: verificationCode.trim(),
      });
      navigate('/login', { state: { registered: true } });
    } catch (err: any) {
      const data = err?.response?.data;
      setError(
        data?.message || data?.error || (typeof data === 'string' ? data : 'Failed to register.')
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {error && (
        <div className="auth-error">
          <span className="material-symbols-outlined text-[18px] text-[#fca5a5]">error</span>
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="auth-success">
          <span className="material-symbols-outlined text-[18px] text-[#deb7ff]">check_circle</span>
          <span>{success}</span>
        </div>
      )}

      {step === 'email' && (
        <form className="space-y-5" onSubmit={handleSendCode} noValidate>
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
                disabled={isSending}
                className="w-full bg-surface-container-lowest border border-white/10 rounded-lg py-4 pl-12 pr-4 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 text-on-surface font-body-md placeholder:opacity-20 transition-all disabled:opacity-50"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSending || !email.trim()}
            className="w-full bg-primary-container text-on-primary-container py-4 rounded-lg font-headline-md text-headline-md tracking-wide shadow-[0_4px_15px_rgba(130,0,219,0.3)] hover:shadow-[0_0_25px_rgba(130,0,219,0.5)] hover:scale-[1.01] active:scale-95 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
          >
            {isSending ? <span className="auth-spinner" /> : 'Send verification code'}
          </button>

          <div className="text-center pt-2">
            <p className="font-body-md text-on-surface-variant opacity-70">
              Already have an account?{' '}
              <Link to="/login" className="text-secondary font-bold hover:underline underline-offset-4 transition-all ml-1">Sign In</Link>
            </p>
          </div>
        </form>
      )}

      {step === 'form' && (
        <form className="space-y-5" onSubmit={handleRegister} noValidate>
          <div className="space-y-2">
            <label className="font-label-md text-on-surface-variant ml-1 text-[12px] uppercase tracking-wider">Email</label>
            <div className="relative group">
              <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">alternate_email</span>
              <input type="email" value={email} disabled
                className="w-full bg-surface-container-lowest border border-white/10 rounded-lg py-4 pl-12 pr-4 text-on-surface font-body-md opacity-60 cursor-not-allowed" />
            </div>
          </div>

          <div className="space-y-2">
            <label className="font-label-md text-on-surface-variant ml-1 text-[12px] uppercase tracking-wider">Verification code</label>
            <div className="flex gap-3">
              <div className="relative group flex-1">
                <input
                  type="text"
                  placeholder="6-digit code"
                  value={verificationCode}
                  onChange={(e) => { setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
                  maxLength={6}
                  disabled={isLoading}
                  className="w-full bg-surface-container-lowest border border-white/10 rounded-lg py-4 px-4 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 text-on-surface font-body-md text-center tracking-[8px] text-lg placeholder:opacity-20 transition-all disabled:opacity-50"
                />
              </div>
              <button
                type="button"
                className="auth-resend-btn"
                onClick={handleResend}
                disabled={countdown > 0 || isSending}
              >
                {isSending ? <span className="auth-spinner" style={{ width: 14, height: 14 }} /> :
                  countdown > 0 ? `${countdown}s` : 'Resend'}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="font-label-md text-on-surface-variant ml-1 text-[12px] uppercase tracking-wider">Username</label>
            <div className="relative group">
              <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within:text-primary transition-colors text-[20px]">person</span>
              <input
                type="text"
                placeholder="recruit_404"
                value={username}
                onChange={(e) => { setUsername(e.target.value); setError(''); }}
                autoComplete="username"
                disabled={isLoading}
                className="w-full bg-surface-container-lowest border border-white/10 rounded-lg py-4 pl-12 pr-4 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 text-on-surface font-body-md placeholder:opacity-20 transition-all disabled:opacity-50"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="font-label-md text-on-surface-variant ml-1 text-[12px] uppercase tracking-wider">Password</label>
              <div className="relative group">
                <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within:text-primary transition-colors text-[20px]">lock</span>
                <input
                  type={showPwd ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(''); }}
                  disabled={isLoading}
                  className="w-full bg-surface-container-lowest border border-white/10 rounded-lg py-4 pl-12 pr-10 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 text-on-surface font-body-md placeholder:opacity-20 transition-all disabled:opacity-50"
                />
                <button type="button" className="auth-eye-btn" onClick={() => setShowPwd(v => !v)} tabIndex={-1}>
                  <span className="material-symbols-outlined text-[20px]">{showPwd ? 'visibility_off' : 'visibility'}</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="font-label-md text-on-surface-variant ml-1 text-[12px] uppercase tracking-wider">Confirm</label>
              <div className="relative group">
                <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within:text-primary transition-colors text-[20px]">verified_user</span>
                <input
                  type={showConfirm ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => { setConfirmPassword(e.target.value); setError(''); }}
                  disabled={isLoading}
                  className="w-full bg-surface-container-lowest border border-white/10 rounded-lg py-4 pl-12 pr-10 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 text-on-surface font-body-md placeholder:opacity-20 transition-all disabled:opacity-50"
                />
                <button type="button" className="auth-eye-btn" onClick={() => setShowConfirm(v => !v)} tabIndex={-1}>
                  <span className="material-symbols-outlined text-[20px]">{showConfirm ? 'visibility_off' : 'visibility'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3 px-1">
            <input className="mt-1 w-4 h-4 rounded border-white/20 bg-surface-container-lowest text-primary focus:ring-primary/40 focus:ring-offset-0 transition-all" id="terms" type="checkbox" />
            <label className="font-label-md text-[13px] text-on-surface-variant leading-relaxed cursor-pointer hover:text-on-surface transition-colors" htmlFor="terms">
              I accept the <a className="text-primary underline decoration-primary/30 underline-offset-4" href="#">Terms and Conditions</a> and agree to the combat protocols.
            </label>
          </div>

          <button
            type="submit"
            disabled={isLoading || !username.trim() || !password || !verificationCode || verificationCode.length < 6}
            className="w-full bg-primary-container text-on-primary-container py-4 rounded-lg font-headline-md text-headline-md tracking-wide shadow-[0_4px_15px_rgba(130,0,219,0.3)] hover:shadow-[0_0_25px_rgba(130,0,219,0.5)] hover:scale-[1.01] active:scale-95 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
          >
            {isLoading ? <span className="auth-spinner" /> : 'Claim Your Rank'}
          </button>

          <div className="text-center pt-2">
            <p className="font-body-md text-on-surface-variant opacity-70">
              Already have an account?{' '}
              <Link to="/login" className="text-secondary font-bold hover:underline underline-offset-4 transition-all ml-1">Sign In</Link>
            </p>
            <button type="button" onClick={() => { setStep('email'); setError(''); setSuccess(''); }}
              className="font-label-md text-[13px] text-on-surface-variant/50 hover:text-primary transition-colors inline-block mt-3">← Change email</button>
          </div>
        </form>
      )}
    </>
  );
}
