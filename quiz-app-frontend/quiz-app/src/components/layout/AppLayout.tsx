import { useState, useRef, useEffect } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'motion/react';
import type { RootState, AppDispatch } from '../../store';
import { logout } from '../../store/authSlice';
import { Sidebar, SidebarBody, SidebarLink, useSidebar } from '../ui/sidebar';
import { cn } from '../../lib/utils';

const mainLinks = [
  { href: '/home', icon: 'home', label: 'Home' },
  { href: '/dashboard', icon: 'dashboard', label: 'Dashboard' },
  { href: '/arena', icon: 'sports_esports', label: 'Arena' },
  { href: '/quiz-sets', icon: 'category', label: 'Quiz Sets' },
  { href: '/srs', icon: 'event_repeat', label: 'Ôn tập SRS' },
  { href: '/learning-progress', icon: 'insights', label: 'Tiến độ học tập' },
  { href: '/ai-battle', icon: 'smart_toy', label: 'AI Battle', badge: 'BETA' },
];

const communityLinks = [
  { href: '/leaderboards', icon: 'leaderboard', label: 'Leaderboards' },
  { href: '/achievements', icon: 'military_tech', label: 'Achievements' },
  { href: '/community', icon: 'groups', label: 'Community' },
];

function SidebarLabel({ children, className }: { children: ReactNode; className?: string }) {
  const { open, animate } = useSidebar();
  return (
    <motion.span
      animate={{
        display: animate ? (open ? 'inline-block' : 'none') : 'inline-block',
        opacity: animate ? (open ? 1 : 0) : 1,
      }}
      className={cn('whitespace-nowrap text-sm transition-opacity duration-150', className)}
    >
      {children}
    </motion.span>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const location = useLocation();
  const { isAuthenticated, user } = useSelector((s: RootState) => s.auth);
  const [sidebarOpen, setSidebarOpen] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= 1024
  );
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
    <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} animate>
      <div className="flex h-screen overflow-hidden bg-surface-main text-text-primary font-body-md">
        {/* ── Sidebar (desktop hover-expand + mobile drawer) ── */}
        <SidebarBody className="md:justify-between md:gap-4 md:border-r md:border-white/10 md:bg-surface/80 md:backdrop-blur-xl">
          <div className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden px-2 no-scrollbar">
            {/* Logo */}
            <div className="flex items-center justify-between pt-1 pb-2">
              {sidebarOpen ? (
                <div className="flex items-center gap-2 px-1 whitespace-nowrap text-headline-md font-headline-md font-extrabold text-primary tracking-tighter">
                  <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>military_tech</span>
                  QuizArena
                </div>
              ) : (
                <div className="flex w-full items-center justify-center">
                  <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>military_tech</span>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-1">
              <SidebarLabel className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-text-muted">Main Menu</SidebarLabel>
              {mainLinks.map((link) => (
                <SidebarLink
                  key={link.href}
                  link={{
                    label: link.label,
                    to: link.href,
                    icon: (
                      <span
                        className={cn('material-symbols-outlined text-[20px]', isActive(link.href) ? 'text-primary' : 'text-on-surface-variant')}
                        style={isActive(link.href) ? { fontVariationSettings: "'FILL' 1" } : undefined}
                      >
                        {link.icon}
                      </span>
                    ),
                  }}
                  className={cn(
                    'rounded-xl transition-colors',
                    isActive(link.href)
                      ? 'bg-primary/10 text-primary shadow-[inset_3px_0_0_rgba(255,77,61,0.6)]'
                      : 'text-on-surface-variant hover:bg-white/5 hover:text-on-surface'
                  )}
                >
                  {link.badge && (
                    <span className="ml-auto bg-primary text-surface-main text-[10px] px-2 py-0.5 rounded-full font-bold">BETA</span>
                  )}
                </SidebarLink>
              ))}

              <SidebarLabel className="px-3 pb-1 pt-6 text-[10px] font-semibold uppercase tracking-widest text-text-muted">Community</SidebarLabel>
              {communityLinks.map((link) => (
                <SidebarLink
                  key={link.href}
                  link={{
                    label: link.label,
                    to: link.href,
                    icon: <span className="material-symbols-outlined text-[20px] text-on-surface-variant">{link.icon}</span>,
                  }}
                  className="rounded-xl px-3 py-2.5 text-on-surface-variant transition-colors hover:bg-white/5 hover:text-on-surface"
                />
              ))}
            </div>
          </div>

          {/* Bottom: settings + profile/logout */}
          <div className="flex flex-col gap-1 px-2 pb-2">
            <SidebarLink
              link={{
                label: 'Settings',
                to: '/settings',
                icon: <span className="material-symbols-outlined text-[20px] text-on-surface-variant">settings</span>,
              }}
              className="rounded-xl text-on-surface-variant transition-colors hover:bg-white/5 hover:text-on-surface"
            />
            <button
              onClick={handleLogout}
              className={cn(
                'flex items-center gap-3 rounded-xl py-2.5 text-red-400 transition-colors hover:bg-red-500/10',
                sidebarOpen ? 'px-3' : 'justify-center px-0'
              )}
            >
              <span className="material-symbols-outlined text-[20px]">logout</span>
              <SidebarLabel>Logout</SidebarLabel>
            </button>
          </div>
        </SidebarBody>

        {/* ── Content column ── */}
        <div className="flex min-w-0 flex-1 flex-col">
          <nav className="flex h-[72px] shrink-0 items-center gap-4 border-b border-white/10 bg-surface/80 px-6 backdrop-blur-xl">
            {/* Mobile hamburger */}
            <button
              type="button"
              onClick={() => setSidebarOpen((o) => !o)}
              className="p-1.5 rounded-lg hover:bg-white/10 transition-colors text-text-muted md:hidden"
              aria-label="Toggle menu"
            >
              <span className="material-symbols-outlined">{sidebarOpen ? 'close' : 'menu'}</span>
            </button>

            {/* Mobile brand */}
            <span className="flex items-center gap-1.5 text-headline-md font-headline-md font-extrabold tracking-tighter text-primary md:hidden">
              <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>military_tech</span>
              QuizArena
            </span>

            {/* Search */}
            <div className="relative ml-2 hidden md:flex md:flex-1 md:max-w-xl">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-text-muted">search</span>
              <input className="w-full bg-surface-secondary border border-outline-variant rounded-full py-2 pl-10 pr-4 text-body-sm text-text-primary focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/40 transition-all focus:shadow-[0_0_15px_rgba(255,77,61,0.25)]" placeholder="Search quizzes, players, or tournaments..." type="text" />
            </div>

            {/* Actions */}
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

          <main className="flex-1 overflow-y-auto p-6 md:p-8 bg-[radial-gradient(circle_at_50%_0%,rgba(255,77,61,0.04),transparent_60%)]">
            {children}
          </main>
        </div>
      </div>
    </Sidebar>
  );
}
