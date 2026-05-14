import LoginForm from '../features/auth/components/LoginForm';
import '../features/auth/styles/auth.css';

export default function LoginPage() {
  return (
    <>
      {/* Background */}
      <div className="auth-bg" />

      <div className="auth-layout">
        {/* Left panel */}
        <aside className="auth-panel">
          {/* Logo */}
          <div className="auth-logo">
            <div className="auth-logo-icon">
              <span>Antize</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </div>
            <span className="auth-logo-name">Game</span>
          </div>

          <h1 className="auth-form-title">Login</h1>

          <LoginForm />
        </aside>
      </div>

      {/* Demo note */}
      <div className="auth-note">
        <div><strong>Note:</strong> The server may not respond (using a free service for the demo)</div>
        <div>If this happens, you can use: <strong>Username: Admin &nbsp; Password: Password</strong></div>
      </div>
    </>
  );
}