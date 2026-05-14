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

  // ── Step 1: Gửi mã xác thực ──────────────────────────────
  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setIsSending(true);
    setError('');
    try {
      await authApi.sendVerification(email.trim());
      setSuccess('Verification code sent! Please check your email.');
      setStep('form');
      // Đếm ngược 60s để resend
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
  data?.message ||
  data?.error ||
  (typeof data === 'string' ? data : 'Failed to send verification code.')
);

    } finally {
      setIsSending(false);
    }
  };

  // ── Resend code ───────────────────────────────────────────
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

  // ── Step 2: Đăng ký ───────────────────────────────────────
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
  data?.message ||
  data?.error ||
  (typeof data === 'string' ? data : 'Failed to register.')
);


} finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Error */}
      {error && (
        <div className="auth-error">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>{error}</span>
        </div>
      )}
      {/* Success */}
      {success && (
        <div className="auth-success">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
          </svg>
          <span>{success}</span>
        </div>
      )}

      {/* ── STEP 1: Email ── */}
      {step === 'email' && (
        <form onSubmit={handleSendCode} noValidate>
          <div className="auth-field">
            <label>Email address</label>
            <div className="auth-input-wrap">
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(''); }}
                autoFocus
                disabled={isSending}
              />
            </div>
          </div>

          <button
            type="submit"
            className="auth-btn-primary"
            disabled={isSending || !email.trim()}
          >
            {isSending ? <span className="auth-spinner" /> : 'Send verification code'}
          </button>

          <div className="auth-panel-footer">
            <Link to="/login" className="auth-btn-ghost">Back to login</Link>
          </div>
        </form>
      )}

      {/* ── STEP 2: Full form ── */}
      {step === 'form' && (
        <form onSubmit={handleRegister} noValidate>
          {/* Email (readonly) */}
          <div className="auth-field">
            <label>Email</label>
            <div className="auth-input-wrap">
              <input type="email" value={email} disabled style={{ paddingRight: '14px' }} />
            </div>
          </div>

          {/* Verification code */}
          <div className="auth-field">
            <label>Verification code</label>
            <div className="auth-input-wrap" style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                placeholder="6-digit code"
                value={verificationCode}
                onChange={(e) => { setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
                maxLength={6}
                disabled={isLoading}
                style={{ letterSpacing: '6px', fontSize: '16px' }}
              />
              <button
                type="button"
                className="auth-resend-btn"
                onClick={handleResend}
                disabled={countdown > 0 || isSending}
              >
                {isSending ? <span className="auth-spinner" style={{ width: 12, height: 12 }} /> :
                  countdown > 0 ? `${countdown}s` : 'Resend'}
              </button>
            </div>
          </div>

          {/* Username */}
          <div className="auth-field">
            <label>Username</label>
            <div className="auth-input-wrap">
              <input
                type="text"
                placeholder="your_username"
                value={username}
                onChange={(e) => { setUsername(e.target.value); setError(''); }}
                autoComplete="username"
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
                placeholder="Min 8 chars, upper + lower + number"
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(''); }}
                disabled={isLoading}
              />
              <button type="button" className="auth-eye-btn" onClick={() => setShowPwd(v => !v)} tabIndex={-1}>
                {showPwd ? (
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* Confirm Password */}
          <div className="auth-field">
            <label>Confirm password</label>
            <div className="auth-input-wrap">
              <input
                type={showConfirm ? 'text' : 'password'}
                placeholder="Repeat your password"
                value={confirmPassword}
                onChange={(e) => { setConfirmPassword(e.target.value); setError(''); }}
                disabled={isLoading}
              />
              <button type="button" className="auth-eye-btn" onClick={() => setShowConfirm(v => !v)} tabIndex={-1}>
                {showConfirm ? (
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="auth-btn-primary"
            disabled={isLoading || !username.trim() || !password || !verificationCode || verificationCode.length < 6}
          >
            {isLoading ? <span className="auth-spinner" /> : 'Create account'}
          </button>

          <div className="auth-panel-footer">
            <button type="button" className="auth-btn-ghost" onClick={() => { setStep('email'); setError(''); setSuccess(''); }}>
              ← Change email
            </button>
            <Link to="/login" className="auth-btn-ghost">Login</Link>
          </div>
        </form>
      )}
    </>
  );
}