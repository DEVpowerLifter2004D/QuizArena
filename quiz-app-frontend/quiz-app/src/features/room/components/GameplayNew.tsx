import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';
import {
  roomApi,
  type GameResultDto,
  type PlayerAnswerReviewDto,
  type QuestionForGameDto,
  type RoomDto,
  type RoomPlayerDto,
} from '../../../api/roomApi';
import { useGameHub, type AllPlayersAnsweredPayload, type NextQuestionPayload } from '../hooks/useGameHub';
import styles from './GameplayRoom.module.css';

const BACKGROUND_VIDEO_URL = '/60075d10-9c3b-4a21-98c7-e04fab312678.mp4';
const BACKGROUND_MUSIC_URL = '/videos/FASSounds%20-%20Leisure.mp3';

type GamePhase = 'loading' | 'question' | 'transition' | 'results' | 'review';
type CompletionReason = 'answered' | 'timer' | 'starting' | 'finished';

export default function GameplayRoom({ roomCode, initialRoom, justStarted = false, onRoomReset }: { roomCode: string; initialRoom: RoomDto; justStarted?: boolean; onRoomReset?: (room: RoomDto) => void }) {
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => state.auth.user);
  const [room, setRoom] = useState<RoomDto>(initialRoom);
  const [questions, setQuestions] = useState<QuestionForGameDto[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState<QuestionForGameDto | null>(null);
  const [currentIndex, setCurrentIndex] = useState(initialRoom.currentQuestionIndex ?? 0);
  const [totalQuestions, setTotalQuestions] = useState(initialRoom.questionCount || 1);
  const [timePerQuestion, setTimePerQuestion] = useState(initialRoom.timePerQuestion || 30);
  const [timeLeft, setTimeLeft] = useState(initialRoom.timePerQuestion || 30);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [phase, setPhase] = useState<GamePhase>('loading');
  const [feedback, setFeedback] = useState<{ status: 'correct' | 'wrong'; points: number } | null>(null);
  const [results, setResults] = useState<GameResultDto[]>([]);
  const [isMusicOn, setIsMusicOn] = useState(false);
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const leaderboard = useMemo(() => {
    return [...(room.players ?? [])].sort((a, b) => b.score - a.score).map((p, i) => ({ ...p, rank: i + 1, isCurrentUser: p.userId === user?.id }));
  }, [room.players, user?.id]);

  const timerPercent = Math.max(0, Math.min(100, (timeLeft / Math.max(1, timePerQuestion)) * 100));
  const timerColor = timeLeft <= 5 ? '#ef4444' : timeLeft <= 10 ? '#fbbf24' : '#38bdf8';

  // Music init
  useEffect(() => {
    try {
      const audio = new Audio(BACKGROUND_MUSIC_URL);
      audio.loop = true;
      audio.volume = 0.35;
      audio.crossOrigin = 'anonymous';
      audio.preload = 'auto';
      musicAudioRef.current = audio;
    } catch (e) { console.error('Audio init error', e); }
  }, []);

  useEffect(() => {
    if (isMusicOn && musicAudioRef.current) {
      musicAudioRef.current.play().catch(() => setIsMusicOn(false));
    } else if (musicAudioRef.current) {
      musicAudioRef.current.pause();
    }
  }, [isMusicOn]);

  // Load game
  useEffect(() => {
    let cancelled = false;
    const boot = async () => {
      try {
        setPhase('loading');
        const [freshRoom, fetchedQuestions] = await Promise.all([
          roomApi.getRoomByCode(roomCode),
          roomApi.getQuestions(initialRoom.id),
        ]);
        if (cancelled) return;
        const limited = fetchedQuestions.slice(0, freshRoom.questionCount || fetchedQuestions.length).map(q => ({
          ...q,
          options: [...(q.options ?? [])].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)),
        }));
        setRoom(freshRoom);
        setQuestions(limited);
        setTotalQuestions(Math.min(freshRoom.questionCount || limited.length, limited.length));
        setTimePerQuestion(freshRoom.timePerQuestion || 30);
        setTimeLeft(freshRoom.timePerQuestion || 30);
        if (freshRoom.status === 'Finished') {
          const res = await roomApi.getResults(freshRoom.id);
          setResults(res);
          setPhase('results');
          return;
        }
        if (limited.length > 0) {
          setCurrentQuestion(limited[0]);
          setCurrentIndex(0);
          setPhase('question');
        }
      } catch (e) { console.error(e); }
    };
    boot();
    return () => { cancelled = true; };
  }, [roomCode, initialRoom.id]);

  // Timer
  useEffect(() => {
    if (phase !== 'question' || !currentQuestion) return;
    const interval = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { clearInterval(interval); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [phase, currentQuestion?.id]);

  const handleSelectAnswer = (key: string) => {
    if (hasSubmitted || isSubmitting || !currentQuestion) return;
    setSelectedKeys([key]);
    setHasSubmitted(true);
    setFeedback(null);
  };

  const currentPlayer = leaderboard.find(p => p.userId === user?.id);
  const myScore = currentPlayer?.score ?? 0;
  const myRank = currentPlayer?.rank ?? '--';

  const renderAnswerCard = (opt: { key: string; text: string; id: number }, idx: number) => {
    const isSelected = selectedKeys.includes(opt.key);
    const isDisabled = hasSubmitted || isSubmitting || timeLeft <= 0;
    return (
      <button
        key={opt.id}
        disabled={isDisabled}
        onClick={() => handleSelectAnswer(opt.key)}
        className={`
          relative text-left rounded-xl border-2 transition-all px-4 py-3 text-sm font-semibold
          ${isSelected ? 'bg-[#FF5E36]/10 border-[#FF5E36] text-white shadow-[0_0_18px_rgba(255,94,54,0.25)]' : 'bg-white/[0.03] border-white/[0.08] text-neutral-200 hover:border-white/30 hover:bg-white/[0.06]'}
          ${isDisabled && !isSelected ? 'opacity-50' : ''}
        `}
      >
        <div className="flex items-center gap-3">
          <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black font-display ${isSelected ? 'bg-[#FF5E36] text-black' : 'bg-white/10 text-neutral-400'}`}>
            {opt.key || String.fromCharCode(65 + idx)}
          </span>
          <span className="leading-snug">{opt.text}</span>
        </div>
      </button>
    );
  };

  const questionTypeLabel = currentQuestion?.questionType ?? 'MultipleChoice';
  const difficultyLabel = currentQuestion ? (currentQuestion.difficulty >= 3 ? 'HARD' : currentQuestion.difficulty >= 2 ? 'MEDIUM' : 'EASY') : '—';
  const categoryName = room.quizSet?.category?.name ?? 'GENERAL';

  return createPortal(
    <div className="relative min-h-screen w-full overflow-x-hidden" style={{ background: '#0a0a0a', color: '#fff', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {/* Video background */}
      <div className="fixed inset-0 z-0">
        <video ref={videoRef} src={BACKGROUND_VIDEO_URL} autoPlay muted loop playsInline className="w-full h-full object-cover opacity-30" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0a0a0a]/80 via-[#0a0a0a]/40 to-[#0a0a0a]/90" />
      </div>

      <main className="relative z-10 max-w-7xl mx-auto px-4 lg:px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-screen">
        {/* Header */}
        <header className="lg:col-span-12 flex items-center justify-between gap-4 bg-[#121212]/80 backdrop-blur-md border border-white/10 rounded-2xl px-4 py-3 shadow-xl">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#FF5E36] to-[#ff8a3d] flex items-center justify-center font-black text-black text-sm shadow-lg shadow-[#FF5E36]/20">Q</div>
            <div className="min-w-0">
              <h1 className="font-display font-black text-base tracking-wide leading-none truncate">QUIZ<span className="text-[#FF5E36]">_ARENA</span></h1>
              <div className="flex items-center gap-2 mt-0.5 text-[10px] font-mono text-neutral-400">
                <span>ROOM:</span><span className="text-[#ff8a3d] font-bold">{roomCode}</span>
                <span className="bg-[#22c55e]/10 text-[#22c55e] border border-[#22c55e]/20 px-1.5 rounded font-mono">LIVE</span>
              </div>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-4 text-xs font-mono">
            <div><span className="text-neutral-500">ROUND</span><span className="text-white font-bold ml-1">{currentIndex + 1}/{totalQuestions}</span></div>
            <div><span className="text-neutral-500">SCORE</span><span className="text-white font-bold ml-1">{formatScore(myScore)} PTS</span></div>
            <div><span className="text-neutral-500">RANK</span><span className="text-[#ff8a3d] font-bold ml-1">#{String(myRank).padStart(2,'0')}</span></div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setIsMusicOn(v => !v)} aria-label={isMusicOn ? 'Tắt nhạc' : 'Bật nhạc'} className={`w-8 h-8 rounded-lg border flex items-center justify-center text-xs font-bold transition ${isMusicOn ? 'bg-[#FF5E36]/15 border-[#FF5E36]/40 text-[#FF5E36]' : 'bg-white/5 border-white/10 text-neutral-400'}`}>
              {isMusicOn ? 'ON' : 'OFF'}
            </button>
            <button onClick={() => navigate('/arena')} className="text-[10px] px-2 py-1 rounded-md bg-white/5 border border-white/10 text-neutral-300 hover:text-white font-mono">EXIT</button>
          </div>
        </header>

        {/* Left sidebar */}
        <aside className="lg:col-span-3 flex flex-col gap-3">
          <section className="bg-[#121212]/80 border border-white/10 rounded-2xl p-4 shadow-xl">
            <h3 className="text-[11px] font-bold tracking-wider uppercase text-neutral-300 font-mono mb-3 flex items-center gap-2">
              <span className="w-1 h-3 rounded-sm bg-[#FF5E36]"></span> ROOM INFO
            </h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between"><span className="text-neutral-400">Mode</span><span className="font-bold text-white">Survival Clash</span></div>
              <div className="flex justify-between"><span className="text-neutral-400">Players</span><span className="font-mono font-bold text-white">{leaderboard.length} / {room.maxPlayers || 6}</span></div>
              <div className="flex justify-between"><span className="text-neutral-400">Server</span><span className="font-mono text-neutral-300">SG-01</span></div>
            </div>
          </section>

          <section className="bg-[#121212]/80 border border-white/10 rounded-2xl p-4 shadow-xl flex-1 min-h-[320px]">
            <h3 className="text-[11px] font-bold tracking-wider uppercase text-neutral-300 font-mono mb-3 flex items-center gap-2">
              <span className="w-1 h-3 rounded-sm bg-[#3b82f6]"></span> LIVE RANKING
            </h3>
            <div className="space-y-1.5 overflow-y-auto max-h-[320px] pr-1 custom-scroll">
              {leaderboard.map(p => (
                <div key={p.userId} className={`flex items-center justify-between px-2.5 py-2 rounded-lg border ${p.isCurrentUser ? 'bg-[#FF5E36]/10 border-[#FF5E36]/40 shadow-sm shadow-[#FF5E36]/10' : 'bg-white/[0.02] border-white/[0.06]'}`}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`font-display font-black text-xs w-5 text-center ${p.rank === 1 ? 'text-[#ff8a3d]' : p.rank === 2 ? 'text-[#FF5E36]' : 'text-neutral-400'}`}>{String(p.rank).padStart(2,'0')}</span>
                    <div className="w-7 h-7 rounded bg-gradient-to-tr from-amber-600 to-yellow-500 flex items-center justify-center font-bold text-xs text-black shrink-0">{getInitials(p.username)}</div>
                    <div className="leading-none min-w-0">
                      <div className="font-bold text-xs text-white truncate">{p.username}</div>
                      <div className="text-[10px] text-neutral-400">{p.isCurrentUser ? 'YOU' : ''}</div>
                    </div>
                  </div>
                  <span className="font-display font-black text-xs text-white">{formatScore(p.score)}</span>
                </div>
              ))}
            </div>
          </section>
        </aside>

        {/* Center arena */}
        <section className="lg:col-span-6 flex flex-col gap-3">
          <article className="bg-[#121212]/80 border border-white/10 rounded-3xl p-5 md:p-7 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#FF5E36] via-[#ff8a3d] to-transparent"></div>

            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase bg-[#FF5E36]/10 text-[#ff8a3d] border border-[#FF5E36]/20 font-mono">{categoryName}</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border font-mono ${difficultyLabel === 'HARD' ? 'bg-red-500/10 text-red-400 border-red-500/20' : difficultyLabel === 'MEDIUM' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'}`}>{difficultyLabel}</span>
              </div>
              <div className="text-[10px] font-mono text-neutral-400">QUESTION {currentIndex + 1}</div>
            </div>

            <h2 className="text-xl md:text-2xl font-display font-bold text-white leading-snug mb-4">{currentQuestion?.questionText ?? 'Loading question...'}</h2>

            {currentQuestion?.imageUrl ? (
              <div className="rounded-xl overflow-hidden mb-4 shadow-lg border border-white/10">
                <img src={currentQuestion.imageUrl} alt="Question" className="w-full max-h-64 object-cover" />
              </div>
            ) : null}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
              {(currentQuestion?.options ?? []).map((opt, idx) => renderAnswerCard(opt, idx))}
            </div>

            {/* Timer ring */}
            <div className="flex items-center justify-center flex-none py-2">
              <div className="relative w-16 h-16 flex items-center justify-center rounded-full bg-[#121212] border-2 shadow-lg" style={{ borderColor: timerColor }}>
                <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="42" fill="transparent" stroke="rgba(255,255,255,0.08)" strokeWidth="6" />
                  <circle cx="50" cy="50" r="42" fill="transparent" stroke={timerColor} strokeDasharray="264" strokeDashoffset={264 - (264 * timerPercent) / 100} strokeLinecap="round" strokeWidth="6" />
                </svg>
                <div className="flex flex-col items-center leading-none">
                  <span className="font-display font-black text-xl text-white">{timeLeft}</span>
                  <span className="text-[10px] font-mono text-neutral-400 uppercase mt-0.5">sec</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-neutral-400 font-mono pt-3 border-t border-white/[0.06]">
              <span>Press 1-4 or click to answer</span>
              <span>{hasSubmitted ? 'ANSWER LOCKED' : 'PENDING'}</span>
            </div>
          </article>
        </section>

        {/* Right sidebar */}
        <aside className="lg:col-span-3 flex flex-col gap-3">
          <section className="bg-[#121212]/80 border border-white/10 rounded-2xl p-4 shadow-xl">
            <h3 className="text-[11px] font-bold tracking-wider uppercase text-neutral-300 font-mono mb-3 flex items-center gap-2">
              <span className="w-1 h-3 rounded-sm bg-[#22c55e]"></span> MATCH INFO
            </h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between"><span className="text-neutral-400">Stage</span><span className="font-mono font-bold text-white">{currentIndex + 1} / {totalQuestions}</span></div>
              <div className="flex justify-between"><span className="text-neutral-400">Average</span><span className="font-mono text-neutral-300">~15s</span></div>
            </div>
          </section>

          <section className="bg-[#121212]/80 border border-white/10 rounded-2xl p-4 shadow-xl flex-1 min-h-[240px]">
            <h3 className="text-[11px] font-bold tracking-wider uppercase text-neutral-300 font-mono mb-3">ACTIVITY</h3>
            <div className="space-y-2 text-xs text-neutral-300 font-mono max-h-[240px] overflow-y-auto pr-1 custom-scroll">
              <div className="bg-white/[0.03] border border-white/[0.06] rounded-lg px-2.5 py-2 text-[10px]">Player locked answer</div>
              <div className="bg-white/[0.03] border border-white/[0.06] rounded-lg px-2.5 py-2 text-[10px]">Round 4 started</div>
            </div>
          </section>
        </aside>
      </main>
    </div>,
    document.body
  );
}

function getInitials(username: string) {
  return username.split(' ').filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase()).join('') || '?';
}
function formatScore(score: number) {
  return new Intl.NumberFormat('en-US').format(score);
}
