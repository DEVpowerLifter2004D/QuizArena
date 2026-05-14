import ForgotPasswordForm from '../features/auth/components/ForgotPasswordForm';
import '../features/auth/styles/auth.css';

export default function ForgotPasswordPage() {
  return (
    <>
      <div className="auth-bg" />
      <div className="auth-layout">
        <aside className="auth-panel">
          <div className="auth-logo">
            <div className="auth-logo-icon">
              <span>Antize</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </div>
            <span className="auth-logo-name">Game</span>
          </div>
          <h1 className="auth-form-title">Forgot password</h1>
          <ForgotPasswordForm />
        </aside>
      </div>
    </>
  );
}