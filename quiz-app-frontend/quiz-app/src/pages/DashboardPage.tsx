import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import type { RootState } from '../store';
import { homeApi, type CategoryDto } from '../api/homeApi';
import AppLayout from '../components/layout/AppLayout';

export default function DashboardPage() {
  const { user } = useSelector((s: RootState) => s.auth);
  const navigate = useNavigate();
  const [categories, setCategories] = useState<CategoryDto[]>([]);

  useEffect(() => {
    homeApi.getCategories()
      .then(setCategories)
      .catch(() => {});
  }, []);

  const catIcons: Record<string, string> = {
    'Science': 'science',
    'Technology': 'code',
    'History': 'history_edu',
    'Math': 'calculate',
    'Pop Culture': 'movie',
    'Geography': 'map',
    'Sports': 'sports_soccer',
    'Arts': 'palette',
    'General': 'category',
  };

  return (
    <AppLayout>
      <div className="mb-8">
        <h1 className="text-display-xl font-display-xl text-text-primary mb-1">Welcome back, {user?.username}</h1>
        <p className="text-body-lg font-body-lg text-text-muted">Select your arena or join a global battle.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <div className="glass-panel rounded-[24px] p-6 lg:col-span-2">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-headline-md font-headline-md text-text-primary">Quiz Categories</h2>
            <button className="text-primary text-label-md font-label-md hover:underline">View All</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {categories.length === 0 ? (
              <p className="text-text-muted col-span-2 text-center py-8">No categories available.</p>
            ) : (
              categories.map((c) => {
                const colors = [
                  'from-primary/20 border-primary/30 text-primary',
                  'from-yellow-500/20 border-yellow-500/30 text-yellow-400',
                  'from-rose-500/20 border-rose-500/30 text-rose-400',
                  'from-success/20 border-success/30 text-success',
                  'from-orange-500/20 border-orange-500/30 text-orange-400',
                  'from-sky-500/20 border-sky-500/30 text-sky-400',
                ];
                const color = colors[c.id % colors.length];
                return (
                  <div key={c.id} className={`rounded-xl p-4 bg-gradient-to-br ${color} border cursor-pointer hover:scale-[1.02] transition-all`}>
                    <div className="flex items-center gap-3 mb-3">
                      <div className="p-2 rounded-lg bg-white/10">
                        <span className="material-symbols-outlined text-text-primary">{catIcons[c.name] ?? 'category'}</span>
                      </div>
                      <div>
                        <p className="text-body-md font-body-md font-bold text-text-primary">{c.name}</p>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <button onClick={() => navigate('/arena')} className="bg-text-primary text-surface-main text-label-sm font-label-sm px-4 py-1.5 rounded-lg hover:opacity-90 transition-all">Enter</button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="glass-panel rounded-[24px] p-6 relative overflow-hidden flex-1">
            <div className="absolute -right-16 -top-16 w-32 h-32 bg-success/15 rounded-full blur-[60px]"></div>
            <div className="flex items-center gap-2 text-label-sm font-label-sm text-success uppercase tracking-wider mb-2">
              <span className="material-symbols-outlined text-[16px]">public</span>
              Live Now
            </div>
            <h3 className="text-headline-md font-headline-md text-text-primary mb-1">1v1 Global Battle</h3>
            <p className="text-body-sm font-body-sm text-text-muted mb-4">Randomized categories. Winner takes all.</p>
            <div className="flex justify-between items-center mb-4">
              <span className="text-label-sm font-label-sm bg-white/10 px-2 py-1 rounded">324 Players</span>
            </div>
            <button onClick={() => navigate('/arena')} className="w-full bg-text-primary text-surface-main py-3 rounded-xl text-label-md font-label-md font-bold hover:opacity-90 transition-all flex items-center justify-center gap-2">
              Join Queue
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </button>
          </div>

          <div className="glass-panel rounded-[24px] p-6 relative overflow-hidden flex-1">
            <div className="absolute -right-16 -top-16 w-32 h-32 bg-primary/15 rounded-full blur-[60px]"></div>
            <div className="flex items-center gap-2 text-label-sm font-label-sm text-primary uppercase tracking-wider mb-2">
              <span className="material-symbols-outlined text-[16px]">emoji_events</span>
              Tournament
            </div>
            <h3 className="text-headline-md font-headline-md text-text-primary mb-1">Weekly Championship</h3>
            <p className="text-body-sm font-body-sm text-text-muted mb-4">Top 100 players compete for the elite badge.</p>
            <div className="flex justify-between items-center mb-4">
              <span className="text-label-sm font-label-sm bg-white/10 px-2 py-1 rounded">Starts in 2h</span>
            </div>
            <button className="w-full border border-white/20 text-text-primary py-3 rounded-xl text-label-md font-label-md font-bold hover:bg-white/5 transition-all">Register</button>
          </div>
        </div>
      </div>

      <div className="glass-panel rounded-[24px] p-6">
        <p className="text-label-sm font-label-sm text-text-muted uppercase tracking-wider mb-4">Your Stats</p>
        <div className="flex justify-around">
          {[
            { icon: 'emoji_events', label: 'Wins', value: user?.wins ?? '—' },
            { icon: 'sports_score', label: 'Matches', value: user?.matchesPlayed ?? '—' },
            { icon: 'workspace_premium', label: 'Rank', value: user?.rank ? `#${user.rank}` : user?.role === 'Admin' ? 'Admin' : '—' },
          ].map((s) => (
            <div key={s.label} className="flex flex-col items-center gap-2">
              <span className="material-symbols-outlined text-2xl text-text-muted">{s.icon}</span>
              <span className="text-headline-md font-headline-md text-text-primary">{s.value}</span>
              <span className="text-label-sm font-label-sm text-text-muted uppercase tracking-wider">{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
