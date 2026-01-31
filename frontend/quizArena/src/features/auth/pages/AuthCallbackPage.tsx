// src/pages/AuthCallback.tsx
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.context';
import { useEffect } from 'react';
import { authApi } from '../auth.api'; // ← THÊM DÒNG NÀY

export default function AuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
  const token = searchParams.get('token');
  const provider = searchParams.get('provider');

  if (token) {
    // Bước 1: Lưu token trước
    localStorage.setItem('token', token);
    
    // Bước 2: Fetch thông tin user bằng token này
    authApi.getProfile()
      .then((userData) => {
        login(userData, token); // ← Giờ có đầy đủ user + token
        console.log(`Đăng nhập ${provider} thành công:`, userData);
        navigate('/', { replace: true });
      })
      .catch((error) => {
        console.error('Lỗi khi lấy thông tin user:', error);
        localStorage.removeItem('token');
        navigate('/login');
      });
  } else {
    navigate('/login');
    console.error('Không nhận được token');
  }
}, [searchParams, login, navigate]);
  return (
    <div style={{ textAlign: 'center', padding: '50px' }}>
      <h2>Đang xử lý đăng nhập {searchParams.get('provider') || ''}...</h2>
      <p>Vui lòng chờ giây lát</p>
    </div>
  );
}