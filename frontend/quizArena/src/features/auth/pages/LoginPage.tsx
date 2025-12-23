import { useState } from 'react';
import { useAuth } from '../auth.context';
import { authApi } from '../auth.api';
import { useNavigate, Link } from 'react-router-dom';
import styles from '../../../styles/auth.module.scss';

export default function LoginPage() {
  const [form, setForm] = useState({ username: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await authApi.login(form);
      login(res.user, res.token);
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Đăng nhập thất bại');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.authContainer}>
      <div className={styles.formWrapper}>
        <div className={styles.formCard}>
          <h2 className={styles.title}>QuizArena</h2>
          
          <form onSubmit={handleSubmit} className={styles.form}>
            {error && (
              <div className={styles.errorMessage}>
                {error}
              </div>
            )}
            
            <div className={styles.inputGroup}>
              <input
                type="text"
                placeholder="Tên đăng nhập"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                required
                autoComplete="username"
              />
            </div>
            
            <div className={styles.inputGroup}>
              <input
                type="password"
                placeholder="Mật khẩu"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
                autoComplete="current-password"
              />
            </div>
            
            <button
              type="submit"
              disabled={loading}
              className={styles.submitButton}
            >
              {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </button>
          </form>
          
          <div className={styles.linksContainer}>
            <p>
              Chưa có tài khoản? <Link to="/register" className={styles.link}>Đăng ký ngay</Link>
            </p>
            <p>
              <Link to="/forgot-password" className={styles.link}>Quên mật khẩu?</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}