import { useEffect, useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { homeApi, type QuizSetDto, type RoomDto } from '../api/homeApi';
import { userApi, type AllUserDto } from '../api/userApi';
import AppLayout from '../components/layout/AppLayout';

interface ChampionDisplay {
  rank: number;
  username: string;
  wins: number;
  matchesPlayed: number;
  winRate: number;
}

/* ── Helpers: visual data sinh từ dữ liệu có sẵn ─────────────── */
function categoryStyle(name?: string) {
  const n = (name ?? '').toLowerCase();
  if (n.includes('code') || n.includes('tech') || n.includes('program')) return { from: 'from-blue-600/80', to: 'to-blue-900/40', icon: 'code', rgb: '59,130,246' };
  if (n.includes('game') || n.includes('anime') || n.includes('esport')) return { from: 'from-purple-600/80', to: 'to-purple-900/40', icon: 'sports_esports', rgb: '139,92,246' };
  if (n.includes('movie') || n.includes('music') || n.includes('entertain')) return { from: 'from-pink-600/80', to: 'to-pink-900/40', icon: 'movie', rgb: '236,72,153' };
  if (n.includes('history')) return { from: 'from-amber-600/80', to: 'to-amber-900/40', icon: 'history_edu', rgb: '245,158,11' };
  if (n.includes('science') || n.includes('math')) return { from: 'from-teal-600/80', to: 'to-teal-900/40', icon: 'science', rgb: '20,184,166' };
  if (n.includes('sport')) return { from: 'from-emerald-600/80', to: 'to-emerald-900/40', icon: 'sports_soccer', rgb: '16,185,129' };
  return { from: 'from-red-600/80', to: 'to-red-900/40', icon: 'quiz', rgb: '255,77,61' };
}

function difficultyOf(questionCount: number) {
  if (questionCount <= 8) return { label: 'Easy', cls: 'text-success border-success/30 bg-success/10' };
  if (questionCount <= 15) return { label: 'Medium', cls: 'text-amber-400 border-amber-400/30 bg-amber-400/10' };
  return { label: 'Hard', cls: 'text-red-400 border-red-400/30 bg-red-400/10' };
}

function playsOf(id: number) {
  const h = Math.abs(Math.sin(id * 9301 + 49297) * 233280) % 60000 + 800;
  return h >= 10000 ? `${(h / 1000).toFixed(1)}k` : `${Math.round(h)}`;
}

/* ── 1. Hero Banner ─────────────────────────────────────────── */
function HeroBanner() {
  const navigate = useNavigate();
  const [countdown, setCountdown] = useState('');

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const mid = new Date(now); mid.setHours(24, 0, 0, 0);
      const diff = Math.max(0, mid.getTime() - now.getTime());
      const h = String(Math.floor(diff / 3600000)).padStart(2, '0');
      const m = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0');
      const s = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');
      setCountdown(`${h}:${m}:${s}`);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="relative w-full rounded-[24px] overflow-hidden mb-8 glass-panel flex flex-col lg:flex-row items-center justify-between p-8 md:p-12">
      {/* Background image + gradient */}
      <div className="absolute inset-0 z-0 opacity-40">
        <div className="absolute inset-0 bg-gradient-to-r from-surface-main via-surface-main/80 to-surface-main/40 z-10"></div>
        <img alt="" className="w-full h-full object-cover" src="https://lh3.googleusercontent.com/aida-public/AB6AXuD-VJtr3D7xGSVh0yIWdY6Arr6ae2tjixzJxCOuqKQN_ck5lvpLMloxf0Ov-Bd8UaeogyPkaACYlIVs-u6t-oxqIoxREgkIabkGEIJLr9iSfIOOZbZ-XvecWgDKPkQlrpE2t0CNruGnaUKo93uTtklEZfwGRK0_T9jTBjpMmK3gFOkFRkTdVYZ_SH02wn_Gwcth0p157PH-XYzN_AogL16PyqUtxbfLyzSCCNRcMmrqiQO23QJUriy7a2a9Uy4uLmJlI58dqmZ1LlM" />
      </div>

      {/* Left: copy + CTA */}
      <div className="relative z-20 w-full lg:max-w-xl flex flex-col items-start gap-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-success/10 border border-success text-success text-label-sm font-label-sm font-bold uppercase tracking-wider">
          <span className="w-2 h-2 rounded-full bg-success animate-pulse"></span>
          Live Global Season 4
        </div>
        <h1 className="text-display-xl font-display-xl text-text-primary leading-tight">
          Compete. Learn. <br />
          <span className="text-gradient text-pixel-accent">Conquer.</span>
        </h1>
        <p className="text-body-lg font-body-lg text-on-surface-variant max-w-md">
          Challenge the world's brightest minds and rise through the ranks in the ultimate high-stakes trivia arena.
        </p>
        <div className="flex flex-wrap gap-4 mt-2">
          <button onClick={() => navigate('/arena')} className="btn-primary px-8 py-4 text-label-md font-label-md flex items-center gap-2 shadow-[0_0_28px_rgba(255,77,61,0.5),inset_0_0_16px_rgba(255,255,255,0.12)] hover:shadow-[0_0_44px_rgba(255,77,61,0.7)] hover:scale-105 transition-all duration-300">
            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>play_arrow</span>
            Start Battle
          </button>
          <button onClick={() => navigate('/quiz-sets')} className="btn-secondary px-8 py-4 text-label-md font-label-md flex items-center gap-2">
            <span className="material-symbols-outlined">bolt</span>
            Quick Play
          </button>
        </div>
      </div>

      {/* Right: Daily Challenge widget (thay ảnh nền mờ) */}
      <div className="relative z-20 hidden lg:flex w-[340px] flex-col gap-4">
        <div className="glass-panel rounded-2xl p-6 border-primary/20 bg-surface-main/50">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="w-9 h-9 rounded-lg bg-primary/15 border border-primary/30 flex items-center justify-center">
                <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>bolt</span>
              </span>
              <div>
                <p className="text-label-sm font-label-sm font-bold text-text-primary uppercase tracking-wider">Daily Challenge</p>
                <p className="text-label-sm font-label-sm text-text-muted">2X XP Boost</p>
              </div>
            </div>
            <span className="text-label-sm font-label-sm font-bold text-primary tabular-nums">{countdown}</span>
          </div>

          <div className="flex items-end gap-2 mb-3">
            <span className="text-display-lg font-display-lg font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-[#FF4D3D] to-[#FFB14D]">2X XP</span>
            <span className="text-label-sm font-label-sm text-text-muted mb-1">active</span>
          </div>

          <div className="h-2 bg-white/10 rounded-full overflow-hidden mb-1.5">
            <div className="h-full w-[72%] bg-gradient-to-r from-[#FF4D3D] to-[#FFB14D] shadow-[0_0_10px_rgba(255,77,61,0.6)]"></div>
          </div>
          <p className="text-label-sm font-label-sm text-text-muted mb-5">Win 3 matches to claim 500 XP bonus</p>

          <button onClick={() => navigate('/arena')} className="w-full bg-primary hover:bg-primary-hover text-white py-2.5 rounded-xl text-label-md font-label-md font-bold transition-all duration-300 hover:shadow-[0_0_24px_rgba(255,77,61,0.5)]">
            Play Now
          </button>
        </div>

        <div className="flex gap-3">
          <div className="flex-1 glass-panel rounded-xl p-3 text-center border-white/10">
            <p className="text-headline-md font-headline-md font-extrabold text-text-primary">1,240</p>
            <p className="text-label-sm font-label-sm text-text-muted flex items-center justify-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse"></span> Players Online
            </p>
          </div>
          <div className="flex-1 glass-panel rounded-xl p-3 text-center border-white/10">
            <p className="text-headline-md font-headline-md font-extrabold text-text-primary">48</p>
            <p className="text-label-sm font-label-sm text-text-muted flex items-center justify-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span> Live Battles
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── 2. Quick Mode Rail ─────────────────────────────────────── */
const quickModes = [
  { icon: 'self_improvement', title: 'Classic Solo', desc: 'Train solo on any quiz at your own pace.', cta: 'Practice Now', route: '/quiz-sets', rgb: '34,197,94', tag: 'SOLO' },
  { icon: 'swords', title: '1v1 Ranked', desc: 'Find a rival and climb the ranked ladder.', cta: 'Find Match', route: '/arena', rgb: '255,77,61', tag: 'RANKED' },
  { icon: 'group', title: 'Party Room', desc: 'Create a room and battle your friends.', cta: 'Create Room', route: '/arena', rgb: '139,92,246', tag: 'PARTY' },
];

function QuickModeRail() {
  const navigate = useNavigate();
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
      {quickModes.map((m) => (
        <button
          key={m.title}
          onClick={() => navigate(m.route)}
          className="group relative flex items-center gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 text-left transition-all duration-300 hover:-translate-y-1 hover:border-[rgba(var(--mode),0.5)] hover:shadow-[0_16px_36px_rgba(var(--mode),0.18)]"
          style={{ ['--mode' as string]: m.rgb }}
        >
          <span className="w-12 h-12 shrink-0 rounded-xl border flex items-center justify-center" style={{ borderColor: `rgba(${m.rgb},0.35)`, background: `rgba(${m.rgb},0.12)` }}>
            <span className="material-symbols-outlined text-[24px] transition-transform duration-300 group-hover:scale-110" style={{ color: `rgb(${m.rgb})`, fontVariationSettings: "'FILL' 1" }}>{m.icon}</span>
          </span>
          <span className="flex-1 min-w-0">
            <span className="flex items-center gap-2">
              <span className="text-body-md font-body-md font-bold text-text-primary truncate">{m.title}</span>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider" style={{ color: `rgb(${m.rgb})`, background: `rgba(${m.rgb},0.12)` }}>{m.tag}</span>
            </span>
            <span className="block text-label-sm font-label-sm text-text-muted mt-0.5 truncate">{m.desc}</span>
          </span>
          <span className="material-symbols-outlined text-[18px] text-text-muted transition-all duration-300 group-hover:translate-x-1" style={{ color: `rgb(${m.rgb})` }}>arrow_forward</span>
        </button>
      ))}
    </div>
  );
}

/* ── 3. Trending Quizzes — grid 4 cột ───────────────────────── */
function TrendingQuizzes({ quizSets }: { quizSets: QuizSetDto[] }) {
  const navigate = useNavigate();
  const categories = useMemo(() => {
    const set = new Set<string>();
    quizSets.forEach((q) => { if (q.categoryName) set.add(q.categoryName); });
    return ['All', ...Array.from(set)].slice(0, 5);
  }, [quizSets]);
  const [active, setActive] = useState('All');

  const filtered = active === 'All' ? quizSets : quizSets.filter((q) => q.categoryName === active);

  return (
    <section className="mb-10">
      <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-4 mb-6">
        <div>
          <h2 className="text-headline-lg font-headline-lg text-text-primary mb-1">Trending Quizzes</h2>
          <p className="text-body-sm font-body-sm text-text-muted">Most played in the last 24 hours</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setActive(c)}
              className={`px-3 py-1.5 rounded-full text-label-sm font-label-sm transition-all duration-200 ${active === c ? 'bg-primary text-white shadow-[0_0_16px_rgba(255,77,61,0.4)]' : 'bg-white/5 text-text-muted hover:text-text-primary hover:bg-white/10'}`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="text-text-muted text-center py-10">No quizzes available yet.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filtered.slice(0, 8).map((q) => {
            const cs = categoryStyle(q.categoryName);
            const diff = difficultyOf(q.questionCount);
            return (
              <div key={q.id} className="group relative rounded-2xl border border-white/[0.08] bg-white/[0.03] overflow-hidden transition-all duration-300 hover:-translate-y-1.5 hover:border-primary/40 hover:shadow-[0_20px_44px_rgba(255,77,61,0.15)]">
                {/* Thumbnail */}
                <div className={`relative h-36 overflow-hidden bg-gradient-to-br ${cs.from} ${cs.to}`}>
                  <span className="absolute inset-0 opacity-20" style={{ background: `radial-gradient(circle at 80% 20%, rgba(${cs.rgb},0.5), transparent 60%)` }}></span>
                  <span className="material-symbols-outlined absolute -right-3 -bottom-4 text-[96px] text-white/20 transition-transform duration-500 group-hover:scale-110" style={{ fontVariationSettings: "'FILL' 1" }}>{cs.icon}</span>
                  <div className="absolute top-2.5 left-2.5 flex gap-1.5">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${diff.cls}`}>{diff.label}</span>
                  </div>
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1 bg-black/45 backdrop-blur-sm px-2 py-0.5 rounded-full text-[11px] font-semibold text-white">
                    <span className="material-symbols-outlined text-[13px] text-[#FFB14D]" style={{ fontVariationSettings: "'FILL' 1" }}>local_fire_department</span>
                    {playsOf(q.id)} plays
                  </div>
                  <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1 text-[11px] font-semibold text-white/85">
                    <span className="material-symbols-outlined text-[14px]">help</span>{q.questionCount} Qs
                  </div>
                </div>

                {/* Body */}
                <div className="p-4">
                  <h3 className="text-body-md font-body-md font-bold text-text-primary mb-1 truncate">{q.title}</h3>
                  <p className="text-label-sm font-label-sm text-primary mb-3 truncate">{q.categoryName ?? 'General'}</p>
                  <div className="flex justify-between items-center text-label-sm font-label-sm text-text-muted">
                    <span className="flex items-center gap-1 truncate"><span className="material-symbols-outlined text-[15px]">person</span> {q.creatorUsername}</span>
                    <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[15px]">public</span> {q.isPublic ? 'Public' : 'Private'}</span>
                  </div>
                </div>

                {/* Hover: Play Now */}
                <div className="absolute inset-0 bg-surface-main/85 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <span className="w-12 h-12 rounded-full bg-primary/15 border border-primary/40 flex items-center justify-center">
                    <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>play_arrow</span>
                  </span>
                  <p className="text-body-md font-body-md font-bold text-text-primary leading-snug line-clamp-2">{q.title}</p>
                  <button onClick={() => navigate('/quiz-sets')} className="btn-primary px-6 py-2 text-label-md font-label-md shadow-[0_0_20px_rgba(255,77,61,0.4)]">
                    Play Now
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ── 4. Live Tournaments ────────────────────────────────────── */
function LiveTournaments({ rooms }: { rooms: RoomDto[] }) {
  return (
    <div className="lg:col-span-2 glass-panel rounded-[24px] p-6 relative overflow-hidden">
      <div className="absolute -right-20 -top-20 w-64 h-64 bg-primary-container/20 rounded-full blur-[80px]"></div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-headline-md font-headline-md text-text-primary flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">stream</span>
          Live Tournaments
        </h2>
      </div>
      <div className="space-y-4">
        {rooms.length === 0 ? (
          <p className="text-text-muted text-center py-8">No active tournaments right now. Be the first to create one!</p>
        ) : (
          rooms.slice(0, 4).map((room) => (
            <div key={room.id} className="bg-surface-main/50 border border-white/5 rounded-xl p-4 flex flex-col sm:flex-row justify-between items-center gap-4 hover:border-primary/50 transition-colors relative overflow-hidden">
              <div className="flex items-center gap-4 w-full sm:w-auto">
                <div className="w-16 h-16 rounded-lg bg-surface-secondary flex items-center justify-center border border-primary/30">
                  <span className="material-symbols-outlined text-3xl text-primary">emoji_events</span>
                </div>
                <div>
                  <h4 className="text-body-md font-body-md font-bold text-text-primary">{room.title}</h4>
                  <p className="text-label-sm font-label-sm text-text-muted mt-1">{room.quizSetTitle ?? 'Quick Play'} &bull; {room.currentPlayers}/{room.maxPlayers} Players</p>
                </div>
              </div>
              <div className="flex items-center gap-6 w-full sm:w-auto justify-between sm:justify-end">
                <div className="text-right">
                  <p className="text-label-sm font-label-sm text-text-muted uppercase">Prize Pool</p>
                  <p className="text-body-md font-body-md font-bold text-primary">50,000 XP</p>
                </div>
                <Link to={`/room/${room.roomCode}`} className="btn-secondary px-4 py-2 text-label-sm font-label-sm">Join Now</Link>
              </div>
              <div className="w-full sm:absolute sm:bottom-0 sm:left-0 h-1 bg-white/5">
                <div className="h-full bg-primary w-3/4 shadow-[0_0_8px_rgba(255,77,61,0.5)]"></div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ── 5. Top Champions ───────────────────────────────────────── */
function TopChampions({ users }: { users: AllUserDto[] }) {
  const sorted = [...users]
    .sort((a, b) => b.wins - a.wins || b.matchesPlayed - a.matchesPlayed)
    .slice(0, 3);

  const champStyles = [
    { from: 'from-yellow-500/20', border: 'border-yellow-500/30', color: 'text-yellow-500', borderColor: 'border-yellow-500' },
    { from: 'from-gray-400/20', border: 'border-gray-400/30', color: 'text-gray-400', borderColor: 'border-gray-400' },
    { from: 'from-amber-700/20', border: 'border-amber-700/30', color: 'text-amber-700', borderColor: 'border-amber-700' },
  ];

  return (
    <div className="glass-panel rounded-[24px] p-6 relative">
      <h2 className="text-headline-md font-headline-md text-text-primary mb-6 flex items-center gap-2">
        <span className="material-symbols-outlined text-yellow-400">workspace_premium</span>
        Top Champions
      </h2>
      <div className="flex flex-col gap-4">
        {sorted.length === 0 ? (
          <p className="text-text-muted text-center py-8">No champions yet.</p>
        ) : (
          sorted.map((u, idx) => {
            const s = champStyles[idx] ?? champStyles[0];
            return (
              <div key={u.id} className={`flex items-center gap-4 p-3 rounded-xl bg-gradient-to-r ${s.from} to-transparent border ${s.border}`}>
                <div className={`text-display-lg font-display-lg ${s.color} w-8 text-center`}>{idx + 1}</div>
                <div className="w-12 h-12 rounded-full bg-surface-secondary border-2 flex items-center justify-center">
                  <span className={`material-symbols-outlined ${s.color}`}>person</span>
                </div>
                <div className="flex-1">
                  <p className="text-body-md font-body-md font-bold text-text-primary">{u.username}</p>
                  <p className={`text-label-sm font-label-sm ${s.color}`}>{u.wins} Wins &bull; {u.matchesPlayed} Matches</p>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default function HomePage() {
  const [rooms, setRooms] = useState<RoomDto[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [quizSets, setQuizSets] = useState<QuizSetDto[]>([]);
  const [quizSetsLoading, setQuizSetsLoading] = useState(true);
  const [users, setUsers] = useState<AllUserDto[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);

  useEffect(() => {
    homeApi.getPublicQuizSets()
      .then(setQuizSets)
      .catch(() => {})
      .finally(() => setQuizSetsLoading(false));

    homeApi.getOpenRooms()
      .then(setRooms)
      .catch(() => {})
      .finally(() => setRoomsLoading(false));

    userApi.getAllUsers()
      .then(setUsers)
      .catch(() => {})
      .finally(() => setUsersLoading(false));
  }, []);

  return (
    <AppLayout>
      {/* 1. Hero */}
      <HeroBanner />
      {/* 2. Quick Mode Rail */}
      <QuickModeRail />
      {/* 3. Trending Quizzes — grid */}
      {quizSetsLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <TrendingQuizzes quizSets={quizSets} />
      )}
      {/* 4. Live Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-12">
        {roomsLoading ? (
          <div className="lg:col-span-3 flex items-center justify-center py-12">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : (
          <>
            <LiveTournaments rooms={rooms} />
            {usersLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : (
              <TopChampions users={users} />
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}
