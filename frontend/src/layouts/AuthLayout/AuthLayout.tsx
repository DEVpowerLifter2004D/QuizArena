import { Outlet, useLocation } from 'react-router-dom';
import { AuthFormCard } from '@/features/auth/components/AuthFormCard';
import { AuthHeader } from '@/features/auth/components/AuthHeader';
import { AuthIllustration } from '@/features/auth/components/AuthIllustration';
import {
  AUTH_ARTWORK,
  resolveAuthPageKey,
} from '@/features/auth/data/authArtwork';

export function AuthLayout() {
  const location = useLocation();
  const meta = AUTH_ARTWORK[resolveAuthPageKey(location.pathname)];

  return (
    <div className="auth-page">
      <AuthHeader />

      <main className="auth-main">
        <div className="auth-shell">
          <section className="auth-panel">
            <AuthFormCard>
              <div className="auth-route" key={location.pathname}>
                <Outlet />
              </div>
            </AuthFormCard>
          </section>

          <AuthIllustration meta={meta} />
        </div>
      </main>

      <footer className="auth-footer">
        <span>QuizArena</span>
        <span>Learn. Battle. Level Up.</span>
      </footer>
    </div>
  );
}
