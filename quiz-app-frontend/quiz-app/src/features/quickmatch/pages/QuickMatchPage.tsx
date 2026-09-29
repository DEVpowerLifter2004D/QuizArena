import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  Trophy,
  Zap,
  Flame,
  GraduationCap,
  RotateCcw,
  BookOpen,
  LogOut,
  MessageSquare,
  Send,
  UserX,
  Swords,
  Search,
  Calculator,
  Code,
  Globe,
  Atom,
  ChevronRight,
  Sparkles,
  Shield,
  Brain,
  Music,
  Palette,
  Dumbbell,
  History,
  Leaf,
} from 'lucide-react';
import useQuickMatchHub from '../hooks/useQuickMatchHub';
import quickMatchApi from '../api/quickMatchApi';
import { QUICK_CHAT_PRESETS } from '../types/quickmatch.types';
import type {
  AnswerResultPayload,
  AnsweredQuestionInfo,
  MatchFoundPayload,
  MatchResultPayload,
  NextQuestionPayload,
  QuickMatchChatMessage,
  QuickMatchProfile,
  QuickMatchTopic,
  RecoveryPayload,
} from '../types/quickmatch.types';
import styles from './QuickMatchPage.module.css';

type Phase = 'loading' | 'topic-select' | 'queue' | 'found' | 'battle' | 'result' | 'review' | 'error';

type FoundStage = 'match-found' | 'countdown' | 'get-ready';

interface MatchContext {
  id: string;
  opponent: MatchFoundPayload['opponent'];
  questionCount: number;
  timePerQuestion: number;
}

/* ── Audio (Web Audio API oscillator — same pattern as QuizPlayPage) ── */
let _audioCtx: AudioContext | null = null;

function playMatchFoundSound() {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    _audioCtx ??= new Ctor();
    if (_audioCtx.state === 'suspended') void _audioCtx.resume();
    const ctx = _audioCtx;
    const now = ctx.currentTime;
    // Rising triumphant chord: C5 → E5 → G5
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((frequency, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + i * 0.08;
      osc.type = 'sine';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.15, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.37);
    });
  } catch {
    _audioCtx = null;
  }
}

function getInitials(username: string) {
  return username
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase())
    .join('') || '?';
}

function formatScore(score: number) {
  return new Intl.NumberFormat('en-US').format(score);
}

function formatAccuracy(value: number) {
  const percent = value <= 1 ? value * 100 : value;
  return `${Math.round(percent)}%`;
}

function getDifficultyLabel(difficulty?: number) {
  if (difficulty === 3) return 'Hard';
  if (difficulty === 2) return 'Medium';
  return 'Easy';
}

export default function QuickMatchPage() {
  const navigate = useNavigate();

  const [phase, setPhase] = useState<Phase>('loading');
  const [error, setError] = useState('');
  const [profile, setProfile] = useState<QuickMatchProfile | null>(null);
  const [topics, setTopics] = useState<QuickMatchTopic[]>([]);
  const [topicsLoading, setTopicsLoading] = useState(true);
  const [selectedTopicId, setSelectedTopicId] = useState<number | null>(null);
  const [match, setMatch] = useState<MatchContext | null>(null);

  const [question, setQuestion] = useState<NextQuestionPayload['question'] | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(7);
  const [timeLimit, setTimeLimit] = useState(15);
  const [timeLeft, setTimeLeft] = useState(15);

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<AnswerResultPayload | null>(null);
  const [opponentAnswered, setOpponentAnswered] = useState(false);
  const [score, setScore] = useState(0);

  const [result, setResult] = useState<MatchResultPayload | null>(null);
  const [rematchState, setRematchState] = useState<'none' | 'requested-me' | 'opponent-wants'>('none');

  const [chatMessages, setChatMessages] = useState<QuickMatchChatMessage[]>([]);
  const [foundStage, setFoundStage] = useState<FoundStage>('match-found');
  const [countdownNum, setCountdownNum] = useState(3);
  const [recoveryData, setRecoveryData] = useState<RecoveryPayload | null>(null);
  const [isOpponentLeft, setIsOpponentLeft] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [topicSearch, setTopicSearch] = useState('');
  const [topicFilter, setTopicFilter] = useState('all');
  const [resultRevealed, setResultRevealed] = useState(false);

  const phaseRef = useRef<Phase>('loading');
  const matchRef = useRef<MatchContext | null>(null);
  const answeredRef = useRef<number | null>(null);
  const questionStartedAtRef = useRef(0);
  const recoveryAppliedRef = useRef(false);
  const chatMessagesEndRef = useRef<HTMLDivElement>(null);
  const matchFoundAtRef = useRef(0);
  const pendingQuestionRef = useRef<NextQuestionPayload | null>(null);

  const setPhaseAndRef = (next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  const { isConnected, joinQueue, leaveQueue, submitAnswer, requestRematch, sendQuickChat, leaveMatch, recoverMatch } = useQuickMatchHub({
    onMatchFound: useCallback((payload: MatchFoundPayload) => {
      recoveryAppliedRef.current = true;
      matchFoundAtRef.current = Date.now();
      setMatch({
        id: payload.matchId,
        opponent: payload.opponent,
        questionCount: payload.questionCount,
        timePerQuestion: payload.timePerQuestion,
      });
      setScore(0);
      setChatMessages([]);
      answeredRef.current = null;
      setQuestion(null);
      setFoundStage('match-found');
      setCountdownNum(3);
      setResultRevealed(false);
      setPhaseAndRef('found');
    }, []),
    onNextQuestion: useCallback((payload: NextQuestionPayload) => {
      // Buffer question if we're in the found phase (countdown still running)
      if (phaseRef.current === 'found') {
        pendingQuestionRef.current = payload;
        return;
      }
      matchRef.current = matchRef.current ?? { id: payload.matchId, opponent: { userId: 0, username: '', rating: 0 }, questionCount: payload.totalQuestions, timePerQuestion: payload.timePerQuestion };
      setQuestion(payload.question);
      setQuestionIndex(payload.questionIndex);
      setTotalQuestions(payload.totalQuestions);
      setTimeLimit(payload.timePerQuestion);
      // Compensate for Match Found animation: subtract elapsed time since match was found
      const elapsedSinceFound = matchFoundAtRef.current > 0 ? (Date.now() - matchFoundAtRef.current) / 1000 : 0;
      const adjustedTimeLeft = Math.max(1, payload.timePerQuestion - Math.floor(elapsedSinceFound));
      setTimeLeft(adjustedTimeLeft);
      answeredRef.current = null;
      setSelectedKey(null);
      setFeedback(null);
      setOpponentAnswered(false);
      questionStartedAtRef.current = Date.now();
      setPhaseAndRef('battle');
    }, []),
    onAnswerResult: useCallback((payload: AnswerResultPayload) => {
      setScore(payload.totalScore);
      setFeedback(payload);
    }, []),
    onOpponentAnswered: useCallback(() => {
      setOpponentAnswered(true);
    }, []),
    onMatchResult: useCallback((payload: MatchResultPayload) => {
      setResult(payload);
      setResultRevealed(false);
      setPhaseAndRef('result');
    }, []),
    onOpponentLeft: useCallback(() => {
      if (phaseRef.current === 'result' || phaseRef.current === 'review') {
        setIsOpponentLeft(true);
        setChatMessages(prev => [...prev, { userId: 0, username: 'System', message: 'Opponent has left the match.', timestamp: new Date().toISOString() }]);
      } else {
        setError('Opponent left the match.');
        setPhaseAndRef('error');
      }
    }, []),
    onChatMessage: useCallback((message: QuickMatchChatMessage) => {
      setChatMessages(prev => [...prev.slice(-30), message]);
    }, []),
    onRematchRequested: useCallback(() => {
      setRematchState('opponent-wants');
    }, []),
    onRematchStarted: useCallback(() => {
      setRematchState('none');
      setScore(0);
      setQuestion(null);
      setSelectedKey(null);
      setFeedback(null);
      setOpponentAnswered(false);
      setFoundStage('match-found');
      setCountdownNum(3);
    }, []),
    onRecovery: useCallback((payload: RecoveryPayload) => {
      setRecoveryData(payload);
    }, []),
  });

  useEffect(() => {
    let cancelled = false;
    Promise.all([quickMatchApi.getProfile(), quickMatchApi.getTopics()])
      .then(([profile, topics]) => {
        if (cancelled) return;
        setProfile(profile);
        setTopics(topics);
        setTopicsLoading(false);
        setPhaseAndRef('topic-select');
      })
      .catch(() => { if (!cancelled) { setTopicsLoading(false); setError('Failed to load Quick Match data.'); } });
    return () => { cancelled = true; };
  }, []);

  // Trigger recovery when connected (after page load or reconnect)
  useEffect(() => {
    if (!isConnected || phaseRef.current === 'error') return;
    void recoverMatch();
  }, [isConnected, recoverMatch]);

  // Re-enqueue on reconnect (if in queue with selected topic)
  useEffect(() => {
    if (!isConnected || phaseRef.current !== 'queue' || selectedTopicId == null) return;
    void joinQueue(selectedTopicId);
  }, [isConnected, joinQueue, selectedTopicId]);

  // Apply recovery payload
  useEffect(() => {
    if (!recoveryData || recoveryAppliedRef.current) return;
    recoveryAppliedRef.current = true;
    const data = recoveryData;

    setMatch({
      id: data.matchId,
      opponent: data.opponent,
      questionCount: data.totalQuestions,
      timePerQuestion: data.timePerQuestion,
    });
    setScore(data.yourScore);
    setChatMessages([]);
    setSelectedTopicId(null);

    const totalQuestions = data.totalQuestions;
    const currentIndex = data.currentQuestionIndex;

    // Match already complete
    if (currentIndex >= totalQuestions || data.currentQuestion == null) {
      setPhaseAndRef('result');
      return;
    }

    // Already answered current question — lock in, wait for opponent/advance
    if (data.answeredCurrentQuestion) {
      answeredRef.current = currentIndex;
      setSelectedKey(null);
      setQuestion(data.currentQuestion);
      setQuestionIndex(currentIndex);
      setTotalQuestions(totalQuestions);
      setTimeLimit(data.timePerQuestion);
      setTimeLeft(data.secondsLeft);
      questionStartedAtRef.current = Date.now() - (data.timePerQuestion - data.secondsLeft) * 1000;
      setPhaseAndRef('battle');
      return;
    }

    // Haven't answered — resume playing
    answeredRef.current = null;
    setFeedback(null);
    setOpponentAnswered(false);
    setQuestion(data.currentQuestion);
    setQuestionIndex(currentIndex);
    setTotalQuestions(totalQuestions);
    setTimeLimit(data.timePerQuestion);
    setTimeLeft(data.secondsLeft);
    questionStartedAtRef.current = Date.now() - (data.timePerQuestion - data.secondsLeft) * 1000;
    setPhaseAndRef('battle');
  }, [recoveryData]);

  const handleExit = useCallback(() => {
    void leaveQueue();
    if (matchRef.current) void leaveMatch(matchRef.current.id);
    recoveryAppliedRef.current = false;
    setRecoveryData(null);
    navigate('/arena', { replace: true });
  }, [leaveQueue, leaveMatch, navigate]);

  useEffect(() => {
    return () => {
      const finalPhase = phaseRef.current;
      if (finalPhase === 'queue') void leaveQueue();
      if (matchRef.current && (finalPhase === 'battle' || finalPhase === 'result' || finalPhase === 'found')) {
        void leaveMatch(matchRef.current.id);
      }
    };
  }, [leaveQueue, leaveMatch]);

  // Match Found → Countdown → Get Ready → Battle
  useEffect(() => {
    if (phase !== 'found') return;

    // Play sound on first enter
    playMatchFoundSound();

    // Stage 1: "MATCH FOUND" display for 1200ms
    const t1 = window.setTimeout(() => {
      setFoundStage('countdown');
      setCountdownNum(3);
    }, 1200);

    return () => window.clearTimeout(t1);
  }, [phase]);

  // Countdown 3 → 2 → 1
  useEffect(() => {
    if (phase !== 'found' || foundStage !== 'countdown') return;

    if (countdownNum <= 0) {
      setFoundStage('get-ready');
      return;
    }

    const t = window.setTimeout(() => {
      setCountdownNum(prev => prev - 1);
    }, 800);

    return () => window.clearTimeout(t);
  }, [phase, foundStage, countdownNum]);

  // Replay buffered question when countdown finishes (server sent NextQuestion immediately)
  useEffect(() => {
    if (phase !== 'found' || foundStage !== 'get-ready') return;
    const pending = pendingQuestionRef.current;
    if (!pending) return;
    pendingQuestionRef.current = null;

    // Small delay for "GET READY!" text to be visible
    const t = window.setTimeout(() => {
      matchRef.current = matchRef.current ?? { id: pending.matchId, opponent: { userId: 0, username: '', rating: 0 }, questionCount: pending.totalQuestions, timePerQuestion: pending.timePerQuestion };
      setQuestion(pending.question);
      setQuestionIndex(pending.questionIndex);
      setTotalQuestions(pending.totalQuestions);
      setTimeLimit(pending.timePerQuestion);
      const elapsedSinceFound = matchFoundAtRef.current > 0 ? (Date.now() - matchFoundAtRef.current) / 1000 : 0;
      const adjustedTimeLeft = Math.max(1, pending.timePerQuestion - Math.floor(elapsedSinceFound));
      setTimeLeft(adjustedTimeLeft);
      answeredRef.current = null;
      setSelectedKey(null);
      setFeedback(null);
      setOpponentAnswered(false);
      questionStartedAtRef.current = Date.now();
      setPhaseAndRef('battle');
    }, 600);

    return () => window.clearTimeout(t);
  }, [phase, foundStage]);

  useEffect(() => {
    matchRef.current = match;
  }, [match]);

  useEffect(() => {
    chatMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // Question timer
  useEffect(() => {
    if (phase !== 'battle' || !question) return;
    questionStartedAtRef.current = Date.now();
    setTimeLeft(timeLimit);

    const timerId = window.setInterval(() => {
      const elapsedMs = Date.now() - questionStartedAtRef.current;
      const remaining = Math.max(0, Math.ceil((timeLimit * 1000 - elapsedMs) / 1000));
      setTimeLeft(remaining);

      if (remaining <= 0) {
        window.clearInterval(timerId);
        if (matchRef.current && answeredRef.current !== questionIndex) {
          answeredRef.current = questionIndex;
          void submitAnswer(matchRef.current.id, questionIndex, null, 0, timeLimit);
          setSelectedKey(null);
        }
      }
    }, 200);

    return () => window.clearInterval(timerId);
  }, [phase, question, questionIndex, timeLimit, submitAnswer]);

  // Result reveal: show "MATCH COMPLETE" overlay for 1500ms, then reveal
  useEffect(() => {
    if (phase !== 'result' || resultRevealed) return;
    const t = window.setTimeout(() => setResultRevealed(true), 1500);
    return () => window.clearTimeout(t);
  }, [phase, resultRevealed]);

  const handleSelect = useCallback(async (optionKey: string) => {
    const activeMatch = matchRef.current;
    if (!activeMatch || !question || answeredRef.current !== null) return;

    const limit = activeMatch.timePerQuestion;
    const elapsedMs = Date.now() - questionStartedAtRef.current;
    const secondsLeft = Math.max(1, Math.min(limit, Math.ceil((limit * 1000 - elapsedMs) / 1000)));
    const timeSpent = Math.max(0, limit - secondsLeft);

    answeredRef.current = questionIndex;
    setSelectedKey(optionKey);
    try {
      await submitAnswer(activeMatch.id, questionIndex, optionKey, secondsLeft, timeSpent);
    } catch {
      answeredRef.current = null;
      setSelectedKey(null);
    }
  }, [question, questionIndex, submitAnswer]);

  const handleRematch = useCallback(async () => {
    if (!match) return;
    setRematchState('requested-me');
    await requestRematch(match.id);
  }, [match, requestRematch]);

  const handleSendChat = useCallback(async (message: string) => {
    const activeMatch = matchRef.current;
    if (!activeMatch || isOpponentLeft) return;
    await sendQuickChat(activeMatch.id, message);
  }, [sendQuickChat, isOpponentLeft]);

  const handleSendChatInput = useCallback(async () => {
    if (!chatInput.trim() || isOpponentLeft) return;
    await handleSendChat(chatInput.trim());
    setChatInput('');
  }, [chatInput, handleSendChat, isOpponentLeft]);

  const handleSelectTopic = useCallback(async (topicId: number) => {
    setSelectedTopicId(topicId);
    setPhaseAndRef('queue');
    void joinQueue(topicId);
  }, [joinQueue]);

  const topicIconMap: Record<string, typeof Calculator> = {
    math: Calculator, maths: Calculator, 'toan': Calculator, 'toan hoc': Calculator,
    code: Code, coding: Code, programming: Code, 'lap trinh': Code, react: Code,
    science: Atom, 'khoa hoc': Atom, physics: Atom, 'vat ly': Atom, chemistry: Atom, 'hoa': Atom,
    english: Globe, 'english language': Globe, 'tieng anh': Globe, anh: Globe,
    history: History, 'lich su': History,
    biology: Leaf, 'sinh hoc': Leaf,
    art: Palette, 'nghe thuat': Palette, music: Music, 'am nhac': Palette,
    sport: Dumbbell, 'the thao': Dumbbell, fitness: Dumbbell,
  };

  const getTopicIcon = (name: string, iconUrl?: string | null) => {
    const lower = (iconUrl || name).toLowerCase();
    for (const [key, Icon] of Object.entries(topicIconMap)) {
      if (lower.includes(key)) return Icon;
    }
    return Sparkles;
  };

  const topicFilters = [
    { key: 'all', label: 'All', emoji: '🔥' },
    { key: 'math', label: 'Math', emoji: '📐' },
    { key: 'code', label: 'Code', emoji: '💻' },
    { key: 'english', label: 'English', emoji: '🇬🇧' },
    { key: 'science', label: 'Science', emoji: '🧪' },
  ];

  const filteredTopics = useMemo(() => {
    let result = topics;
    if (topicFilter !== 'all') {
      result = result.filter(t => {
        const lower = (t.name + ' ' + (t.description || '') + ' ' + (t.iconUrl || '')).toLowerCase();
        return lower.includes(topicFilter);
      });
    }
    if (topicSearch.trim()) {
      const q = topicSearch.toLowerCase();
      result = result.filter(t => {
        const lower = (t.name + ' ' + (t.description || '') + ' ' + (t.iconUrl || '')).toLowerCase();
        return lower.includes(q);
      });
    }
    return result;
  }, [topics, topicFilter, topicSearch]);

  const timerPercent = Math.max(0, Math.min(100, (timeLeft / Math.max(1, timeLimit)) * 100));
  const timerDashOffset = 176 - (176 * timerPercent) / 100;

  const opponentInitials = useMemo(() => (match ? getInitials(match.opponent.username) : '?'), [match]);
  const ownInitials = useMemo(() => (profile ? getInitials(profile.username) : 'Y'), [profile]);

  const renderAvatar = (initials: string, avatarUrl?: string | null, className = '') => (
    <div className={`${styles.avatar} ${className}`}>
      {avatarUrl ? <img src={avatarUrl} alt="" /> : <span>{initials}</span>}
    </div>
  );

  // ── Screens ──────────────────────────────────────────────────────────
  const renderQueueScreen = () => (
    <main className={styles.stage}>
      <div className={styles.queueCard}>
        <p className={styles.kicker}>Searching for opponent</p>

        {renderAvatar(ownInitials, profile?.avatarUrl, styles.queueAvatar)}
        <p className={styles.queueName}>{profile?.username ?? 'You'}</p>

        {isConnected ? (
          <div className={styles.radar}>
            <span />
            <span />
            <span />
          </div>
        ) : (
          <p className={styles.muted}>Connecting…</p>
        )}

        <div className={styles.queueMeta}>
          <div><span>Rating</span><strong>{profile?.rating ?? '—'}</strong></div>
          <div><span>League</span><strong>{profile?.league ?? '—'}</strong></div>
          <div><span>Rank</span><strong>#{profile?.rank ?? '—'}</strong></div>
        </div>
        <p className={styles.muted}>
          1v1 · 7 questions · 15s each. Matching expands to {`±40 → ±80 → ±150`} as you wait.
        </p>
        <button type="button" className={styles.ghostButton} onClick={() => void leaveQueue().then(handleExit)}>
          Cancel
        </button>
      </div>
    </main>
  );

  const renderFoundScreen = () => {
    if (!match) return renderQueueScreen();

    // "MATCH FOUND" stage
    if (foundStage === 'match-found') {
      return (
        <div className={styles.matchFoundOverlay}>
          <div className={styles.matchFoundRadial} />
          <div className={styles.matchFoundContent}>
            <p className={styles.matchFoundLabel}>MATCH FOUND</p>
            <div className={styles.matchFoundPlayers}>
              <div className={`${styles.matchFoundPlayer} ${styles.matchFoundPlayerSelf}`}>
                {renderAvatar(ownInitials, profile?.avatarUrl, `${styles.avatar} ${styles.matchFoundPlayerAvatar}`)}
                <span className={styles.matchFoundPlayerName}>{profile?.username ?? 'You'}</span>
                <span className={styles.matchFoundPlayerRating}>{profile?.rating ?? 0}</span>
              </div>
              <div className={styles.matchFoundVs}>VS</div>
              <div className={`${styles.matchFoundPlayer} ${styles.matchFoundPlayerOpp}`}>
                {renderAvatar(opponentInitials, match.opponent.avatarUrl, `${styles.avatar} ${styles.matchFoundPlayerAvatar}`)}
                <span className={styles.matchFoundPlayerName}>{match.opponent.username}</span>
                <span className={styles.matchFoundPlayerRating}>{match.opponent.rating}</span>
              </div>
            </div>
            <p className={styles.matchFoundInfo}>
              {match.questionCount} questions · {match.timePerQuestion}s each · Accuracy wins
            </p>
          </div>
        </div>
      );
    }

    // "3… 2… 1…" countdown
    if (foundStage === 'countdown') {
      return (
        <div className={styles.matchFoundOverlay}>
          <div className={styles.matchFoundRadial} />
          <div className={styles.matchFoundContent}>
            {countdownNum > 0 ? (
              <div key={countdownNum} className={styles.countdownNumber}>{countdownNum}</div>
            ) : (
              <div className={styles.getReadyText}>GET READY!</div>
            )}
          </div>
        </div>
      );
    }

    // "GET READY!" stage — wait for server's NextQuestion
    return (
      <div className={styles.matchFoundOverlay}>
        <div className={styles.matchFoundRadial} />
        <div className={styles.matchFoundContent}>
          <div className={styles.getReadyText}>GET READY!</div>
        </div>
      </div>
    );
  };

  const renderBattleScreen = () => {
    if (!question || !match) return renderQueueScreen();

    const disabled = answeredRef.current !== null || timeLeft <= 0;

    return (
      <>
        <header className={styles.battleHeader}>
          <div className={styles.brandCluster}>
            <strong>QuizArena</strong>
            <span />
            <p>Q{questionIndex + 1} / {totalQuestions}</p>
          </div>

          <div className={styles.timerWrap} aria-label={`${timeLeft} seconds left`}>
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <circle cx="32" cy="32" r="28" />
              <circle
                cx="32"
                cy="32"
                r="28"
                style={{ strokeDashoffset: timerDashOffset }}
                className={timeLeft <= 5 ? styles.timerDanger : undefined}
              />
            </svg>
            <span>{timeLeft}</span>
          </div>

          <div className={styles.scoreCluster}>
            <small>Score</small>
            <strong>{formatScore(score)}</strong>
          </div>
        </header>

        <header className={styles.versusStrip}>
          <div className={styles.vsChip}>
            {renderAvatar(ownInitials, profile?.avatarUrl, styles.miniAvatar)}
            <span>{profile?.username ?? 'You'}</span>
            <em>{profile?.rating ?? 0}</em>
          </div>
          <div className={styles.stripStatus}>
            {feedback && <span className={feedback.isCorrect ? styles.stripCorrect : styles.stripWrong}>
              {feedback.isCorrect ? `✓ CORRECT +${feedback.gained}` : 'WRONG'}
            </span>}
            {opponentAnswered && !feedback && <span className={styles.stripOpponent}>Opponent answered</span>}
          </div>
          <div className={`${styles.vsChip} ${styles.vsChipOpponent}`}>
            {renderAvatar(opponentInitials, match.opponent.avatarUrl, styles.miniAvatar)}
            <span>{match.opponent.username}</span>
            <em>{match.opponent.rating}</em>
          </div>
        </header>

        <main className={styles.questionLayout}>
          <section className={styles.questionCard}>
            {question.imageUrl && (
              <div className={styles.questionImage}>
                <img src={question.imageUrl} alt="" />
              </div>
            )}
            <div className={styles.questionBody}>
              <span className={styles.difficultyBadge}>{getDifficultyLabel(question.difficulty)}</span>
              <h1>{question.questionText}</h1>
            </div>
          </section>

          <section className={styles.answerGrid}>
            {question.options.slice(0, 4).map(option => {
              const selected = selectedKey === option.key;
              return (
                <button
                  type="button"
                  key={option.id}
                  className={`${styles.answerCard} ${selected ? styles.answerSelected : ''}`}
                  onClick={() => void handleSelect(option.key)}
                  disabled={disabled}
                >
                  <span className={styles.answerKey}>{option.key}</span>
                  <span className={styles.answerText}>{option.text}</span>
                  {selected && <span className={styles.answerCheck}>✓</span>}
                </button>
              );
            })}
          </section>

          <section className={styles.statusRow}>
            {feedback && (
              <div className={`${styles.feedbackBubble} ${feedback.isCorrect ? styles.feedbackCorrect : styles.feedbackWrong}`}>
                {feedback.isCorrect ? (
                  <>
                    <span className={styles.feedbackIcon}>✓</span>
                    <strong>CORRECT</strong>
                    <em>+{feedback.gained}</em>
                    {feedback.streak >= 2 && <small>🔥 {feedback.streak} STREAK</small>}
                  </>
                ) : (
                  <>
                    <span className={styles.feedbackIcon}>✗</span>
                    <strong>WRONG</strong>
                    <em>+0</em>
                  </>
                )}
              </div>
            )}
            {!feedback && disabled && timeLeft <= 0 && <p className={styles.muted}>Time expired…</p>}
            {!feedback && answeredRef.current === questionIndex && timeLeft > 0 && (
              <p className={styles.muted}>Locked in — waiting for opponent…</p>
            )}
          </section>
        </main>
      </>
    );
  };

  const renderChatBar = () => (
    <section className={styles.chatBar}>
      <div className={styles.chatMessages}>
        {chatMessages.slice(-1).map((message, index) => (
          <span key={index} className={styles.chatMessage}>
            <strong>{message.username}:</strong> {message.message}
          </span>
        ))}
      </div>
      <div className={styles.chatPresets}>
        {QUICK_CHAT_PRESETS.map(preset => (
          <button type="button" key={preset} onClick={() => void handleSendChat(preset)}>{preset}</button>
        ))}
      </div>
    </section>
  );

  const renderResultScreen = () => {
    if (!result || !match) return renderQueueScreen();

    const winLabel = result.draw ? 'DRAW' : result.won ? 'VICTORY' : 'DEFEAT';
    const winClass = result.draw ? styles.resultDraw : result.won ? styles.resultWin : styles.resultLose;
    const winSubLabel = result.draw ? 'Evenly matched!' : result.won ? 'You Won!' : 'Better luck next time';
    const yourAccPercent = result.yourAccuracy <= 1 ? result.yourAccuracy * 100 : result.yourAccuracy;
    const oppAccPercent = result.opponentAccuracy <= 1 ? result.opponentAccuracy * 100 : result.opponentAccuracy;
    const yourIsWinner = result.won && !result.draw;
    const oppIsWinner = !result.won && !result.draw;

    return (
      <main className={`${styles.resultStage} ${winClass}`}>
        {/* ── Hero Banner ── */}
        <section className={styles.outcomeBanner}>
          {result.won && <div className={styles.victoryGlow} />}
          <p className={styles.kicker}>Match Complete</p>
          <h1 className={styles.outcomeTitle}>{winLabel}</h1>
          <p className={styles.outcomeSubLabel}>{winSubLabel}</p>
        </section>

        <div className={styles.resultLayout}>
          {/* ── Main Panel ── */}
          <div className={styles.resultMain}>

            {/* ── Player vs Player ── */}
            <section className={styles.playerCompare}>
              {/* YOU */}
              <div className={`${styles.playerCard} ${yourIsWinner ? styles.playerWinner : oppIsWinner ? styles.playerLoser : ''}`}>
                {yourIsWinner && <span className={styles.winnerBadge}>WINNER</span>}
                <div className={`${styles.resultAvatarWrap} ${yourIsWinner ? styles.avatarWinnerGlow : ''}`}>
                  {renderAvatar(ownInitials, profile?.avatarUrl, styles.resultAvatar)}
                </div>
                <span className={styles.playerYouLabel}>YOU</span>
                <span className={styles.playerName}>{profile?.username ?? 'You'}</span>
                <strong className={styles.playerScore}>{formatScore(result.yourScore)}</strong>
                <div className={styles.playerAccRow}>
                  <div className={styles.accBarTrack}>
                    <div className={styles.accBarFillYou} style={{ width: `${Math.round(yourAccPercent)}%` }} />
                  </div>
                  <span className={styles.playerAcc}>{formatAccuracy(yourAccPercent)}</span>
                </div>
              </div>

              {/* VS Divider */}
              <div className={styles.vsDivider}>
                <div className={styles.vsDividerLine} />
                <div className={styles.vsIconWrap}>
                  <Swords className={styles.vsIconSvg} />
                </div>
                <div className={styles.vsDividerLine} />
              </div>

              {/* OPPONENT */}
              <div className={`${styles.playerCard} ${oppIsWinner ? styles.playerWinner : yourIsWinner ? styles.playerLoser : ''}`}>
                {oppIsWinner && <span className={styles.winnerBadge}>WINNER</span>}
                <div className={`${styles.resultAvatarWrap} ${oppIsWinner ? styles.avatarWinnerGlow : ''}`}>
                  {renderAvatar(opponentInitials, match.opponent.avatarUrl, styles.resultAvatar)}
                </div>
                <span className={`${styles.playerYouLabel} ${isOpponentLeft ? styles.playerLeftLabel : ''}`}>
                  {isOpponentLeft ? 'LEFT' : 'OPP'}
                </span>
                <span className={styles.playerName}>{match.opponent.username}</span>
                <strong className={styles.playerScore}>{formatScore(result.opponentScore)}</strong>
                <div className={styles.playerAccRow}>
                  <div className={styles.accBarTrack}>
                    <div className={styles.accBarFillOpp} style={{ width: `${Math.round(oppAccPercent)}%` }} />
                  </div>
                  <span className={styles.playerAcc}>{formatAccuracy(oppAccPercent)}</span>
                </div>
              </div>
            </section>

            {/* ── Rating Change Hero ── */}
            <section className={`${styles.ratingHero} ${result.ratingDelta >= 0 ? styles.ratingHeroPos : styles.ratingHeroNeg}`}>
              <div className={styles.ratingHeroLeft}>
                <div className={`${styles.chipIconWrap} ${result.ratingDelta >= 0 ? styles.chipIconWrapGold : styles.chipIconWrapRed}`}>
                  <Trophy className={styles.chipIconSvg} />
                </div>
                <div>
                  <small>Rating</small>
                  <div className={styles.ratingFlow}>
                    <span className={styles.ratingBefore}>{result.ratingBefore}</span>
                    <span className={styles.ratingArrow}>→</span>
                    <span className={styles.ratingAfter}>{result.ratingAfter}</span>
                  </div>
                </div>
              </div>
              <span className={`${styles.ratingDeltaBadge} ${result.ratingDelta >= 0 ? styles.deltaPositive : styles.deltaNegative}`}>
                {result.ratingDelta >= 0 ? '+' : ''}{result.ratingDelta}
              </span>
            </section>

            {/* ── XP / Streaks ── */}
            <section className={styles.statChips}>
              <div className={styles.statChip}>
                <div className={`${styles.chipIconWrap} ${styles.chipIconWrapAmber}`}>
                  <Zap className={styles.chipIconSvg} />
                </div>
                <div>
                  <small>XP Earned</small>
                  <strong className={styles.xpValue}>+{result.xpGained}</strong>
                </div>
              </div>
              <div className={styles.statChip}>
                <div className={`${styles.chipIconWrap} ${styles.chipIconWrapOrange}`}>
                  <Flame className={styles.chipIconSvg} />
                </div>
                <div>
                  <small>Best Streak</small>
                  <strong>{result.bestStreak}</strong>
                </div>
              </div>
              <div className={styles.statChip}>
                <div className={`${styles.chipIconWrap} ${styles.chipIconWrapBlue}`}>
                  <Swords className={styles.chipIconSvg} />
                </div>
                <div>
                  <small>Battle Streak</small>
                  <strong>{result.battleStreak}</strong>
                </div>
              </div>
              <div className={styles.statChip}>
                <div className={`${styles.chipIconWrap} ${styles.chipIconWrapGreen}`}>
                  <GraduationCap className={styles.chipIconSvg} />
                </div>
                <div>
                  <small>Learning Streak</small>
                  <strong>{result.learningStreak}</strong>
                </div>
              </div>
            </section>

            {/* ── Opponent Left Notice ── */}
            {isOpponentLeft && (
              <div className={styles.opponentLeaveNotice}>
                <UserX className={styles.leaveNoticeIcon} />
                <span>Opponent has left the match</span>
              </div>
            )}

            {/* ── Rematch Banner ── */}
            {rematchState === 'opponent-wants' && !isOpponentLeft && (
              <button type="button" className={styles.acceptRematch} onClick={() => void handleRematch()}>
                🎮 Opponent wants a rematch — Tap to accept
              </button>
            )}

            {/* ── Actions ── */}
            <section className={styles.resultActions}>
              <button
                type="button"
                className={`${styles.primaryButton} ${styles.rematchBtn}`}
                onClick={() => void handleRematch()}
                disabled={rematchState === 'requested-me' || isOpponentLeft}
              >
                <RotateCcw className={styles.btnIcon} />
                {isOpponentLeft
                  ? 'Opponent Left'
                  : rematchState === 'requested-me'
                  ? 'Waiting…'
                  : rematchState === 'opponent-wants'
                  ? 'Accept Rematch'
                  : 'Rematch'}
              </button>
              <button type="button" className={`${styles.secondaryButton} ${styles.reviewBtn}`} onClick={() => setPhase('review')}>
                <BookOpen className={styles.btnIcon} />
                Review Mistakes
              </button>
              <button type="button" className={`${styles.ghostButton} ${styles.exitBtn}`} onClick={handleExit}>
                <LogOut className={styles.btnIcon} />
                Exit
              </button>
            </section>

            {profile && (
              <p className={styles.leagueLine}>
                {profile.league} League · Rank #{profile.rank}
              </p>
            )}
          </div>

          {/* ── Chat Panel ── */}
          <aside className={styles.chatPanel}>
            <div className={styles.chatPanelHeader}>
              <MessageSquare className={styles.chatHeaderIcon} />
              <span>Quick Chat</span>
              {isOpponentLeft
                ? <span className={styles.opponentStatus}>● Offline</span>
                : <span className={styles.opponentOnline}>● Online</span>}
            </div>

            <div className={styles.chatPanelMessages}>
              {chatMessages.length === 0 && (
                <p className={styles.chatEmpty}>Send a message to your opponent</p>
              )}
              {chatMessages.map((message, index) => (
                <div
                  key={index}
                  className={`${styles.chatPanelMsg} ${message.username === 'System' ? styles.systemMessage : message.username === (profile?.username ?? '') ? styles.chatMsgSelf : styles.chatMsgOpponent}`}
                >
                  {message.username !== 'System' && (
                    <strong>{message.username === (profile?.username ?? '') ? 'You' : message.username}</strong>
                  )}
                  <span>{message.message}</span>
                </div>
              ))}
              <div ref={chatMessagesEndRef} />
            </div>

            <div className={styles.chatPresetChips}>
              {QUICK_CHAT_PRESETS.slice(0, 4).map(preset => (
                <button
                  type="button"
                  key={preset}
                  className={styles.chatPresetBtn}
                  onClick={() => void handleSendChat(preset)}
                  disabled={isOpponentLeft}
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className={styles.chatEmotes}>
              {['🔥', '🤡', '👏', '😭', '💩'].map(emote => (
                <button
                  type="button"
                  key={emote}
                  className={styles.emoteBtn}
                  onClick={() => void handleSendChat(emote)}
                  disabled={isOpponentLeft}
                >
                  {emote}
                </button>
              ))}
            </div>

            <div className={styles.chatInputArea}>
              <input
                type="text"
                className={styles.chatInput}
                placeholder={isOpponentLeft ? 'Opponent has left the match' : 'Quick message…'}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') void handleSendChatInput(); }}
                disabled={isOpponentLeft}
                maxLength={100}
              />
              <button
                type="button"
                className={styles.chatSendBtn}
                onClick={() => void handleSendChatInput()}
                disabled={isOpponentLeft || !chatInput.trim()}
              >
                <Send className={styles.sendBtnIcon} />
              </button>
            </div>
          </aside>
        </div>
      </main>
    );
  };

  const renderReviewScreen = () => {
    if (!result) return renderQueueScreen();

    return (
      <main className={styles.reviewStage}>
        <header className={styles.reviewHeader}>
          <button type="button" className={styles.ghostButton} onClick={() => setPhase('result')}>
            ← Results
          </button>
          <div>
            <p className={styles.kicker}>Answer Review</p>
            <h1 className={styles.title}>Learn From Your Mistakes</h1>
          </div>
        </header>

        <div className={styles.reviewList}>
          {result.review.map((answer, index) => (
            <article key={`${answer.questionId}-${index}`} className={styles.reviewCard}>
              <div className={styles.reviewCardTop}>
                <span>Question {index + 1}</span>
                <strong className={answer.isCorrect ? styles.correctText : styles.wrongText}>
                  {answer.isCorrect ? 'Correct' : 'Missed'}
                </strong>
              </div>
              <h2>{answer.questionText}</h2>
              <div className={styles.reviewOptions}>
                {answer.allOptions.map(option => {
                  const isChosen = option.key === answer.chosenOptionKey;
                  const isCorrect = option.key === answer.correctOptionKey;
                  return (
                    <div
                      key={option.id}
                      className={`${styles.reviewOption} ${isCorrect ? styles.reviewOptionCorrect : ''} ${isChosen && !isCorrect ? styles.reviewOptionWrong : ''}`}
                    >
                      <span>{option.key}</span>
                      <p>{option.text}</p>
                    </div>
                  );
                })}
              </div>
              {answer.explanationText && <p className={styles.explanation}>{answer.explanationText}</p>}
              <small>Answered in {answer.timeSpent}s</small>
            </article>
          ))}
        </div>
        <div className={styles.reviewFooter}>
          <button type="button" className={styles.primaryButton} onClick={() => void handleRematch()}>
            Rematch
          </button>
          <button type="button" className={styles.ghostButton} onClick={handleExit}>Exit to Arena</button>
        </div>
      </main>
    );
  };

  const renderErrorScreen = () => (
    <main className={styles.stage}>
      <div className={styles.queueCard}>
        <p className={styles.kicker}>Quick Match</p>
        <h1 className={styles.title}>{error || 'Something went wrong.'}</h1>
        <button type="button" className={styles.primaryButton} onClick={handleExit}>Back to Arena</button>
      </div>
    </main>
  );

  const renderLoadingScreen = () => (
    <main className={styles.stage}>
      <div className={styles.queueCard}>
        <div className={styles.loader} />
        <p className={styles.muted}>Entering Quick Match…</p>
      </div>
    </main>
  );

  const renderTopicSelectScreen = () => {
    return (
      <main className="relative z-10 w-full min-h-full flex flex-col overflow-y-auto">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex flex-col items-center">
          {/* Header */}
          <header className="text-center mb-10">
            <h1 className="font-accent text-3xl sm:text-4xl lg:text-5xl text-white mb-3 tracking-wide">
              <span className="text-primary mr-2">⚡</span>
              QUICK MATCH ARENA
              <span className="text-primary ml-2">⚡</span>
            </h1>
            <p className="text-text-muted text-sm sm:text-base max-w-lg mx-auto leading-relaxed">
              Select a topic to find an instant opponent and climb the leaderboard.
            </p>
          </header>

          {/* Search & Filter Bar */}
          <div className="w-full max-w-3xl mb-8">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input
                  type="text"
                  placeholder="Search topic (e.g., Math, React, English)..."
                  value={topicSearch}
                  onChange={e => setTopicSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-surface-card border border-outline-variant/30 rounded-lg text-sm text-text-primary placeholder:text-text-muted/50 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20 transition-all"
                />
              </div>
              {/* Filter Chips */}
              <div className="flex gap-2 flex-wrap justify-center sm:justify-start">
                {topicFilters.map(f => (
                  <button
                    type="button"
                    key={f.key}
                    onClick={() => setTopicFilter(f.key)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all whitespace-nowrap ${
                      topicFilter === f.key
                        ? 'bg-primary/15 border-primary/40 text-primary'
                        : 'bg-surface-card border-outline-variant/20 text-text-muted hover:border-outline-variant/40 hover:text-text-secondary'
                    }`}
                  >
                    <span className="mr-1">{f.emoji}</span>
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Topic Grid */}
          {topicsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 w-full max-w-4xl">
              {[1, 2, 3].map(i => (
                <div key={i} className="bg-surface-card border border-outline-variant/20 rounded-xl p-5 animate-pulse">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-11 h-11 rounded-lg bg-surface-container" />
                    <div className="flex-1">
                      <div className="h-4 bg-surface-container rounded w-2/3 mb-2" />
                      <div className="h-3 bg-surface-container rounded w-1/2" />
                    </div>
                  </div>
                  <div className="h-3 bg-surface-container rounded w-full mb-2" />
                  <div className="h-3 bg-surface-container rounded w-4/5 mb-5" />
                  <div className="h-9 bg-surface-container rounded-lg w-full" />
                </div>
              ))}
            </div>
          ) : topics.length === 0 ? (
            <div className="text-center py-16 px-6">
              <div className="w-16 h-16 rounded-full bg-surface-card border border-outline-variant/20 flex items-center justify-center mx-auto mb-4">
                <Search className="w-7 h-7 text-text-muted" />
              </div>
              <p className="text-text-primary font-semibold text-base mb-1">No topics available</p>
              <p className="text-text-muted text-sm">There are no Quick Match topics available right now.</p>
            </div>
          ) : filteredTopics.length === 0 ? (
            <div className="text-center py-16 px-6">
              <div className="w-16 h-16 rounded-full bg-surface-card border border-outline-variant/20 flex items-center justify-center mx-auto mb-4">
                <Search className="w-7 h-7 text-text-muted" />
              </div>
              <p className="text-text-primary font-semibold text-base mb-1">No matching topics</p>
              <p className="text-text-muted text-sm">Try a different search or filter.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 w-full max-w-4xl">
              {filteredTopics.map(topic => {
                const Icon = getTopicIcon(topic.name, topic.iconUrl);
                return (
                  <button
                    type="button"
                    key={topic.id}
                    onClick={() => void handleSelectTopic(topic.id)}
                    disabled={selectedTopicId !== null}
                    className="group relative bg-surface-card border border-outline-variant/20 rounded-xl p-5 text-left transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-[0_8px_30px_rgba(255,77,61,0.08)] disabled:opacity-50 disabled:cursor-default disabled:hover:translate-y-0 disabled:hover:border-outline-variant/20 disabled:hover:shadow-none focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
                  >
                    {/* Icon + Title Row */}
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-11 h-11 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center flex-shrink-0">
                        <Icon className="w-5 h-5 text-emerald-400" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-text-primary font-semibold text-sm truncate">{topic.name}</h2>
                        {topic.description && (
                          <p className="text-text-muted text-xs mt-0.5 line-clamp-1">{topic.description}</p>
                        )}
                      </div>
                    </div>

                    {/* Description */}
                    {topic.description && (
                      <p className="text-text-muted text-xs leading-relaxed mb-4 line-clamp-2">
                        {topic.description}
                      </p>
                    )}

                    {/* CTA Button */}
                    <div className="flex items-center justify-between mt-auto">
                      <div className="flex items-center gap-1.5 text-xs text-emerald-400/70">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        <span>Ready</span>
                      </div>
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 border border-primary/25 rounded-lg text-primary text-xs font-semibold group-hover:bg-primary/20 group-hover:border-primary/40 transition-all">
                        <Swords className="w-3.5 h-3.5" />
                        Challenge
                        <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Footer Stats */}
          {profile && (
            <div className="w-full max-w-4xl mt-10 pt-6 border-t border-outline-variant/15">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-text-muted">
                <div className="flex items-center gap-4 flex-wrap justify-center">
                  <span className="flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-primary/15 flex items-center justify-center text-[10px] font-bold text-primary">
                      {profile.username.charAt(0).toUpperCase()}
                    </span>
                    {profile.username}
                  </span>
                  <span className="flex items-center gap-1">
                    <Trophy className="w-3.5 h-3.5 text-amber-400" />
                    {profile.league} ({profile.rating} LP)
                  </span>
                  {profile.battleStreak > 0 && (
                    <span className="flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5 text-orange-400" />
                      {profile.battleStreak} Win{profile.battleStreak > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleExit}
                  className="text-text-muted hover:text-text-secondary transition-colors"
                >
                  ← Back to Arena
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    );
  };

  const root = (
    <div className={styles.root}>
      <div className={styles.backdrop} />
      {phase === 'loading' && renderLoadingScreen()}
      {phase === 'topic-select' && renderTopicSelectScreen()}
      {phase === 'queue' && renderQueueScreen()}
      {phase === 'found' && renderFoundScreen()}
      {phase === 'battle' && renderBattleScreen()}
      {phase === 'result' && renderResultScreen()}
      {phase === 'review' && renderReviewScreen()}
      {phase === 'error' && renderErrorScreen()}

      {/* Result Reveal Overlay — brief "MATCH COMPLETE" before result */}
      {phase === 'result' && !resultRevealed && (
        <div className={styles.resultRevealOverlay}>
          <div className={styles.resultRevealContent}>
            <p className={styles.resultRevealLabel}>MATCH COMPLETE</p>
            <div className={styles.resultRevealIcon}>⚔</div>
            <p className={styles.resultRevealSubtext}>Calculating results…</p>
          </div>
        </div>
      )}
    </div>
  );

  return createPortal(root, document.body);
}
