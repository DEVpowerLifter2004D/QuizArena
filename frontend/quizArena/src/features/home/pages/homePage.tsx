// src/pages/HomePage.tsx
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/auth.context';
import styles from '../../../styles/homepage.module.scss';

export default function HomePage() {
  const { user } = useAuth();

  return (
    <>
      {/* Hero Section */}
      <section className={styles.heroSection}>
        <div className={styles.heroContent}>
          <h1 className={styles.heroTitle}>
            Quiz<span className={styles.highlight}>Arena</span>
          </h1>
          <p className={styles.heroSubtitle}>
            Thách thức bản thân. Chinh phục tri thức. Trở thành nhà vô địch!
          </p>
          <div className={styles.heroButtons}>
            {user ? (
              <Link to="/lobby" className={styles.btnPrimary}>
                🎮 Bắt đầu chơi
              </Link>
            ) : (
              <>
                <Link to="/login" className={styles.btnPrimary}>
                  Đăng nhập
                </Link>
                <Link to="/register" className={styles.btnSecondary}>
                  Đăng ký ngay
                </Link>
              </>
            )}
          </div>
        </div>
        
        {/* Animated Background Elements */}
        <div className={styles.floatingElements}>
          <div className={styles.floatingCircle}></div>
          <div className={styles.floatingCircle}></div>
          <div className={styles.floatingCircle}></div>
        </div>
      </section>

      {/* Features Section */}
      <section className={styles.featuresSection}>
        <h2 className={styles.sectionTitle}>Tính năng nổi bật</h2>
        <div className={styles.featuresGrid}>
          <div className={styles.featureCard}>
            <div className={styles.featureIcon}>🎮</div>
            <h3>Chế độ Solo</h3>
            <p>Thách thức bản thân với hàng nghìn câu hỏi đa dạng</p>
          </div>
          <div className={styles.featureCard}>
            <div className={styles.featureIcon}>👥</div>
            <h3>Chế độ Couple</h3>
            <p>Thi đấu trực tiếp với bạn bè và người chơi khác</p>
          </div>
          <div className={styles.featureCard}>
            <div className={styles.featureIcon}>🏆</div>
            <h3>Bảng xếp hạng</h3>
            <p>Leo rank và trở thành huyền thoại QuizArena</p>
          </div>
          <div className={styles.featureCard}>
            <div className={styles.featureIcon}>📊</div>
            <h3>Thống kê chi tiết</h3>
            <p>Theo dõi tiến trình và phát triển kỹ năng</p>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className={styles.statsSection}>
        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <div className={styles.statNumber}>10K+</div>
            <div className={styles.statLabel}>Người chơi</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statNumber}>50K+</div>
            <div className={styles.statLabel}>Câu hỏi</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statNumber}>100K+</div>
            <div className={styles.statLabel}>Trận đấu</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statNumber}>24/7</div>
            <div className={styles.statLabel}>Online</div>
          </div>
        </div>
      </section>

      {/* How to Play Section */}
      <section className={styles.howToPlaySection}>
        <h2 className={styles.sectionTitle}>Cách chơi</h2>
        <div className={styles.stepsGrid}>
          <div className={styles.stepCard}>
            <div className={styles.stepNumber}>1</div>
            <h3>Đăng ký tài khoản</h3>
            <p>Tạo tài khoản miễn phí chỉ trong 30 giây</p>
          </div>
          <div className={styles.stepCard}>
            <div className={styles.stepNumber}>2</div>
            <h3>Chọn chế độ chơi</h3>
            <p>Solo để luyện tập hoặc Couple để thi đấu</p>
          </div>
          <div className={styles.stepCard}>
            <div className={styles.stepNumber}>3</div>
            <h3>Trả lời câu hỏi</h3>
            <p>Sử dụng kiến thức và tốc độ để chiến thắng</p>
          </div>
          <div className={styles.stepCard}>
            <div className={styles.stepNumber}>4</div>
            <h3>Leo rank & Nhận thưởng</h3>
            <p>Tích lũy điểm và trở thành cao thủ</p>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className={styles.ctaSection}>
        <div className={styles.ctaContent}>
          <h2>Sẵn sàng thử thách?</h2>
          <p>Tham gia cộng đồng QuizArena ngay hôm nay!</p>
          {!user && (
            <Link to="/register" className={styles.btnCta}>
              Đăng ký miễn phí
            </Link>
          )}
        </div>
      </section>
    </>
  );
}