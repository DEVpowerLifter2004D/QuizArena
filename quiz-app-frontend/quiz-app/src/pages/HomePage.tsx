import { useEffect, useState } from 'react';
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

function HeroBanner() {
  const navigate = useNavigate();

  return (
    <div className="relative w-full h-[420px] rounded-[24px] overflow-hidden mb-12 glass-panel flex flex-col md:flex-row items-center justify-between p-8 md:p-12">
      <div className="absolute inset-0 z-0 opacity-40">
        <div className="absolute inset-0 bg-gradient-to-r from-surface-main via-surface-main/80 to-transparent z-10"></div>
        <img alt="" className="w-full h-full object-cover" src="https://lh3.googleusercontent.com/aida-public/AB6AXuD-VJtr3D7xGSVh0yIWdY6Arr6ae2tjixzJxCOuqKQN_ck5lvpLMloxf0Ov-Bd8UaeogyPkaACYlIVs-u6t-oxqIoxREgkIabkGEIJLr9iSfIOOZbZ-XvecWgDKPkQlrpE2t0CNruGnaUKo93uTtklEZfwGRK0_T9jTBjpMmK3gFOkFRkTdVYZ_SH02wn_Gwcth0p157PH-XYzN_AogL16PyqUtxbfLyzSCCNRcMmrqiQO23QJUriy7a2a9Uy4uLmJlI58dqmZ1LlM" />
      </div>

      <div className="relative z-20 max-w-xl flex flex-col items-start gap-6">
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
        <div className="flex gap-4 mt-2">
          <button onClick={() => navigate('/arena')} className="btn-primary px-8 py-4 text-label-md font-label-md flex items-center gap-2 shadow-[0_0_24px_rgba(255,77,61,0.35)] hover:scale-105">
            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>play_arrow</span>
            Start Battle
          </button>
          <button className="btn-secondary px-8 py-4 text-label-md font-label-md flex items-center gap-2">
            <span className="material-symbols-outlined">visibility</span>
            Spectate
          </button>
        </div>
      </div>

      <div className="relative z-20 hidden md:flex items-center justify-center w-1/2 h-full">
        <img alt="" className="h-[120%] object-contain animate-float drop-shadow-[0_0_50px_rgba(255,77,61,0.45)]" src="https://lh3.googleusercontent.com/aida/AP1WRLtt7pJS5QQDGmgz0YEUrnT0bcf-wQZcDvqVdiH-DjtLM3rQCPd3lgw82hIxmsaf6aZ7YRq5sF0Hxx33K8MEkzawNaqcIzFgQBc9DQH3j_lWnRy2GoypZxcZR1vYfmpeLndBCWt3EkajfvEvJpXcFWfDoEmVSEPKfFqTefWJU0w82mce--Hm-1nZUkeFaESglS-63-Hn-0R11UMZoQQq6pOZBLb-vqia27rgqAf9Exlk2UExNM6oaAL-oQ" />
      </div>
    </div>
  );
}

function TrendingQuizzes({ quizSets }: { quizSets: QuizSetDto[] }) {
  return (
    <section className="mb-12">
      <div className="flex justify-between items-end mb-6">
        <div>
          <h2 className="text-headline-lg font-headline-lg text-text-primary mb-1">Trending Quizzes</h2>
          <p className="text-body-sm font-body-sm text-text-muted">Most played in the last 24 hours</p>
        </div>
        <Link to="/quiz-sets" className="text-primary text-label-md font-label-md hover:underline flex items-center gap-1">
          View All <span className="material-symbols-outlined text-[16px]">chevron_right</span>
        </Link>
      </div>

      <div className="flex gap-6 overflow-x-auto pb-4 no-scrollbar snap-x">
        {quizSets.length === 0 ? (
          <p className="text-text-muted text-center py-8 w-full">No quizzes available yet.</p>
        ) : (
          quizSets.slice(0, 8).map((q) => (
            <div key={q.id} className="min-w-[280px] w-[280px] glass-panel rounded-xl overflow-hidden snap-start group relative">
              <div className="absolute top-2 right-2 z-10 bg-surface-main/80 backdrop-blur-sm px-2 py-1 rounded-md text-label-sm font-label-sm flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px] text-primary">help</span>
                {q.questionCount} Qs
              </div>
              <div className="h-40 bg-surface-secondary relative overflow-hidden flex items-center justify-center">
                <span className="material-symbols-outlined text-6xl text-text-muted/30">quiz</span>
              </div>
              <div className="p-4">
                <h3 className="text-headline-md font-headline-md text-text-primary mb-1 truncate">{q.title}</h3>
                <p className="text-label-sm font-label-sm text-primary mb-3">{q.categoryName ?? 'General'}</p>
                <div className="flex justify-between items-center text-label-sm font-label-sm text-text-muted">
                  <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[16px]">person</span> {q.creatorUsername}</span>
                  <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[16px]">public</span> {q.isPublic ? 'Public' : 'Private'}</span>
                </div>
              </div>
              <div className="absolute inset-0 bg-surface-main/90 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center p-6 text-center z-20">
                <span className="material-symbols-outlined text-primary mb-2">play_circle</span>
                <p className="text-label-md font-bold text-text-primary">{q.title}</p>
                <p className="text-body-sm text-text-muted">{q.description ?? q.categoryName ?? 'Start this quiz'}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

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
      <HeroBanner />
      {quizSetsLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <TrendingQuizzes quizSets={quizSets} />
      )}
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
