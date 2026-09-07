import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { roomApi, type CreateRoomPayload } from '../api/roomApi';
import { homeApi, type QuizSetDto } from '../api/homeApi';
import AppLayout from '../components/layout/AppLayout';

interface RoomDialogProps {
  onClose: () => void;
}

function CreateRoomForm({ onClose }: { onClose: () => void; onCreated: (code: string) => void }) {
  const navigate = useNavigate();
  const [quizSets, setQuizSets] = useState<QuizSetDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    title: '',
    quizSetId: 0,
    questionCount: 10,
    timePerQuestion: 30,
    maxPlayers: 8,
    isPublic: true,
  });
  const [error, setError] = useState('');

  useEffect(() => {
    homeApi.getPublicQuizSets()
      .then(setQuizSets)
      .catch(() => {});
  }, []);

  const handleCreate = async () => {
    if (!form.title.trim()) { setError('Title is required.'); return; }
    if (!form.quizSetId) { setError('Select a quiz set.'); return; }
    setLoading(true);
    setError('');
    try {
      const payload: CreateRoomPayload = {
        title: form.title.trim(),
        quizSetId: form.quizSetId,
        gameMode: 'Casual',
        questionCount: form.questionCount,
        timePerQuestion: form.timePerQuestion,
        maxPlayers: form.maxPlayers,
        isPublic: form.isPublic,
      };
      const room = await roomApi.createRoom(payload);
      navigate(`/room/${room.roomCode}`);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Failed to create room');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {error && <div className="text-red-400 text-label-sm font-label-sm bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">{error}</div>}
      <label className="block">
        <span className="text-label-sm font-label-sm text-text-muted block mb-1">Room Title</span>
        <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
          className="w-full bg-surface-secondary border border-white/10 rounded-lg px-3 py-2.5 text-text-primary text-body-sm focus:border-primary/50 focus:ring-1 focus:ring-primary/30 outline-none" placeholder="Enter room title" />
      </label>
      <label className="block">
        <span className="text-label-sm font-label-sm text-text-muted block mb-1">Quiz Set</span>
        <select value={form.quizSetId} onChange={e => setForm(f => ({ ...f, quizSetId: Number(e.target.value) }))}
          className="w-full bg-surface-secondary border border-white/10 rounded-lg px-3 py-2.5 text-text-primary text-body-sm focus:border-primary/50 focus:ring-1 focus:ring-primary/30 outline-none">
          <option value="0">Select a quiz set</option>
          {quizSets.map(qs => (
            <option key={qs.id} value={qs.id}>{qs.title} ({qs.questionCount} Qs)</option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-3 gap-3">
        <label className="block">
          <span className="text-label-sm font-label-sm text-text-muted block mb-1">Questions</span>
          <input type="number" min={5} max={50} value={form.questionCount} onChange={e => setForm(f => ({ ...f, questionCount: Number(e.target.value) }))}
            className="w-full bg-surface-secondary border border-white/10 rounded-lg px-3 py-2.5 text-text-primary text-body-sm focus:border-primary/50 focus:ring-1 focus:ring-primary/30 outline-none" />
        </label>
        <label className="block">
          <span className="text-label-sm font-label-sm text-text-muted block mb-1">Time (s)</span>
          <input type="number" min={10} max={60} value={form.timePerQuestion} onChange={e => setForm(f => ({ ...f, timePerQuestion: Number(e.target.value) }))}
            className="w-full bg-surface-secondary border border-white/10 rounded-lg px-3 py-2.5 text-text-primary text-body-sm focus:border-primary/50 focus:ring-1 focus:ring-primary/30 outline-none" />
        </label>
        <label className="block">
          <span className="text-label-sm font-label-sm text-text-muted block mb-1">Max Players</span>
          <input type="number" min={2} max={100} value={form.maxPlayers} onChange={e => setForm(f => ({ ...f, maxPlayers: Number(e.target.value) }))}
            className="w-full bg-surface-secondary border border-white/10 rounded-lg px-3 py-2.5 text-text-primary text-body-sm focus:border-primary/50 focus:ring-1 focus:ring-primary/30 outline-none" />
        </label>
      </div>
      <label className="flex items-center gap-3 cursor-pointer">
        <input type="checkbox" checked={form.isPublic} onChange={e => setForm(f => ({ ...f, isPublic: e.target.checked }))}
          className="w-4 h-4 rounded border-white/20 bg-surface-secondary" />
        <span className="text-label-sm font-label-sm text-text-muted">Public room (anyone can join)</span>
      </label>
      <div className="flex gap-3 pt-2">
        <button onClick={onClose} className="flex-1 border border-white/10 text-text-muted hover:text-text-primary py-2.5 rounded-lg text-label-md font-label-md transition-colors">Cancel</button>
        <button onClick={handleCreate} disabled={loading}
          className="flex-1 btn-primary py-2.5 rounded-lg text-label-md font-label-md flex items-center justify-center gap-2">
          {loading ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> Creating...</> : 'Create Room'}
        </button>
      </div>
    </div>
  );
}

function JoinRoomForm({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleJoin = async () => {
    if (!code.trim()) { setError('Enter a room code.'); return; }
    setLoading(true);
    setError('');
    try {
      await roomApi.joinRoom(code.trim().toUpperCase());
      navigate(`/room/${code.trim().toUpperCase()}`);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Failed to join room');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {error && <div className="text-red-400 text-label-sm font-label-sm bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">{error}</div>}
      <label className="block">
        <span className="text-label-sm font-label-sm text-text-muted block mb-1">Room Code</span>
        <input value={code} onChange={e => setCode(e.target.value.toUpperCase())} maxLength={8}
          className="w-full bg-surface-secondary border border-white/10 rounded-lg px-3 py-3 text-headline-md font-headline-md text-text-primary text-center tracking-[0.25em] uppercase focus:border-primary/50 focus:ring-1 focus:ring-primary/30 outline-none" placeholder="ENTER CODE" />
      </label>
      <div className="flex gap-3 pt-2">
        <button onClick={onClose} className="flex-1 border border-white/10 text-text-muted hover:text-text-primary py-2.5 rounded-lg text-label-md font-label-md transition-colors">Cancel</button>
        <button onClick={handleJoin} disabled={loading || code.trim().length < 3}
          className="flex-1 btn-primary py-2.5 rounded-lg text-label-md font-label-md flex items-center justify-center gap-2">
          {loading ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> Joining...</> : 'Join Room'}
        </button>
      </div>
    </div>
  );
}

const modes = [
  {
    icon: 'swords',
    title: 'Quick Match',
    desc: '1v1 quiz battles. Accuracy wins, speed gives you the edge.',
    color: 'from-primary/20 border-primary/30',
    badge: 'Live',
    badgeColor: 'text-success border-success/30 bg-success/10',
    action: 'quick',
  },
  {
    icon: 'emoji_events',
    title: 'Tournament',
    desc: 'Compete in a bracket of 8 or 16 players. Rise to the top.',
    color: 'from-yellow-500/20 border-yellow-500/30',
    badge: 'Season 4',
    badgeColor: 'text-yellow-400 border-yellow-400/30 bg-yellow-400/10',
    action: 'tournament',
  },
  {
    icon: 'groups',
    title: 'Custom Room',
    desc: 'Create or join a private room with friends using a room code.',
    color: 'from-white/10 border-white/15',
    badge: 'Create',
    badgeColor: 'text-text-secondary border-white/20 bg-white/5',
    action: 'custom',
  },
  {
    icon: 'smart_toy',
    title: 'AI Battle',
    desc: 'Challenge our AI opponent in a solo quiz marathon.',
    color: 'from-success/15 border-success/25',
    badge: 'BETA',
    badgeColor: 'text-success border-success/30 bg-success/10',
    action: 'ai',
  },
];

export default function ArenaPage() {
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<'create' | 'join' | null>(null);

  const handleModeClick = (action: string) => {
    switch (action) {
      case 'quick':
        navigate('/quick-match');
        break;
      case 'tournament':
        navigate('/arena');
        break;
      case 'custom':
        setDialog('create');
        break;
      case 'ai':
        navigate('/ai-battle');
        break;
    }
  };

  const getButtonLabel = (action: string) => {
    switch (action) {
      case 'quick': return 'Play Now';
      case 'tournament': return 'Play Now';
      case 'custom': return 'Create / Join';
      case 'ai': return 'Start Challenge';
      default: return 'Play Now';
    }
  };

  return (
    <AppLayout>
      <div className="mb-8">
        <h1 className="text-display-xl font-display-xl text-text-primary mb-1">Arena</h1>
        <p className="text-body-lg font-body-lg text-text-muted">Choose your battle mode.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {modes.map((mode) => (
          <div
            key={mode.title}
            className={`rounded-[24px] p-6 bg-gradient-to-br ${mode.color} border cursor-pointer hover:scale-[1.02] transition-all relative overflow-hidden group`}
            onClick={() => handleModeClick(mode.action)}
          >
            <div className="absolute -right-12 -top-12 w-36 h-36 bg-white/5 rounded-full blur-[40px] group-hover:scale-150 transition-all duration-500"></div>
            <div className="flex items-start justify-between mb-4 relative z-10">
              <div className="p-3 rounded-xl bg-white/10">
                <span className="material-symbols-outlined text-3xl text-text-primary">{mode.icon}</span>
              </div>
              <span className={`text-label-sm font-label-sm px-2 py-1 rounded border ${mode.badgeColor}`}>{mode.badge}</span>
            </div>
            <h3 className="text-headline-md font-headline-md text-text-primary mb-2 relative z-10">{mode.title}</h3>
            <p className="text-body-sm font-body-sm text-text-muted mb-6 relative z-10">{mode.desc}</p>
            <button className="w-full bg-text-primary text-surface-main py-3 rounded-xl text-label-md font-label-md font-bold hover:opacity-90 transition-all relative z-10">
              {getButtonLabel(mode.action)}
            </button>
          </div>
        ))}
      </div>

      {dialog && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setDialog(null)}>
          <div className="w-full max-w-lg glass-panel rounded-[24px] p-6 md:p-8" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <div className="flex gap-2">
                <button onClick={() => setDialog('create')}
                  className={`px-4 py-2 rounded-lg text-label-md font-label-md transition-colors ${dialog === 'create' ? 'bg-primary/20 text-primary border border-primary/30' : 'text-text-muted border border-transparent hover:text-text-primary'}`}>
                  Create Room
                </button>
                <button onClick={() => setDialog('join')}
                  className={`px-4 py-2 rounded-lg text-label-md font-label-md transition-colors ${dialog === 'join' ? 'bg-primary/20 text-primary border border-primary/30' : 'text-text-muted border border-transparent hover:text-text-primary'}`}>
                  Join Room
                </button>
              </div>
              <button onClick={() => setDialog(null)} className="text-text-muted hover:text-text-primary p-1">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {dialog === 'create' ? (
              <CreateRoomForm onClose={() => setDialog(null)} onCreated={(code) => { setDialog(null); navigate(`/room/${code}`); }} />
            ) : (
              <JoinRoomForm onClose={() => setDialog(null)} />
            )}
          </div>
        </div>
      )}
    </AppLayout>
  );
}
