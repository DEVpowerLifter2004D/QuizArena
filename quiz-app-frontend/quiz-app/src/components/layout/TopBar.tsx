import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import type { RootState, AppDispatch } from '../../store';
import { logout } from '../../store/authSlice';

function TopBarBtn({ icon }: { icon: string }) {
  return (
    <button className="dash-topbar-btn">
      <span className="material-symbols-outlined">{icon}</span>
    </button>
  );
}

export default function TopBar() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { user } = useSelector((s: RootState) => s.auth);

  const avatarLetter = user?.username?.[0]?.toUpperCase() ?? '?';
  const avatarUrl = user?.avatarUrl;

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login', { replace: true });
  };

  return (
    <header className="dash-topbar">
      <span className="dash-topbar-title">QuizArena</span>
      <div className="dash-topbar-right">
        <TopBarBtn icon="military_tech" />
        <TopBarBtn icon="electric_bolt" />
        <TopBarBtn icon="database" />

        <div className="dash-topbar-user">
          {avatarUrl ? (
            <img src={avatarUrl} alt="avatar" className="dash-topbar-avatar" />
          ) : (
            <div className="dash-topbar-avatar-fallback">{avatarLetter}</div>
          )}
          <span className="dash-topbar-username">{user?.username}</span>
          <button className="dash-logout-btn" onClick={handleLogout} title="Logout">
            <span className="material-symbols-outlined">logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}