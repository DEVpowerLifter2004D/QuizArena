import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/auth/auth.context';
import styles from '../../styles/MainLayout.module.scss';

interface MainLayoutProps {
  children: React.ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleLogin = () => {
    navigate('/login');
  };

  const handleSignUp = () => {
    navigate('/register');
  };

  return (
    <div className={styles.mainLayout}>
      {/* Header/Navigation */}
      <nav className={styles.navbar}>
        <div className={styles.navContainer}>
          <div className={styles.navLeft}>
            <Link to="/" className={styles.logo}>
              <span className={styles.logoText}>QUIZ</span>
              <span className={styles.logoAccent}>ARENA</span>
            </Link>
          </div>
          <div className={styles.navRight}>
            <Link to="/leaderboard" className={styles.navLink}>Leaderboard</Link>
            {user ? (
              <>
                <Link to="/profile" className={styles.navLink}>{user.username}</Link>
                <span className={styles.userScore}>{user.scoreTotal}pts</span>
                <button className={styles.btnSignup} onClick={handleLogout}>Logout</button>
              </>
            ) : (
              <>
                <button className={styles.navLinkBtn} onClick={handleLogin}>Login</button>
                <button className={styles.btnSignup} onClick={handleSignUp}>Sign Up</button>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className={styles.mainContent}>
        {children}
      </main>

      {/* Footer */}
      <footer className={styles.footer}>
        <div className={styles.footerContainer}>
          <div className={styles.footerBrand}>
            <div className={styles.footerLogo}>
              <span className={styles.logoText}>QUIZ</span>
              <span className={styles.logoAccent}>ARENA</span>
            </div>
            <p className={styles.footerTagline}>Survive. Compete. Conquer.</p>
          </div>

          <div className={styles.footerLinks}>
            <div className={styles.footerCol}>
              <h4>Platform</h4>
              <Link to="/features">Features</Link>
              <Link to="/leaderboard">Leaderboard</Link>
              <Link to="/tournaments">Tournaments</Link>
            </div>
            <div className={styles.footerCol}>
              <h4>Resources</h4>
              <Link to="/documentation">Documentation</Link>
              <Link to="/community">Community</Link>
              <Link to="/support">Support</Link>
            </div>
            <div className={styles.footerCol}>
              <h4>Legal</h4>
              <Link to="/privacy">Privacy</Link>
              <Link to="/terms">Terms</Link>
              <Link to="/guidelines">Guidelines</Link>
            </div>
          </div>
        </div>

        <div className={styles.footerBottom}>
          <p>&copy; 2025 Quiz Arena. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}