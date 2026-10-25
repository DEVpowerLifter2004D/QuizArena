import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';
import { roomApi, type RoomDto, type QuestionForGameDto, type PlayerAnswerPayload, type GameResultDto } from '../../../api/roomApi';
import styles from './GameplayRoom.module.css';

const BACKGROUND_VIDEO_URL = '/60075d10-9c3b-4a21-98c7-e04fab312678.mp4';
const BACKGROUND_MUSIC_URL = '/videos/FASSounds%20-%20Leisure.mp3';

export default function GameplayRoom({ roomCode, initialRoom, justStarted = false, onRoomReset }: { roomCode: string; initialRoom: RoomDto; justStarted?: boolean; onRoomReset?: (room: RoomDto) => void }) {
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => state.auth.user);
  const [room, setRoom] = useState<RoomDto>(initialRoom);
  const [questions, setQuestions] = useState<QuestionForGameDto[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState<QuestionForGameDto | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(initialRoom.questionCount || 1);
  const [timeLeft, setTimeLeft] = useState(initialRoom.timePerQuestion || 30);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [isMusicOn, setIsMusicOn] = useState(false);
  const [reactions, setReactions] = useState<{ id: number; text: string }[]>([]);
  const [fiftyFiftyUsed, setFiftyFiftyUsed] = useState(false);
  const [disabledOptions, setDisabledOptions] = useState<Set<string>>(new Set());
  const [myScore, setMyScore] = useState(0);
  const [gameFinished, setGameFinished] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [results, setResults] = useState<GameResultDto[]>([]);

  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const reactionSoundRef = useRef<HTMLAudioElement | null>(null);
  const reactionIdRef = useRef(0);
  const hasSubmittedRef = useRef(false);

  const leaderboard = useMemo(() => {
    return [...(room.players ?? [])].sort((a, b) => b.score - a.score).map((p, i) => ({ ...p, rank: i + 1, isCurrentUser: p.userId === user?.id }));
  }, [room.players, user?.id]);

  const currentPlayer = leaderboard.find(p => p.userId === user?.id);
  const myRank = currentPlayer?.rank ?? '--';

  useEffect(() => {
    setMyScore(currentPlayer?.score ?? 0);
  }, [currentPlayer]);

  const timerPercent = Math.max(0, Math.min(100, (timeLeft / Math.max(1, (room.timePerQuestion || 30))) * 100));
  const timerColor = timeLeft <= 5 ? '#ef4444' : timeLeft <= 10 ? '#fbbf24' : '#FF5E36';

  const isMultiSelect = currentQuestion?.questionType === 'MultipleCorrect';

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
    try {
      reactionSoundRef.current = new Audio();
      reactionSoundRef.current.volume = 0.6;
    } catch (e) { console.error('Reaction sound init error', e); }
  }, []);

  useEffect(() => {
    if (isMusicOn && musicAudioRef.current) {
      musicAudioRef.current.play().catch(() => setIsMusicOn(false));
    } else if (musicAudioRef.current) {
      musicAudioRef.current.pause();
    }
  }, [isMusicOn]);

  const playReactionSound = useCallback(() => {
    try {
      if (reactionSoundRef.current) {
        reactionSoundRef.current.currentTime = 0;
        void reactionSoundRef.current.play().catch(() => {});
      }
    } catch { /* noop */ }
  }, []);

  const addReaction = useCallback((text: string) => {
    playReactionSound();
    const id = reactionIdRef.current++;
    setReactions(prev => [...prev, { id, text }]);
    setTimeout(() => setReactions(prev => prev.filter(r => r.id !== id)), 2500);
  }, [playReactionSound]);

  useEffect(() => {
    let cancelled = false;
    const boot = async () => {
      try {
        const fresh = await roomApi.getRoomByCode(roomCode);
        const qs = await roomApi.getQuestions(initialRoom.id);
        if (cancelled) return;
        const limited = qs.slice(0, fresh.questionCount || qs.length).map(q => ({ ...q, options: [...(q.options ?? [])].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)) }));
        setRoom(fresh);
        setQuestions(limited);
        setTotalQuestions(Math.min(fresh.questionCount || limited.length, limited.length));
        setTimeLeft(fresh.timePerQuestion || 30);
        const me = fresh.players?.find(p => p.userId === user?.id);
        setMyScore(me?.score ?? 0);
        hasSubmittedRef.current = false;
        setHasSubmitted(false);
        setShowFeedback(false);
        setSelectedKeys([]);
        setDisabledOptions(new Set());
        setFiftyFiftyUsed(false);
        if (limited.length > 0) { setCurrentQuestion(limited[0]); setCurrentIndex(0); }
      } catch (e) { console.error(e); }
    };
    boot(); return () => { cancelled = true; };
  }, [roomCode, initialRoom.id]);

  const estimatePoints = useCallback((secondsLeft: number): number => {
    const ratio = secondsLeft / Math.max(1, (room.timePerQuestion || 30));
    return Math.floor(1000 * ratio * ratio);
  }, [room.timePerQuestion]);

  const confirmAnswer = useCallback(async (key?: string) => {
    if (hasSubmittedRef.current || !currentQuestion) return;
    const keys = key ? [key] : selectedKeys;
    if (keys.length === 0) return;
    hasSubmittedRef.current = true;
    setHasSubmitted(true);
    setShowFeedback(true);
    setSelectedKeys(keys);

    try {
      const payload: PlayerAnswerPayload = {
        questionId: currentQuestion.id,
        chosenAnswer: keys.join(','),
        secondsLeft: timeLeft,
        timeSpent: Math.max(0, (room.timePerQuestion || 30) - timeLeft),
      };
      await roomApi.submitAnswer(room.id, payload);

      const correctKeys = currentQuestion.options?.filter(o => 'isCorrect' in o && o.isCorrect).map(o => o.key) ?? [];
      const allCorrect = keys.length === correctKeys.length && correctKeys.every(k => keys.includes(k));
      if (allCorrect) {
        const pts = estimatePoints(timeLeft);
        addReaction(`+${pts} PTS`);
      } else {
        // Backend không trừ điểm khi sai
        addReaction('0 PTS');
      }

      // Lấy điểm thực tế từ backend (dùng score của player trong phòng)
      await roomApi.getRoomByCode(roomCode).then(fresh => {
        setRoom(fresh);
        const me = fresh.players?.find(p => p.userId === user?.id);
        setMyScore(me?.score ?? 0);
      });
    } catch (e) {
      console.error('Submit answer error', e);
    }

    if (currentIndex + 1 >= totalQuestions) {
      setTimeout(() => {
        setGameFinished(true);
      }, 2000);
      return;
    }

    setTimeout(() => {
      hasSubmittedRef.current = false;
      setShowFeedback(false);
      setSelectedKeys([]);
      setDisabledOptions(new Set());
      setFiftyFiftyUsed(false);
      setHasSubmitted(false);
      setCurrentIndex(currentIndex + 1);
      setCurrentQuestion(questions[currentIndex + 1]);
      setTimeLeft(room.timePerQuestion || 30);
    }, 2000);
  }, [currentQuestion, selectedKeys, timeLeft, room, currentIndex, totalQuestions, questions, user?.id, estimatePoints, addReaction, isMultiSelect]);

  const toggleOption = useCallback((key: string) => {
    if (hasSubmittedRef.current || !currentQuestion) return;
    if (!isMultiSelect) {
      // Câu đơn lựa chọn: chọn thì ngay lập tức nộp đáp án
      void confirmAnswer(key);
      return;
    }
    // Câu nhiều lựa chọn: bật/tắt tùy ý
    setSelectedKeys(prev => {
      if (prev.includes(key)) {
        return prev.filter(k => k !== key);
      }
      return [...prev, key];
    });
  }, [hasSubmittedRef, currentQuestion, isMultiSelect, confirmAnswer]);

  useEffect(() => {
    if (!currentQuestion) return;
    const iv = setInterval(() => {
      setTimeLeft(t => (t <= 1 ? 0 : t - 1));
    }, 1000);
    return () => clearInterval(iv);
  }, [currentQuestion?.id]);

  useEffect(() => {
    if (timeLeft === 0 && currentQuestion && !hasSubmittedRef.current) {
      hasSubmittedRef.current = true;
      setHasSubmitted(true);
      setShowFeedback(true);

      if (currentIndex + 1 >= totalQuestions) {
        setTimeout(() => {
          setGameFinished(true);
        }, 1000);
        return;
      }

      setTimeout(() => {
        hasSubmittedRef.current = false;
        setShowFeedback(false);
        setSelectedKeys([]);
        setDisabledOptions(new Set());
        setFiftyFiftyUsed(false);
        setHasSubmitted(false);
        setCurrentIndex(currentIndex + 1);
        setCurrentQuestion(questions[currentIndex + 1]);
        setTimeLeft(room.timePerQuestion || 30);
      }, 1000);
    }
  }, [timeLeft, currentQuestion, currentIndex, totalQuestions, questions, room.timePerQuestion]);

  const handleGameFinished = useCallback(async () => {
    try {
      await roomApi.finishGame(room.id);
      const res = await roomApi.getResults(room.id);
      setResults(res);
      setGameFinished(false);
      setShowResults(true);
    } catch (e) {
      console.error('Finish game error', e);
      setGameFinished(false);
      setShowResults(true);
      setResults([]);
    }
  }, [room.id]);
  useEffect(() => {
    if (gameFinished) {
      void handleGameFinished();
    }
  }, [gameFinished, handleGameFinished]);

  // Browser back/forward protection
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = 'Bạn đang trong trận đấu. Chắc chắn muốn rời khỏi trang này?';
    };

    const handlePopState = (e: PopStateEvent) => {
      navigate('/arena', { replace: true });
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [navigate]);

  const handleFiftyFifty = () => {
    if (fiftyFiftyUsed || !currentQuestion || hasSubmittedRef.current) return;
    setFiftyFiftyUsed(true);
    const options = currentQuestion.options ?? [];
    const wrong = options.filter(o => !selectedKeys.includes(o.key)).slice(0, 2);
    setDisabledOptions(new Set(wrong.map(o => o.key)));
    addReaction('50:50');
  };

  const handleQuickReaction = (text: string) => {
    addReaction(text);
  };

  const isOptionDisabled = (key: string) => disabledOptions.has(key) || hasSubmittedRef.current;
  const isOptionSelected = (key: string) => selectedKeys.includes(key);

  const optionCount = currentQuestion?.options?.length ?? 4;
  const maxKey = Math.min(6, optionCount);

  // Results screen
  if (showResults) {
    const myResult = results.find(r => r.userId === user?.id);
    const sorted = [...results].sort((a, b) => b.totalScore - a.totalScore);
    const myRankResult = sorted.findIndex(r => r.userId === user?.id) + 1;
    return createPortal(
      <div className="h-screen w-screen text-white flex flex-col items-center justify-center relative overflow-hidden" style={{ background: '#0a0a0a', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        <div className="absolute inset-0 z-0">
          <video ref={videoRef} src={BACKGROUND_VIDEO_URL} autoPlay muted loop playsInline className="w-full h-full object-cover opacity-20" />
          <div className="absolute inset-0 bg-[#0a0a0a]/95" />
        </div>
        <div className="relative z-10 max-w-md w-full px-6 text-center">
          <div className="w-20 h-20 rounded-full bg-gradient-to-r from-[#FF5E36] to-[#ff8a3d] flex items-center justify-center mx-auto mb-6 shadow-[0_0_40px_rgba(255,94,54,0.4)]">
            <span className="font-display font-black text-3xl text-black">Q</span>
          </div>
          <h1 className="font-display font-black text-2xl md:text-3xl text-white mb-2">KẾT QUẢ TRẬN ĐẤU</h1>
          <p className="text-[#ff8a3d] font-bold text-lg mb-8">{myResult ? `Bạn xếp hạng #${myRankResult}` : 'Hoàn thành!'}</p>

          <div className="bg-[#121212] border border-white/10 rounded-2xl p-6 mb-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <span className="text-neutral-400 text-xs font-mono uppercase">TỔNG ĐIỂM</span>
              <span className="text-2xl font-display font-black text-white">{myResult?.totalScore ?? myScore} PTS</span>
            </div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-neutral-400 text-xs font-mono uppercase">HẠNG</span>
              <span className="text-[#ff8a3d] font-bold text-lg">#{String(myRankResult).padStart(2, '0')}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-400 text-xs font-mono uppercase">Độ chính xác</span>
              <span className="text-[#22c55e] font-bold">{myResult ? myResult.accuracyRate : 0}%</span>
            </div>
          </div>

          <h3 className="text-[11px] font-bold tracking-wider uppercase text-neutral-300 font-mono mb-4 text-left">BẢNG XẾP HẠNG CUỐI CÙNG</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto pr-2 mb-6">
            {sorted.map((p, i) => (
              <div key={p.userId} className={`flex items-center justify-between p-2 rounded-lg ${i === myRankResult - 1 ? 'bg-[#FF5E36]/10 border border-[#FF5E36]/50 shadow-sm shadow-[#FF5E36]/20' : 'bg-white/[0.02] border border-white/[0.05]'}`}>
                <div className="flex items-center gap-2">
                  <span className={`font-display font-black text-xs w-4 text-center ${i === 0 ? 'text-[#ff8a3d]' : i === 1 ? 'text-[#FF5E36]' : 'text-neutral-400'}`}>{String(i + 1).padStart(2, '0')}</span>
                  <div className={`w-6 h-6 rounded flex items-center justify-center font-bold text-xs text-black ${i === 0 ? 'bg-gradient-to-tr from-amber-600 to-yellow-500' : i === 1 ? 'bg-gradient-to-tr from-[#FF5E36] to-[#ff8a3d]' : 'bg-neutral-800'}`}>{(p.username || '?').split(' ').filter(Boolean).slice(0, 2).map(x => x[0]?.toUpperCase()).join('')}</div>
                  <div className="leading-tight">
                    <div className="font-bold text-xs text-white">{p.username}{p.userId === user?.id ? <span className="text-[8px] bg-[#FF5E36] text-black px-1 rounded font-black font-mono ml-1">YOU</span> : ''}</div>
                  </div>
                </div>
                <div className="text-right">
                  <span className="font-display font-black text-xs text-white">{new Intl.NumberFormat('en-US').format(p.totalScore)}</span>
                  <span className="block text-[8px] text-neutral-500 font-mono">PTS</span>
                </div>
              </div>
            ))}
          </div>

          <button
            onClick={() => navigate('/arena', { replace: true })}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#FF5E36] to-[#ff8a3d] text-black font-display font-black text-sm uppercase tracking-wider shadow-[0_0_25px_rgba(255,94,54,0.4)] hover:brightness-110 transition-all"
          >
            VỀ SẢN XUẤT
          </button>
        </div>
      </div>,
      document.body
    );
  }

  if (gameFinished) return null;

  return createPortal(
    <div className="h-screen w-screen text-white flex flex-col justify-between relative overflow-hidden" style={{ background: '#0a0a0a', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <canvas id="gaming-bg-canvas" className="fixed inset-0 w-full h-full pointer-events-none z-0" />
      <div className="tactical-grid fixed inset-0 z-0 pointer-events-none" />

      <div className="fixed inset-0 z-0">
        <video ref={videoRef} src={BACKGROUND_VIDEO_URL} autoPlay muted loop playsInline className="w-full h-full object-cover opacity-20" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0a0a0a]/90 via-[#0a0a0a]/60 to-[#0a0a0a]/95" />
      </div>

      <div className="fixed inset-0 z-50 pointer-events-none">
        {reactions.map(r => (
          <div key={r.id} className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[#ff8a3d] font-display font-black text-3xl md:text-5xl animate-bounce flex flex-col items-center gap-1 z-[60]">
            <span>{r.text}</span>
          </div>
        ))}
      </div>

      <div className="relative z-10 flex flex-col h-full max-h-screen justify-between overflow-hidden">
        <header className="w-full border-b border-white/10 bg-[#0a0a0a]/90 backdrop-blur-md sticky top-0 z-50 px-4 lg:px-7 py-2.5 flex-none">
          <div className="max-w-[1780px] mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <a href="#" className="flex items-center gap-2.5 group">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-r from-[#FF5E36] to-[#ff8a3d] flex items-center justify-center font-display font-black text-black shadow-lg shadow-[#FF5E36]/30 text-sm">Q</div>
                <span className="font-display font-black text-lg tracking-wider text-white">QUIZ<span className="text-[#FF5E36]">_ARENA</span></span>
              </a>
              <div className="hidden sm:flex items-center gap-2 bg-[#121212] border border-white/10 px-3 py-1 rounded-md text-xs font-mono">
                <span className="w-2 h-2 rounded-full bg-[#22c55e]"></span>
                <span className="text-neutral-400">ROOM:</span>
                <span className="text-[#ff8a3d] font-bold tracking-widest">{roomCode}</span>
              </div>
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FF5E36]/15 text-[#FF5E36] border border-[#FF5E36]/30 tracking-wider uppercase font-mono"><span className="w-1.5 h-1.5 rounded-full bg-[#FF5E36] animate-ping"></span> LIVE MATCH</span>
            </div>

            <div className="hidden lg:flex flex-col items-center">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[11px] font-mono text-neutral-400 tracking-wider uppercase">MATCH PROGRESS</span>
                <span className="text-[11px] font-display font-bold text-white bg-white/10 px-2 py-0.2 rounded border border-white/5 font-mono">ROUND {currentIndex + 1} / {totalQuestions}</span>
              </div>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => (
                  <div key={i} className={`w-6 h-1.5 rounded-full ${i < currentIndex + 1 ? 'bg-[#22c55e]' : i === currentIndex + 1 ? 'w-8 h-2 rounded-full bg-gradient-to-r from-[#FF5E36] to-[#ff8a3d] ring-1 ring-[#FF5E36] shadow-sm shadow-[#FF5E36]/50' : 'bg-white/10'}`} title={`Round ${i}`} />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 md:gap-4">
              <div className="text-right leading-none"><span className="block text-[9px] text-neutral-400 font-mono tracking-wider">TOTAL SCORE</span><span className="text-base font-black font-display text-white">{myScore} <span className="text-[10px] text-[#FF5E36]">PTS</span></span></div>
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/5 border border-white/10"><span className="text-xs text-neutral-400 font-mono">RANK:</span><span className="text-xs font-black font-display text-[#ff8a3d]">#{String(myRank).padStart(2, '0')}</span></div>
              <div className="flex items-center gap-1 border-l border-white/10 pl-2.5">
                <button onClick={() => setIsMusicOn(v => !v)} title="Toggle Audio" className="w-7 h-7 rounded-md bg-white/5 hover:bg-white/10 text-neutral-300 flex items-center justify-center transition-colors"><span className="text-xs">{isMusicOn ? 'ON' : 'OFF'}</span></button>
                <button onClick={() => navigate('/arena')} title="Leave Match" className="w-7 h-7 rounded-md bg-[#FF5E36]/10 hover:bg-[#FF5E36]/20 text-[#FF5E36] border border-[#FF5E36]/20 flex items-center justify-center transition-colors"><span className="text-xs">EXIT</span></button>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-[1780px] w-full mx-auto px-4 lg:px-7 py-3 grid grid-cols-12 gap-4 items-stretch min-h-0 overflow-hidden">
          {/* Left sidebar - hardcore tactical layout */}
          <aside className="col-span-12 lg:col-span-3 flex flex-col justify-between gap-3 h-full min-h-0">
            <section className="bg-[#121212] border border-white/[0.08] rounded-xl p-3 shadow-lg flex-none">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/[0.06]">
                <h3 className="text-[11px] font-bold tracking-wider uppercase text-neutral-300 font-mono flex items-center gap-1.5">
                  <span className="w-1.5 h-3 bg-[#FF5E36] rounded-sm"></span> ROOM INFO &amp; SETTINGS
                </h3>
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] bg-[#22c55e]/10 text-[#22c55e] border border-[#22c55e]/25 px-1.5 py-0.2 rounded font-mono font-medium flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e]"></span> 18ms
                  </span>
                  <span className="text-[9px] bg-white/[0.04] text-neutral-300 border border-white/10 px-1.5 py-0.2 rounded font-mono font-semibold flex items-center gap-1" title="Anti-Cheat Active">
                    <span className="text-[#22c55e]">●</span> VAC-SEC
                  </span>
                </div>
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-neutral-400">Game Mode:</span>
                  <span className="font-bold text-white">{room.gameMode ?? 'Survival Clash 1v1v4'}</span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-neutral-400">Server / Region:</span>
                  <span className="font-mono text-neutral-300">SG-01 (Southeast Asia)</span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-neutral-400">Lobby Capacity:</span>
                  <span className="font-mono font-bold text-white">{leaderboard.length} / {room.maxPlayers || 6} Players Full</span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-neutral-400">Scoring Rule:</span>
                  <span className="text-[#ff8a3d] font-semibold font-mono">{totalQuestions} Rnds • Speed Bonus</span>
                </div>
              </div>
            </section>

            <section className="bg-[#121212] border border-white/[0.08] rounded-xl p-3 shadow-lg flex-none">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/[0.06]">
                <h3 className="text-[11px] font-bold tracking-wider uppercase text-neutral-300 font-mono flex items-center gap-1.5">
                  <span className="w-1.5 h-3 bg-[#3b82f6] rounded-sm"></span> PERFORMANCE METRICS
                </h3>
                <span className="text-[9px] font-mono text-[#ff8a3d] bg-[#FF5E36]/10 px-1.5 py-0.2 rounded font-bold uppercase">
                  COMBO 1.5X
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-2">
                <div className="bg-white/[0.02] rounded-lg p-2 border border-white/[0.05] text-center">
                  <span className="block text-[9px] text-neutral-400 uppercase font-mono mb-0.5">Accuracy</span>
                  <span className="text-base font-display font-black text-[#22c55e]">85.0%</span>
                  <span className="block text-[8px] text-neutral-500 font-mono">Top 15% Server</span>
                </div>
                <div className="bg-white/[0.02] rounded-lg p-2 border border-white/[0.05] text-center">
                  <span className="block text-[9px] text-neutral-400 uppercase font-mono mb-0.5">Avg Answer Speed</span>
                  <span className="text-base font-display font-black text-[#FF5E36]">1.8s</span>
                  <span className="block text-[8px] text-neutral-500 font-mono">Rank #02 in Lobby</span>
                </div>
              </div>
              <div className="bg-white/[0.02] border border-white/[0.05] rounded-lg p-2">
                <div className="flex items-center justify-between text-[10px] font-mono mb-1.5">
                  <span className="text-neutral-400">GAP TO #01 (MINHTRI):</span>
                  <span className="text-[#ff8a3d] font-bold font-mono">-670 PTS</span>
                </div>
                <div className="w-full bg-white/5 h-1.5 rounded-full overflow-hidden mb-2">
                  <div className="bg-gradient-to-r from-[#FF5E36] to-[#ff8a3d] h-full rounded-full" style={{ width: '83.7%' }}></div>
                </div>
                <div className="flex items-center justify-between text-[8px] font-mono text-neutral-400 pt-1 border-t border-white/[0.04]">
                  <span className="uppercase font-bold text-neutral-400">Round Performance:</span>
                  <div className="flex items-center gap-1">
                    <span className="px-1 py-0.2 rounded bg-[#22c55e]/20 text-[#22c55e] font-bold">R1: 420</span>
                    <span className="px-1 py-0.2 rounded bg-[#22c55e]/20 text-[#22c55e] font-bold">R2: 380</span>
                    <span className="px-1 py-0.2 rounded bg-neutral-800 text-neutral-500 font-bold">R3: 0</span>
                    <span className={`px-1 py-0.2 rounded bg-[#FF5E36]/20 text-[#ff8a3d] font-bold`}>R{currentIndex + 1}: LIVE</span>
                  </div>
                </div>
              </div>
            </section>

            <section className="bg-[#121212] border border-white/[0.08] rounded-xl p-3 shadow-lg flex-none">
              <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-white/[0.06]">
                <h3 className="text-[11px] font-bold tracking-wider uppercase text-neutral-300 font-mono flex items-center gap-1.5">
                  <span className="w-1.5 h-3 bg-amber-500 rounded-sm"></span> TACTICAL POWER-UPS
                </h3>
                <span className="text-[9px] font-mono text-neutral-400">HOTKEYS [Z, X, C]</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  onClick={handleFiftyFifty}
                  disabled={fiftyFiftyUsed || !currentQuestion || hasSubmittedRef.current}
                  className={`flex flex-col items-center justify-center p-2 rounded-lg border transition-all text-center group relative ${fiftyFiftyUsed ? 'opacity-50 cursor-not-allowed border-white/[0.06]' : 'bg-white/[0.03] border-[#FF5E36]/30 hover:border-[#FF5E36] hover:bg-[#FF5E36]/10'}`}
                >
                  <span className="absolute top-1 right-1 text-[8px] font-mono font-bold bg-[#FF5E36]/20 text-[#FF5E36] px-1 rounded">[Z]</span>
                  <span className="font-display font-black text-xs text-[#FF5E36]">50:50</span>
                  <span className="text-[8px] text-neutral-400 font-mono mt-0.5">{fiftyFiftyUsed ? 'Đã dùng' : '1 Ready'}</span>
                </button>
                <button disabled className="flex flex-col items-center justify-center p-2 rounded-lg bg-white/[0.01] border border-white/[0.06] opacity-40 cursor-not-allowed text-center relative">
                  <span className="absolute top-1 right-1 text-[8px] font-mono text-neutral-500 px-1">[X]</span>
                  <span className="font-display font-black text-xs text-neutral-400">2X PTS</span>
                  <span className="text-[8px] text-neutral-500 font-mono mt-0.5">Sắp ra mắt</span>
                </button>
                <button disabled className="flex flex-col items-center justify-center p-2 rounded-lg bg-white/[0.01] border border-white/[0.06] opacity-40 cursor-not-allowed text-center relative">
                  <span className="absolute top-1 right-1 text-[8px] font-mono text-neutral-500 px-1">[C]</span>
                  <span className="font-display font-black text-xs text-neutral-400">SKIP</span>
                  <span className="text-[8px] text-neutral-500 font-mono mt-0.5">Exhausted</span>
                </button>
              </div>
            </section>

            <section className="rounded-xl border border-[#FF5E36]/25 bg-gradient-to-br from-[#121212] via-[#1a110e] to-[#121212] p-3 shadow-lg flex-none">
              <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-white/[0.06]">
                <span className="text-xs font-bold text-white uppercase tracking-wider font-display flex items-center gap-1.5">
                  <span className="text-[#FF5E36]">▲</span> LIVE RIVAL INTEL
                </span>
                <span className="text-[9px] font-mono text-[#ff8a3d] bg-[#FF5E36]/15 px-1.5 py-0.5 rounded font-bold">DUEL #01 VS #02</span>
              </div>
              <div className="space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-neutral-400">Head-to-Head Score:</span>
                  <span className="font-bold text-white"><strong className="text-[#FF5E36]">2</strong> - <strong className="text-amber-400">2</strong> Ties</span>
                </div>
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="text-neutral-400">Rival Lock-in Time:</span>
                  <span className="text-amber-400 font-bold">1.2s (Fastest)</span>
                </div>
                <div className="p-1.5 rounded bg-black/40 border border-[#FF5E36]/20 text-[10px] text-neutral-300 leading-snug font-mono">
                  <span className="text-[#ff8a3d] font-bold">Overtake Strategy:</span> Lock correct answer within <strong className="text-white font-bold">1.4s</strong> to capture +150 Speed Bonus.
                </div>
              </div>
            </section>

            <div className="bg-[#121212] border border-white/[0.06] rounded-xl px-3 py-2 flex items-center justify-between text-[10px] font-mono text-neutral-400 flex-none">
              <span className="uppercase font-bold tracking-wider text-neutral-500">SHORTCUTS:</span>
              <div className="flex items-center gap-2">
                <span><kbd className="bg-white/10 px-1 py-0.2 rounded text-white font-bold">1-4</kbd> Pick</span>
                <span><kbd className="bg-white/10 px-1 py-0.2 rounded text-white font-bold">Z/X</kbd> Power</span>
                <span><kbd className="bg-white/10 px-1 py-0.2 rounded text-white font-bold">Space</kbd> Lock</span>
              </div>
            </div>
          </aside>

          {/* Center arena */}
          <section className="col-span-12 lg:col-span-6 flex flex-col justify-between gap-3 h-full min-h-0">
            <div className="flex items-center justify-center flex-none py-1">
              <div className="relative w-16 h-16 flex items-center justify-center rounded-full bg-[#121212] timer-ring-active border border-[#FF5E36]/50">
                <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 100 100"><circle cx="50" cy="50" fill="transparent" r="42" stroke="rgba(255,255,255,0.08)" strokeWidth="6" /><circle cx="50" cy="50" fill="transparent" r="42" stroke={timerColor} strokeDasharray="264" strokeDashoffset={264 - (264 * timerPercent) / 100} strokeLinecap="round" strokeWidth="6" /></svg>
                <div className="flex flex-col items-center"><span className="font-display font-black text-xl text-white tracking-tighter">{timeLeft}</span><span className="text-[7px] uppercase font-bold tracking-widest text-[#ff8a3d] -mt-0.5 font-mono">SEC</span></div>
              </div>
            </div>

            <article className="bg-[#121212] border border-white/[0.08] rounded-2xl p-4 md:p-5 shadow-2xl relative overflow-hidden backdrop-blur-sm flex-1 flex flex-col justify-between min-h-0">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#FF5E36] via-[#ff8a3d] to-transparent"></div>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded text-[11px] font-bold tracking-wider uppercase bg-[#FF5E36]/10 text-[#ff8a3d] border border-[#FF5E36]/25 font-mono">{currentQuestion?.questionType ?? 'TEXT'}</span>
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-white/5 text-neutral-300 border border-white/10 font-mono">{(currentQuestion?.difficulty ?? 0) >= 2 ? 'MEDIUM' : 'EASY'}</span>
                  </div>
                </div>
                <h2 className="text-base md:text-lg lg:text-xl font-display font-bold text-white leading-snug mb-3.5">{currentQuestion?.questionText ?? 'Loading...'}</h2>
                {currentQuestion?.imageUrl ? <div className="w-full rounded-xl overflow-hidden mb-3 shadow-lg border border-white/[0.1]"><img src={currentQuestion.imageUrl} alt="" className="w-full max-h-56 object-cover" /></div> : null}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5" id="dynamic-content-area">
                  {(currentQuestion?.options ?? []).map((opt, idx) => (
                    <button
                      key={opt.id}
                      onClick={() => toggleOption(opt.key)}
                      disabled={isOptionDisabled(opt.key)}
                      className={`relative text-left p-3.5 rounded-xl border-2 transition-all ${isOptionSelected(opt.key) ? 'bg-gradient-to-r from-[#FF5E36]/20 to-neutral-900 border-[#FF5E36] shadow-glow-accent' : 'bg-white/[0.03] border-white/[0.08] hover:border-[#FF5E36]/60'} ${disabledOptions.has(opt.key) ? 'opacity-40 cursor-not-allowed border-white/[0.04]' : ''} ${hasSubmittedRef.current ? 'cursor-default' : 'cursor-pointer'}`}
                    >
                      <div className="flex items-center justify-between mb-1"><span className={`w-6 h-6 rounded bg-white/10 text-neutral-300 font-display font-black text-xs flex items-center justify-center border border-white/10 ${isOptionSelected(opt.key) ? 'bg-[#FF5E36] text-black' : ''}`}>{opt.key || String.fromCharCode(65 + idx)}</span><span className="text-[11px] text-neutral-500 font-mono">[Key {idx + 1}]</span></div>
                      <p className="text-sm font-bold text-neutral-200">{opt.text}</p>
                    </button>
                  ))}
                </div>
                {isMultiSelect && !hasSubmittedRef.current && selectedKeys.length > 0 && (
                  <div className="mt-3 flex items-center justify-end">
                    <button
                      onClick={() => void confirmAnswer()}
                      className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#FF5E36] to-[#ff8a3d] text-black font-display font-black text-xs uppercase tracking-wider shadow-lg shadow-[#FF5E36]/30 hover:brightness-110 transition-all"
                    >
                      XÁC NHẬN ĐÁP ÁN
                    </button>
                  </div>
                )}
                <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400 flex-none mt-2">
                  <div className="flex items-center gap-1.5" id="keyboard-hint"><span className="font-mono text-neutral-400 text-[11px]">Press:</span>{[1, 2, 3, 4, 5, 6].slice(0, maxKey).map(k => <kbd key={k} className="px-1.5 py-0.2 rounded bg-white/10 text-white font-mono font-bold text-[10px]">{k}</kbd>)}<span className="text-neutral-500 text-[11px]">{isMultiSelect ? 'multi-select · Space để lock' : 'or click'}</span></div>
                  <div className="flex items-center gap-2 text-[#22c55e] font-semibold font-mono text-[11px]" id="status-notification"><span className="w-2 h-2 rounded-full bg-[#22c55e] animate-pulse"></span>{hasSubmittedRef.current ? 'ANSWER LOCKED' : 'PENDING'}</div>
                </div>
              </div>
            </article>

            <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#121212] border border-white/[0.08] flex-none mt-2">
              <span className="text-[10px] font-mono text-neutral-400 uppercase tracking-wider">PHẢN ỨNG NHANH:</span>
              <div className="flex items-center gap-1.5">
                <button onClick={() => handleQuickReaction('GG!')} className="px-2.5 py-0.5 rounded bg-white/[0.04] hover:bg-[#FF5E36]/20 hover:text-[#ff8a3d] border border-white/5 text-[11px] font-mono font-bold transition-all">GG!</button>
                <button onClick={() => handleQuickReaction('WP')} className="px-2.5 py-0.5 rounded bg-white/[0.04] hover:bg-[#FF5E36]/20 hover:text-[#ff8a3d] border border-white/5 text-[11px] font-mono font-bold transition-all">WP</button>
                <button onClick={() => handleQuickReaction('READY')} className="px-2.5 py-0.5 rounded bg-white/[0.04] hover:bg-[#FF5E36]/20 hover:text-[#ff8a3d] border border-white/5 text-[11px] font-mono font-bold transition-all">READY</button>
                <button onClick={() => handleQuickReaction('SPEED UP')} className="px-2 py-0.5 rounded bg-white/[0.04] hover:bg-[#FF5E36]/20 hover:text-[#ff8a3d] border border-white/5 text-[11px] transition-all">SPEED UP</button>
                <button onClick={() => handleQuickReaction('🔥')} className="px-2 py-0.5 rounded bg-white/[0.04] hover:bg-[#FF5E36]/20 hover:text-[#ff8a3d] border border-white/5 text-[11px] transition-all">🔥</button>
                <button onClick={() => handleQuickReaction('🧠')} className="px-2 py-0.5 rounded bg-white/[0.04] hover:bg-[#FF5E36]/20 hover:text-[#ff8a3d] border border-white/5 text-[11px] transition-all">🧠</button>
              </div>
            </div>
          </section>

          {/* Right sidebar */}
          <aside className="col-span-12 lg:col-span-3 flex flex-col justify-between gap-3 h-full min-h-0">
            <section className="bg-[#121212] border border-white/[0.08] rounded-xl p-3.5 shadow-lg flex-1 flex flex-col justify-between min-h-0">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/[0.06] flex-none">
                <h3 className="text-[11px] font-bold tracking-wider uppercase text-neutral-300 font-mono flex items-center gap-2"><span className="w-1.5 h-3 bg-[#ff8a3d] rounded-sm"></span> LIVE LEADERBOARD</h3>
                <span className="text-[10px] font-mono bg-[#FF5E36]/10 text-[#FF5E36] border border-[#FF5E36]/20 px-2 py-0.2 rounded font-bold uppercase">REALTIME</span>
              </div>
              <div className="space-y-1.5 overflow-y-auto pr-0.5 custom-scroll flex-1">
                {leaderboard.map(p => (
                  <div key={p.userId} className={`flex items-center justify-between p-2 rounded-lg ${p.isCurrentUser ? 'bg-[#FF5E36]/10 border border-[#FF5E36]/50 shadow-sm shadow-[#FF5E36]/20' : 'bg-white/[0.02] border border-white/[0.05]'}`}>
                    <div className="flex items-center gap-2">
                      <span className={`font-display font-black text-xs w-4 text-center ${p.rank === 1 ? 'text-[#ff8a3d]' : p.rank === 2 ? 'text-[#FF5E36]' : 'text-neutral-400'}`}>{String(p.rank).padStart(2, '0')}</span>
                      <div className={`w-6 h-6 rounded flex items-center justify-center font-bold text-xs text-black ${p.rank === 1 ? 'bg-gradient-to-tr from-amber-600 to-yellow-500' : p.rank === 2 ? 'bg-gradient-to-tr from-[#FF5E36] to-[#ff8a3d]' : 'bg-neutral-800'}`}>{(p.username || '?').split(' ').filter(Boolean).slice(0, 2).map(x => x[0]?.toUpperCase()).join('')}</div>
                      <div className="leading-tight"><div className="font-bold text-xs text-white">{p.username}{p.isCurrentUser ? <span className="text-[8px] bg-[#FF5E36] text-black px-1 rounded font-black font-mono ml-1">YOU</span> : ''}</div></div>
                    </div>
                    <div className="text-right"><span className="font-display font-black text-xs text-white">{new Intl.NumberFormat('en-US').format(p.score)}</span><span className="block text-[8px] text-neutral-500 font-mono">PTS</span></div>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </main>

        <footer className="w-full border-t border-white/[0.08] bg-[#0a0a0a] px-4 lg:px-7 py-2 text-xs text-neutral-400 flex flex-wrap items-center justify-between gap-4 flex-none z-20">
          <div className="flex items-center gap-3"><span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#22c55e]"></span> Room <span className="text-white/20 ml-1">{roomCode}</span></span></div>
          <div className="flex items-center gap-4 text-[11px] font-mono"><span>Round <span className="text-[#FF5E36] font-bold">{currentIndex + 1}</span> / {totalQuestions}</span></div>
        </footer>
      </div>
    </div>,
    document.body
  );
}
