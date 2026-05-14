// pages/DashboardPage.tsx
import { useSelector } from 'react-redux';
import type { RootState } from '../store';
import AppShell from '../components/layout/AppShell';

const categories = [
  { icon: 'science',     name: 'Science & Tech', level: 12, difficulty: 'Hard'   },
  { icon: 'history_edu', name: 'World History',  level: 8,  difficulty: 'Medium' },
  { icon: 'movie',       name: 'Pop Culture',    level: 15, difficulty: 'Expert' },
  { icon: 'calculate',   name: 'Mathematics',    level: 5,  difficulty: 'Medium' },
];

const difficultyColor: Record<string, string> = {
  Hard:   'text-red-400 border-red-400/30 bg-red-400/10',
  Medium: 'text-yellow-400 border-yellow-400/30 bg-yellow-400/10',
  Expert: 'text-purple-400 border-purple-400/30 bg-purple-400/10',
  Easy:   'text-green-400 border-green-400/30 bg-green-400/10',
};

function StatItem({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="dash-stat-item">
      <span className="material-symbols-outlined dash-stat-icon">{icon}</span>
      <span className="dash-stat-value">{value}</span>
      <span className="dash-stat-label">{label}</span>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useSelector((s: RootState) => s.auth);

  return (
    <AppShell activeNav="home">

      {/* Welcome */}
      <div className="dash-welcome">
        <h1 className="dash-welcome-title">Welcome back, {user?.username} 👋</h1>
        <p className="dash-welcome-sub">Select your arena or join a global battle.</p>
      </div>

      {/* Grid */}
      <div className="dash-grid">

        {/* ── Left: Categories ── */}
        <div className="dash-col-left">
          <div className="dash-section-header">
            <h2 className="dash-section-title">Quiz Categories</h2>
            <a href="#" className="dash-view-all">View All</a>
          </div>
          <div className="dash-categories">
            {categories.map((c) => (
              <div key={c.name} className="dash-card">
                <div className="dash-card-glow" />
                <div className="dash-card-top">
                  <div className="dash-card-icon-wrap">
                    <span className="material-symbols-outlined">{c.icon}</span>
                  </div>
                  <div>
                    <p className="dash-card-name">{c.name}</p>
                    <p className="dash-card-level">Level {c.level}</p>
                  </div>
                </div>
                <div className="dash-card-bottom">
                  <span className={`dash-badge ${difficultyColor[c.difficulty]}`}>
                    {c.difficulty}
                  </span>
                  <button className="dash-enter-btn">Enter</button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Right: Active Battles ── */}
        <div className="dash-col-right">
          <h2 className="dash-section-title" style={{ marginBottom: 16 }}>Active Battles</h2>

          {/* Battle 1 */}
          <div className="dash-battle-card">
            <div className="dash-battle-glow dash-battle-glow--blue" />
            <div className="dash-battle-header">
              <div className="dash-battle-live">
                <span className="material-symbols-outlined" style={{ fontSize: 16 }}>public</span>
                <span>Live Now</span>
              </div>
              <span className="dash-battle-badge">324 Players</span>
            </div>
            <div>
              <h3 className="dash-battle-title">1v1 Global Battle</h3>
              <p className="dash-battle-desc">Randomized categories. Winner takes all.</p>
            </div>
            <button className="dash-battle-btn dash-battle-btn--primary">
              Join Queue
              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>arrow_forward</span>
            </button>
          </div>

          {/* Battle 2 */}
          <div className="dash-battle-card">
            <div className="dash-battle-glow dash-battle-glow--green" />
            <div className="dash-battle-header">
              <div className="dash-battle-tournament">
                <span className="material-symbols-outlined" style={{ fontSize: 16 }}>emoji_events</span>
                <span>Tournament</span>
              </div>
              <span className="dash-battle-badge">Starts in 2h</span>
            </div>
            <div>
              <h3 className="dash-battle-title">Weekly Championship</h3>
              <p className="dash-battle-desc">Top 100 players compete for the elite badge.</p>
            </div>
            <button className="dash-battle-btn dash-battle-btn--ghost">
              Register
            </button>
          </div>

          {/* Stats */}
          <div className="dash-stats-card">
            <p className="dash-stats-label">Your Stats</p>
            <div className="dash-stats-row">
              <StatItem icon="emoji_events"      label="Wins"    value={user ? '—' : '0'} />
              <StatItem icon="sports_score"      label="Matches" value={user ? '—' : '0'} />
              <StatItem icon="workspace_premium" label="Rank"    value={user?.role === 'Admin' ? 'Admin' : 'Elite'} />
            </div>
          </div>
        </div>

      </div>

      {/* Page-specific CSS */}
      <style>{dashPageCSS}</style>
    </AppShell>
  );
}

const dashPageCSS = `
/* Welcome */
.dash-welcome { margin-bottom: 24px; }
.dash-welcome-title {
  font-size: 26px; font-weight: 700; color: #fff;
  letter-spacing: -0.5px; margin-bottom: 4px;
}
.dash-welcome-sub { font-size: 14px; color: rgba(255,255,255,0.45); }

/* Grid layout */
.dash-grid {
  display: grid;
  grid-template-columns: 1fr 340px;
  gap: 20px;
}
@media (max-width: 1024px) {
  .dash-grid { grid-template-columns: 1fr; }
}

.dash-section-header {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 14px;
}
.dash-section-title { font-size: 17px; font-weight: 700; color: #fff; }
.dash-view-all { font-size: 13px; color: #b4c5ff; text-decoration: none; }
.dash-view-all:hover { color: #fff; }

/* Category cards */
.dash-categories {
  display: grid; grid-template-columns: 1fr 1fr; gap: 12px;
}
.dash-card {
  background: rgba(19,19,19,0.72); backdrop-filter: blur(16px);
  border: 1px solid rgba(255,255,255,0.09); border-radius: 12px;
  padding: 16px; display: flex; flex-direction: column;
  justify-content: space-between; height: 120px;
  position: relative; overflow: hidden;
  transition: border-color 0.2s, transform 0.2s; cursor: pointer;
}
.dash-card:hover { border-color: rgba(255,255,255,0.25); transform: translateY(-2px); }
.dash-card-glow {
  position: absolute; right: -16px; top: -16px;
  width: 80px; height: 80px;
  background: rgba(255,255,255,0.04); border-radius: 50%; filter: blur(20px);
}
.dash-card-top { display: flex; align-items: center; gap: 10px; position: relative; z-index: 1; }
.dash-card-icon-wrap {
  padding: 8px; background: rgba(255,255,255,0.08);
  border-radius: 8px; display: flex;
}
.dash-card-icon-wrap .material-symbols-outlined { font-size: 20px; color: #fff; }
.dash-card-name { font-size: 13px; font-weight: 600; color: #fff; }
.dash-card-level {
  font-size: 10px; color: rgba(255,255,255,0.4);
  text-transform: uppercase; font-weight: 600; letter-spacing: 0.5px;
}
.dash-card-bottom {
  display: flex; justify-content: space-between; align-items: center;
  position: relative; z-index: 1;
}
.dash-badge {
  font-size: 10px; font-weight: 700; padding: 3px 8px;
  border-radius: 4px; border: 1px solid; letter-spacing: 0.3px;
}
.dash-enter-btn {
  background: #fff; color: #000; font-size: 12px; font-weight: 700;
  padding: 5px 14px; border-radius: 6px; border: none; cursor: pointer;
  transition: background 0.2s;
}
.dash-enter-btn:hover { background: #e5e5e5; }

/* Battle cards */
.dash-col-right { display: flex; flex-direction: column; gap: 12px; }
.dash-battle-card {
  background: rgba(19,19,19,0.72); backdrop-filter: blur(16px);
  border: 1px solid rgba(255,255,255,0.09); border-radius: 12px;
  padding: 16px; display: flex; flex-direction: column; gap: 10px;
  position: relative; overflow: hidden; transition: border-color 0.2s;
}
.dash-battle-card:hover { border-color: rgba(255,255,255,0.2); }
.dash-battle-glow {
  position: absolute; inset: 0; opacity: 0;
  transition: opacity 0.3s; pointer-events: none;
}
.dash-battle-card:hover .dash-battle-glow { opacity: 1; }
.dash-battle-glow--blue  { background: radial-gradient(ellipse at top left, rgba(180,197,255,0.08) 0%, transparent 70%); }
.dash-battle-glow--green { background: radial-gradient(ellipse at top left, rgba(111,251,190,0.07) 0%, transparent 70%); }
.dash-battle-header {
  display: flex; justify-content: space-between; align-items: center;
  position: relative; z-index: 1;
}
.dash-battle-live {
  display: flex; align-items: center; gap: 5px;
  font-size: 11px; font-weight: 700; color: #b4c5ff;
  text-transform: uppercase; letter-spacing: 0.5px;
}
.dash-battle-tournament {
  display: flex; align-items: center; gap: 5px;
  font-size: 11px; font-weight: 700; color: #4edea3;
  text-transform: uppercase; letter-spacing: 0.5px;
}
.dash-battle-badge {
  font-size: 11px; font-weight: 600; color: #fff;
  background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.1);
  padding: 3px 8px; border-radius: 4px;
}
.dash-battle-title { font-size: 16px; font-weight: 700; color: #fff; margin-bottom: 3px; position: relative; z-index: 1; }
.dash-battle-desc  { font-size: 12px; color: rgba(255,255,255,0.4); position: relative; z-index: 1; }
.dash-battle-btn {
  width: 100%; padding: 10px; border-radius: 8px;
  font-size: 13px; font-weight: 700; cursor: pointer;
  display: flex; align-items: center; justify-content: center; gap: 6px;
  transition: all 0.2s; position: relative; z-index: 1; border: none;
}
.dash-battle-btn--primary { background: #fff; color: #000; }
.dash-battle-btn--primary:hover { background: #e5e5e5; }
.dash-battle-btn--ghost {
  background: transparent; color: #fff;
  border: 1px solid rgba(255,255,255,0.2);
}
.dash-battle-btn--ghost:hover { background: rgba(255,255,255,0.08); }

/* Stats card */
.dash-stats-card {
  background: rgba(19,19,19,0.72); backdrop-filter: blur(16px);
  border: 1px solid rgba(255,255,255,0.09); border-radius: 12px;
  padding: 16px;
}
.dash-stats-label {
  font-size: 12px; color: rgba(255,255,255,0.4); font-weight: 600;
  text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 12px;
}
.dash-stats-row { display: flex; justify-content: space-around; }
.dash-stat-item  { display: flex; flex-direction: column; align-items: center; gap: 4px; }
.dash-stat-icon  { font-size: 20px; color: rgba(255,255,255,0.5); }
.dash-stat-value { font-size: 16px; font-weight: 700; color: #fff; }
.dash-stat-label {
  font-size: 10px; color: rgba(255,255,255,0.4);
  text-transform: uppercase; font-weight: 600; letter-spacing: 0.3px;
}
`;