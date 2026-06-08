import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import type { RootState } from '../../store';

interface NavItemProps {
  icon: string;
  label: string;
  active?: boolean;
  onClick?: () => void;
}

function NavItem({ icon, label, active, onClick }: NavItemProps) {
  return (
    <a
      href="#"
      className={`dash-nav-item ${active ? 'dash-nav-item--active' : ''}`}
      onClick={e => { e.preventDefault(); onClick?.(); }}
    >
      <span className="material-symbols-outlined">{icon}</span>
      <span className="dash-nav-label">{label}</span>
    </a>
  );
}

interface SideNavProps {
  activeItem?: string;
}

export default function SideNav({ activeItem = 'home' }: SideNavProps) {
  const navigate = useNavigate();
  const { user } = useSelector((s: RootState) => s.auth);

  const avatarLetter = user?.username?.[0]?.toUpperCase() ?? '?';
  const avatarUrl = user?.avatarUrl;

  return (
    <nav className="dash-sidenav">
      <div className="dash-sidenav-top">
        <NavItem icon="home"           label="Home"        active={activeItem === 'home'}        onClick={() => navigate('/dashboard')} />
        <NavItem icon="sports_esports" label="Arena"       active={activeItem === 'arena'}       onClick={() => navigate('/arena')} />
        <NavItem icon="quiz"           label="Quiz Sets"   active={activeItem === 'quizsets'}    onClick={() => navigate('/quiz-sets')} />
        <NavItem icon="leaderboard"    label="Leaderboard" active={activeItem === 'leaderboard'} onClick={() => navigate('/leaderboard')} />
        <NavItem icon="shopping_cart"  label="Shop"        active={activeItem === 'shop'}        onClick={() => navigate('/shop')} />
      </div>

      <div className="dash-sidenav-bottom">
        {avatarUrl ? (
          <img src={avatarUrl} alt="avatar" className="dash-nav-avatar" />
        ) : (
          <div className="dash-nav-avatar-fallback">{avatarLetter}</div>
        )}
        <span className="dash-nav-rank">
          {user?.role === 'Admin' ? 'Admin' : 'Elite'}
        </span>
      </div>
    </nav>
  );
}
