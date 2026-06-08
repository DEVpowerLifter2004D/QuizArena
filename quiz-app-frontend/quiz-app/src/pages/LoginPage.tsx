import { useNavigate, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../store';
import { loginThunk } from '../store/authSlice';
import QuizArenaLogin from '../components/ui/gaming-login';

export default function LoginPage() {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const { isAuthenticated } = useSelector((s: RootState) => s.auth);

  const handleLogin = async (email: string, password: string, remember: boolean) => {
    const result = await dispatch(loginThunk({ username: email, password }));
    if (loginThunk.fulfilled.match(result)) {
      navigate('/dashboard', { replace: true });
    }
  };

  if (isAuthenticated) {
    return null;
  }

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center px-4 py-12">
      <QuizArenaLogin.VideoBackground videoUrl="/videos/arena-bg.mp4" />

      <div className="relative z-20 w-full max-w-md">
        <QuizArenaLogin.LoginForm onSubmit={handleLogin} />
      </div>

      <footer className="absolute bottom-4 left-0 right-0 text-center text-white/60 text-sm z-20">
        © 2024 QuizArena. Master the Arena of Knowledge.
      </footer>
    </div>
  );
}
