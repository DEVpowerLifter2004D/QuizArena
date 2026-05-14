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
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
            <polyline points="22,6 12,13 2,6" />
          </svg>
        </div>
        <p className="auth-sent-title">Check your email</p>
        <p className="auth-sent-desc">
          If <strong>{email}</strong> is registered, a reset link has been sent. Check your inbox (and spam folder).
        </p>
        <Link to="/login" className="auth-btn-ghost" style={{ marginTop: '24px', display: 'flex' }}>
          Back to login
        </Link>
      </div>
    );
  }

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

      <p className="auth-subtitle">
        Enter your email and we'll send you a link to reset your password.
      </p>

      <div className="auth-field">
        <label>Email address</label>
        <div className="auth-input-wrap">
          <input
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => { setEmail(e.target.value); setError(''); }}
            autoFocus
            disabled={isLoading}
          />
        </div>
      </div>

      <button
        type="submit"
        className="auth-btn-primary"
        disabled={isLoading || !email.trim()}
      >
        {isLoading ? <span className="auth-spinner" /> : 'Send reset link'}
      </button>

      <div className="auth-panel-footer">
        <Link to="/login" className="auth-btn-ghost">Back to login</Link>
      </div>
    </form>
  );
}