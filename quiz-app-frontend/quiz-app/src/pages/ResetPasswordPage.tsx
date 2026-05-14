import ResetPasswordForm from '../features/auth/components/ResetPasswordForm';
import '../features/auth/styles/auth.css';

export default function ResetPasswordPage() {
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
          <h1 className="auth-form-title">Reset password</h1>
          <ResetPasswordForm />
        </aside>
      </div>
    </>
  );
}