import { useState, useRef, useEffect } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState, AppDispatch } from '../../store';
import { logout } from '../../store/authSlice';

const mainLinks = [
  { href: '/home', icon: 'home', label: 'Home' },
  { href: '/dashboard', icon: 'dashboard', label: 'Dashboard' },
  { href: '/arena', icon: 'sports_esports', label: 'Arena' },
  { href: '/quiz-sets', icon: 'category', label: 'Quiz Sets' },
  { href: '/ai-quiz', icon: 'smart_toy', label: 'AI Quiz Gen', badge: 'BETA' },
];

const communityLinks = [
  { href: '/leaderboards', icon: 'leaderboard', label: 'Leaderboards' },
  { href: '/achievements', icon: 'military_tech', label: 'Achievements' },
  { href: '/community', icon: 'groups', label: 'Community' },
];

export default function AppLayout({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const location = useLocation();
  const { isAuthenticated, user } = useSelector((s: RootState) => s.auth);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isActive = (href: string) => {
    if (href === '/') return location.pathname === '/';
    return location.pathname.startsWith(href);
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  return (
    <div className="bg-surface-main text-text-primary font-body-md overflow-x-hidden min-h-screen">
      <nav className={`fixed top-0 w-full z-[60] flex justify-between items-center px-6 h-[72px] bg-surface/80 backdrop-blur-xl border-b border-white/10 shadow-[0_0_20px_rgba(255,77,61,0.08)] transition-all duration-300 ${sidebarOpen ? 'md:pl-[260px]' : 'md:pl-[0]'}`}>
        <div className={`absolute left-0 top-0 h-full flex items-center px-6 border-r border-white/10 bg-surface/80 backdrop-blur-xl transition-all duration-300 overflow-hidden ${sidebarOpen ? 'w-[260px]' : 'w-0 border-r-0 px-0'}`}>
          <div className="flex items-center gap-2 text-headline-md font-headline-md font-extrabold text-primary tracking-tighter whitespace-nowrap">
            <button
              type="button"
              onClick={() => setSidebarOpen(o => !o)}
              className="p-1.5 rounded-lg hover:bg-white/10 transition-colors mr-1"
              aria-label="Toggle sidebar"
            >
              <span className="material-symbols-outlined">{sidebarOpen ? 'menu_open' : 'menu'}</span>
            </button>
            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>military_tech</span>
            QuizArena
          </div>
          <div className="absolute bottom-0 left-0 w-full h-[2px] bg-gradient-to-r from-primary to-transparent opacity-50"></div>
        </div>

        <div className="hidden md:flex flex-1 max-w-xl relative md:ml-8">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-text-muted">search</span>
          <input className="w-full bg-surface-secondary border border-outline-variant rounded-full py-2 pl-10 pr-4 text-body-sm text-text-primary focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/40 transition-all focus:shadow-[0_0_15px_rgba(255,77,61,0.25)]" placeholder="Search quizzes, players, or tournaments..." type="text" />
        </div>

        <div className="flex items-center gap-4 ml-auto">
          <Link to="/create-quiz" className="btn-primary px-4 py-2 text-label-md font-label-md hidden md:flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">add</span>
            Create Quiz
          </Link>

          <div className="flex gap-2">
            <button className="p-2 text-text-muted hover:text-primary hover:bg-white/5 transition-all rounded-full relative">
              <span className="material-symbols-outlined">bolt</span>
            </button>
            <button className="p-2 text-text-muted hover:text-primary hover:bg-white/5 transition-all rounded-full relative">
              <span className="material-symbols-outlined">notifications</span>
              <span className="absolute top-1 right-1 w-2 h-2 bg-primary rounded-full"></span>
            </button>
          </div>

          {isAuthenticated ? (
            <div className="relative" ref={menuRef}>
              <div className="flex items-center gap-3 pl-4 border-l border-white/10 cursor-pointer hover:bg-white/5 p-2 rounded-xl transition-all" onClick={() => setShowUserMenu(!showUserMenu)}>
                <div className="text-right hidden sm:block">
                  <p className="text-label-md font-label-md text-text-primary">{user?.username ?? 'Player'}</p>
                  <p className="text-label-sm font-label-sm text-primary">Rank #{user?.rank ?? Math.floor(Math.random() * 100) + 1}</p>
                  <div className="w-full h-1 bg-white/10 rounded-full mt-1 overflow-hidden">
                    <div className="w-3/4 h-full bg-primary shadow-[0_0_8px_rgba(255,77,61,0.6)]"></div>
                  </div>
                </div>
                <img alt="avatar" className="w-10 h-10 rounded-full border-2 border-primary" src={user?.avatarUrl ?? 'https://lh3.googleusercontent.com/aida-public/AB6AXuCdEbVupUKwZxwtwpr6czqsyHnQ9Hx4xa2_Fq0R-B15MtaPiZf4CtuiNHNrg9ZhGD94lifHX0Ru3oHOFuQ3nUxgYaB0703JGo7BxIiox02xlzA2CggD5_8PXt0FWgmahFr3g4kjLaqEJZP6wQ5yi6TGKpDdBLIssEyr4EsWdJOZoD4OT17ZvOvrgT_kl9K4uQ7SE0mdF1M3XuQHKDsWGBCoakFo9bx0-SRsH03esYlyyg8kC5Sdxfw0LjJ5nbQTpmxvmcW39BaIfv4'} />
              </div>

              {showUserMenu && (
                <div className="absolute right-0 top-full mt-2 w-56 bg-surface-secondary border border-white/10 rounded-xl shadow-2xl backdrop-blur-xl z-[70] overflow-hidden">
                  <div className="p-4 border-b border-white/10">
                    <p className="text-label-md font-label-md text-text-primary">{user?.username}</p>
                    <p className="text-label-sm font-label-sm text-text-muted">{user?.email}</p>
                  </div>
                  <div className="p-2">
                    <button onClick={() => { setShowUserMenu(false); navigate('/dashboard'); }} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-label-md font-label-md text-text-muted hover:text-text-primary hover:bg-white/5 transition-colors">
                      <span className="material-symbols-outlined text-[18px]">dashboard</span>
                      Dashboard
                    </button>
                    <button onClick={() => { setShowUserMenu(false); navigate('/profile'); }} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-label-md font-label-md text-text-muted hover:text-text-primary hover:bg-white/5 transition-colors">
                      <span className="material-symbols-outlined text-[18px]">person</span>
                      Profile
                    </button>
                    <button onClick={() => { setShowUserMenu(false); navigate('/settings'); }} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-label-md font-label-md text-text-muted hover:text-text-primary hover:bg-white/5 transition-colors">
                      <span className="material-symbols-outlined text-[18px]">settings</span>
                      Settings
                    </button>
                  </div>
                  <div className="border-t border-white/10 p-2">
                    <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-label-md font-label-md text-red-400 hover:bg-red-500/10 transition-colors">
                      <span className="material-symbols-outlined text-[18px]">logout</span>
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3 pl-4 border-l border-white/10">
              <button onClick={() => navigate('/login')} className="text-label-md font-label-md text-text-muted hover:text-text-primary transition-colors">Login</button>
              <button onClick={() => navigate('/register')} className="btn-primary px-4 py-2 text-label-md font-label-md">Sign Up</button>
            </div>
          )}
        </div>
      </nav>

      <button
        type="button"
        onClick={() => setSidebarOpen(o => !o)}
        className="fixed left-3 top-[88px] z-50 hidden md:flex items-center justify-center w-8 h-8 rounded-lg bg-surface-secondary border border-white/10 text-text-muted hover:text-primary hover:border-primary/30 transition-all"
        aria-label="Toggle sidebar"
      >
        <span className="material-symbols-outlined text-[18px]">{sidebarOpen ? 'chevron_left' : 'chevron_right'}</span>
      </button>

      <aside className={`fixed left-0 top-0 h-screen flex flex-col pt-[88px] pb-6 bg-surface/80 backdrop-blur-xl border-r border-white/10 shadow-2xl hidden md:flex z-40 overflow-y-auto no-scrollbar transition-all duration-300 ${sidebarOpen ? 'w-[260px]' : 'w-0 border-r-0 overflow-hidden'}`}>
        <div className="flex flex-col gap-1 px-4 flex-1">
          <div className="text-label-sm font-label-sm text-text-muted mb-3 px-2 uppercase tracking-widest">Main Menu</div>
          {mainLinks.map((link) => (
            <Link key={link.href} to={link.href}
              className={isActive(link.href)
                ? 'text-primary bg-primary/10 border-l-4 border-primary px-4 py-3 flex items-center gap-3 rounded-r-xl translate-x-1 shadow-[inset_4px_0_12px_rgba(255,77,61,0.2)]'
                : 'text-on-surface-variant px-4 py-3 flex items-center gap-3 rounded-xl hover:bg-white/5 hover:text-on-surface transition-colors'
              }
            >
              <span className="material-symbols-outlined" style={isActive(link.href) ? { fontVariationSettings: "'FILL' 1" } : undefined}>{link.icon}</span>
              <span className="text-label-md font-label-md flex-1">{link.label}</span>
              {link.badge && <span className="bg-primary text-surface-main text-[10px] px-2 py-0.5 rounded-full font-bold">{link.badge}</span>}
            </Link>
          ))}
          <div className="text-label-sm font-label-sm text-text-muted mb-3 mt-6 px-2 uppercase tracking-widest">Community</div>
          {communityLinks.map((link) => (
            <Link key={link.href} to={link.href}
              className="text-on-surface-variant px-4 py-3 flex items-center gap-3 rounded-xl hover:bg-white/5 hover:text-on-surface transition-colors"
            >
              <span className="material-symbols-outlined">{link.icon}</span>
              <span className="text-label-md font-label-md">{link.label}</span>
            </Link>
          ))}
          <div className="mt-auto">
            <Link to="/settings"
              className="text-on-surface-variant px-4 py-3 flex items-center gap-3 rounded-xl hover:bg-white/5 hover:text-on-surface transition-colors"
            >
              <span className="material-symbols-outlined">settings</span>
              <span className="text-label-md font-label-md">Settings</span>
            </Link>
          </div>
        </div>
      </aside>

      <main className={`p-6 md:p-8 min-h-screen bg-[radial-gradient(circle_at_50%_0%,rgba(255,77,61,0.04),transparent_60%)] relative z-0 transition-all duration-300 ${sidebarOpen ? 'md:ml-[260px]' : 'md:ml-0'}`} style={{ paddingTop: 'calc(72px + 1.5rem)' }}>
        {children}
      </main>
    </div>
  );
}
