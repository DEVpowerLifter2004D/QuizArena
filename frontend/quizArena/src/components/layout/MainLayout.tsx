// src/components/layout/MainLayout.tsx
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

  return (
    <div className={styles.mainLayout}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerContent}>
          <Link to="/" className={styles.logo}>
            Quiz<span className={styles.logoHighlight}>Arena</span>
          </Link>

          <nav className={styles.nav}>
            {user ? (
              <>
                <Link to="/lobby" className={styles.navLink}>
                  Phòng chơi
                </Link>
                <Link to="/leaderboard" className={styles.navLink}>
                  Bảng xếp hạng
                </Link>
                <div className={styles.userMenu}>
                  <span className={styles.username}>{user.username}</span>
                  <span className={styles.userScore}>{user.scoreTotal} điểm</span>
                  <button onClick={handleLogout} className={styles.logoutBtn}>
                    Đăng xuất
                  </button>
                </div>
              </>
            ) : (
              <>
                <Link to="/login" className={styles.navLink}>
                  Đăng nhập
                </Link>
                <Link to="/register" className={styles.btnRegister}>
                  Đăng ký
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className={styles.mainContent}>
        {children}
      </main>

      {/* Footer */}
      <footer className={styles.footer}>
        <div className={styles.footerContent}>
          <div className={styles.footerSection}>
            <h3>QuizArena</h3>
            <p>Nền tảng quiz trực tuyến hàng đầu Việt Nam</p>
          </div>
          <div className={styles.footerSection}>
            <h4>Về chúng tôi</h4>
            <Link to="/about">Giới thiệu</Link>
            <Link to="/contact">Liên hệ</Link>
            <Link to="/terms">Điều khoản</Link>
          </div>
          <div className={styles.footerSection}>
            <h4>Hỗ trợ</h4>
            <Link to="/faq">FAQ</Link>
            <Link to="/help">Trợ giúp</Link>
            <Link to="/feedback">Góp ý</Link>
          </div>
        </div>
        <div className={styles.footerBottom}>
          <p>&copy; 2025 QuizArena. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}