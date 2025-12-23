// src/features/auth/pages/ForgotPasswordPage.tsx
import { useState } from 'react';
import { authApi } from '../auth.api';
import { Link } from 'react-router-dom';
import styles from '../../../styles/auth.module.scss';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    setError('');

    try {
      await authApi.forgotPassword({ email });
      setMessage('Đã gửi link đặt lại mật khẩu đến email của bạn!');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gửi thất bại. Email không tồn tại?');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.authContainer}>
      <div className={styles.formWrapper}>
        <div className={styles.formCard}>
          <h1 className={styles.title}>Quên Mật Khẩu</h1>

          {error && <p className={styles.errorMessage}>{error}</p>}
          {message && <p style={{ color: '#00ff00', textAlign: 'center', fontWeight: 'bold' }}>{message}</p>}

          <form onSubmit={handleSubmit} className={styles.form}>
            <div className={styles.inputGroup}>
              <input
                type="email"
                placeholder="Nhập email của bạn"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <button
              type="submit"
              className={styles.submitButton}
              disabled={loading}
            >
              {loading ? 'Đang gửi...' : 'Gửi Link Đặt Lại'}
            </button>
          </form>

          <div className={styles.linksContainer}>
            <Link to="/login" className={styles.link}>Quay lại đăng nhập</Link>
          </div>
        </div>
      </div>
    </div>
  );
}