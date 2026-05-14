import { ReactNode } from 'react';
import SideNav from './SideNav';
import TopBar from './TopBar';

interface AppShellProps {
  children: ReactNode;
  activeNav?: string; // truyền vào để highlight nav item đúng trang
}

export default function AppShell({ children, activeNav }: AppShellProps) {
  return (
    <div className="dash-root">
      <div className="dash-bg" />
      <SideNav activeItem={activeNav} />
      <div className="dash-main">
        <TopBar />
        <main className="dash-canvas">
          {children}
        </main>
      </div>
      <style>{dashShellCSS}</style>
    </div>
  );
}

const dashShellCSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;900&display=swap');
@import url('https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap');

.dash-root {
  display: flex; height: 100vh; width: 100vw;
  overflow: hidden; font-family: 'Inter', sans-serif;
  color: #e5e2e1; position: relative;
}
.dash-bg {
  position: fixed; inset: 0; z-index: 0;
  background: url('https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1800&q=80') center/cover no-repeat;
  filter: brightness(0.35) saturate(0.7);
}
.dash-bg::after {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(135deg, rgba(10,10,14,0.97) 0%, rgba(10,10,14,0.7) 60%, transparent 100%);
}
.dash-sidenav {
  position: fixed; left: 0; top: 0; bottom: 0;
  width: 72px; z-index: 50;
  display: flex; flex-direction: column;
  background: rgba(18,18,18,0.75); backdrop-filter: blur(20px);
  border-right: 1px solid rgba(255,255,255,0.08);
  padding: 80px 0 20px;
}
.dash-sidenav-top { display: flex; flex-direction: column; flex: 1; }
.dash-nav-item {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 4px; padding: 14px 0;
  color: rgba(255,255,255,0.35);
  text-decoration: none; font-size: 10px; font-weight: 600;
  letter-spacing: 0.5px; text-transform: uppercase;
  transition: all 0.2s; cursor: pointer;
}
.dash-nav-item:hover { color: #fff; background: rgba(255,255,255,0.07); }
.dash-nav-item--active { color: #fff; background: rgba(255,255,255,0.07); border-left: 2px solid #fff; }
.dash-nav-item .material-symbols-outlined { font-size: 22px; }
.dash-nav-label { font-size: 9px; text-align: center; padding: 0 4px; }
.dash-sidenav-bottom {
  display: flex; flex-direction: column; align-items: center; gap: 4px;
  padding-top: 16px; border-top: 1px solid rgba(255,255,255,0.08);
}
.dash-nav-avatar { width: 36px; height: 36px; border-radius: 50%; border: 1.5px solid rgba(255,255,255,0.2); object-fit: cover; }
.dash-nav-avatar-fallback {
  width: 36px; height: 36px; border-radius: 50%;
  border: 1.5px solid rgba(255,255,255,0.2);
  background: rgba(94,207,177,0.2);
  display: flex; align-items: center; justify-content: center;
  font-size: 14px; font-weight: 700; color: #5ecfb1;
}
.dash-nav-rank { font-size: 9px; color: rgba(255,255,255,0.5); text-transform: uppercase; letter-spacing: 0.5px; font-weight: 600; }
.dash-main { flex: 1; margin-left: 72px; display: flex; flex-direction: column; height: 100vh; position: relative; z-index: 10; }
.dash-topbar {
  position: sticky; top: 0; z-index: 40;
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 28px; height: 60px;
  background: rgba(18,18,18,0.75); backdrop-filter: blur(20px);
  border-bottom: 1px solid rgba(255,255,255,0.08);
}
.dash-topbar-title { font-size: 18px; font-weight: 900; color: #fff; letter-spacing: -0.5px; }
.dash-topbar-right { display: flex; align-items: center; gap: 8px; }
.dash-topbar-btn {
  background: none; border: none; cursor: pointer;
  color: rgba(255,255,255,0.4); padding: 8px; border-radius: 50%;
  transition: all 0.2s; display: flex; align-items: center;
}
.dash-topbar-btn:hover { background: rgba(255,255,255,0.07); color: #fff; }
.dash-topbar-btn .material-symbols-outlined { font-size: 22px; }
.dash-topbar-user {
  display: flex; align-items: center; gap: 8px;
  margin-left: 8px; padding-left: 12px;
  border-left: 1px solid rgba(255,255,255,0.1);
}
.dash-topbar-avatar { width: 30px; height: 30px; border-radius: 50%; border: 1.5px solid rgba(255,255,255,0.2); object-fit: cover; }
.dash-topbar-avatar-fallback {
  width: 30px; height: 30px; border-radius: 50%;
  background: rgba(94,207,177,0.2); border: 1.5px solid rgba(94,207,177,0.3);
  display: flex; align-items: center; justify-content: center;
  font-size: 12px; font-weight: 700; color: #5ecfb1;
}
.dash-topbar-username { font-size: 13px; font-weight: 600; color: rgba(255,255,255,0.8); }
.dash-logout-btn {
  background: none; border: none; cursor: pointer;
  color: rgba(255,255,255,0.3); display: flex; align-items: center;
  padding: 4px; border-radius: 4px; transition: all 0.2s;
}
.dash-logout-btn:hover { color: #fca5a5; background: rgba(239,68,68,0.1); }
.dash-logout-btn .material-symbols-outlined { font-size: 18px; }
.dash-canvas {
  flex: 1; overflow-y: auto; padding: 28px;
  scrollbar-width: thin; scrollbar-color: rgba(255,255,255,0.1) transparent;
}
`;