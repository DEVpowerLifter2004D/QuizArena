import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { quizSetApi, type QuestionDto } from '../api/quizSetApi';
import {
  newStudyClientKey,
  trackStudySessionFinish,
  type StudyAnswerInput,
} from '../api/studySessionApi';

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

const typeLabel = (type: string | undefined): { label: string; icon: string } => {
  switch (type) {
    case 'TrueFalse':
      return { label: 'Đúng / Sai', icon: 'check' };
    case 'MultipleCorrect':
      return { label: 'Nhiều đáp án', icon: 'select_all' };
    case 'MultipleChoice':
    default:
      return { label: 'Trắc nghiệm', icon: 'quiz' };
  }
};

interface StudyMenuItem {
  key: string;
  icon: string;
  label: string;
  primary: boolean;
  to?: string;
}

const STUDY_MAIN: StudyMenuItem[] = [
  { key: 'learn', icon: 'menu_book', label: 'Học', primary: true },
  { key: 'cards', icon: 'style', label: 'Thẻ ghi nhớ', primary: true },
  { key: 'test', icon: 'fact_check', label: 'Kiểm tra', primary: true },
  { key: 'exam', icon: 'description', label: 'Đề thi', primary: true },
];

const STUDY_EXTRA: StudyMenuItem[] = [
  { key: 'stats', icon: 'bar_chart', label: 'Thống kê', primary: false },
];

interface PlaySettings {
  soundEnabled: boolean;
  autoNext: boolean;
  autoNextDelayMs: number;
}

interface AnswerRecord {
  chosenKeys: string[];
  isCorrect: boolean;
}

interface NavItemProps {
  label: string;
  state: 'upcoming' | 'current' | 'correct' | 'wrong';
  target: number;
  onJump: (target: number) => void;
}

const SETTINGS_KEY = 'quizarena.play.settings';

const DEFAULT_SETTINGS: PlaySettings = {
  soundEnabled: true,
  autoNext: true,
  autoNextDelayMs: 1800,
};

const AUTO_DELAY_CHOICES = [1500, 1800, 2500];

function loadSettings(): PlaySettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<PlaySettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

let audioCtx: AudioContext | null = null;

function playFeedbackSound(isCorrect: boolean) {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    audioCtx ??= new Ctor();
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    const ctx = audioCtx;
    const now = ctx.currentTime;
    const notes = isCorrect ? [523.25, 783.99] : [196.0, 155.56];
    notes.forEach((frequency, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + i * 0.09;
      osc.type = isCorrect ? 'sine' : 'sawtooth';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  } catch {
    audioCtx = null;
  }
}

function formatClock(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function resolveOptionIndex(key: string) {
  if (/^[1-9]$/.test(key)) return Number(key) - 1;
  const upper = key.toUpperCase();
  if (upper.length === 1 && upper >= 'A' && upper <= 'Z') return upper.charCodeAt(0) - 65;
  return -1;
}

const ElapsedClock = memo(function ElapsedClock() {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const timerId = window.setInterval(() => setSeconds(value => value + 1), 1000);
    return () => window.clearInterval(timerId);
  }, []);

  return (
    <span className="qp-clock" role="timer" aria-label="Thời gian đã dùng">
      <span className="material-symbols-outlined">timer</span>
      {formatClock(seconds)}
    </span>
  );
});

const NavItem = memo(function NavItem({ label, state, target, onJump }: NavItemProps) {
  return (
    <button
      type="button"
      className={`qp-nav-item qp-nav-item--${state}`}
      onClick={() => onJump(target)}
      aria-label={`Câu ${target + 1}`}
    >
      {label}
    </button>
  );
});

export default function QuizPlayPage() {
  const navigate = useNavigate();
  const { quizSetId } = useParams();

  const [originalQuestions, setOriginalQuestions] = useState<QuestionDto[]>([]);
  const [setTitle, setSetTitle] = useState('Bộ đề');
  const [categoryName, setCategoryName] = useState('Practice');
  const [difficultyLabel, setDifficultyLabel] = useState('Mixed');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [index, setIndex] = useState(0);
  const [records, setRecords] = useState<(AnswerRecord | null)[]>([]);
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [hintOpen, setHintOpen] = useState(false);
  const [showResults, setShowResults] = useState(false);

  const [studyOpen, setStudyOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [studyActive, setStudyActive] = useState('learn');
  const [settings, setSettings] = useState<PlaySettings>(loadSettings);

  const [masteredIds, setMasteredIds] = useState<Set<number>>(new Set());
  const [retryQueue, setRetryQueue] = useState<QuestionDto[]>([]);
  const [isRetrying, setIsRetrying] = useState(false);
  const [retryWrongCount, setRetryWrongCount] = useState(0);

  const mainRef = useRef<HTMLElement>(null);
  const recordsRef = useRef(records);
  const armedIndexRef = useRef<number | null>(null);

  // ── Analytics tracking (Phase 2A): fire-and-forget, never blocks the result UI ──
  // attemptsRef: questionId -> ordered chosen-key lists (first attempt + retries).
  const startedAtRef = useRef<string | null>(null);
  const clientKeyRef = useRef<string | null>(null);
  const trackSentRef = useRef(false);
  const attemptsRef = useRef(new Map<number, string[][]>());

  useEffect(() => {
    recordsRef.current = records;
  }, [records]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const setId = Number(quizSetId);
    if (!Number.isFinite(setId) || setId <= 0) {
      setLoading(false);
      setError('Bộ đề không hợp lệ.');
      return;
    }
    Promise.all([quizSetApi.getPracticeQuestions(setId), quizSetApi.getQuizSetDetail(setId).catch(() => null)])
      .then(([data, detail]) => {
        if (!active) return;
        const shuffled = data.length ? [...data].sort(() => Math.random() - 0.5) : [];
        setOriginalQuestions(shuffled);
        setRecords(shuffled.map(() => null));
        setMasteredIds(new Set());
        setRetryQueue([]);
        setIsRetrying(false);
        setRetryWrongCount(0);
        startedAtRef.current = new Date().toISOString();
        clientKeyRef.current = null;
        trackSentRef.current = false;
        attemptsRef.current = new Map();
        if (detail) {
          setSetTitle(detail.title || 'Bộ đề');
          setCategoryName(detail.categoryName || detail.category?.name || 'Practice');
          setDifficultyLabel(detail.difficultyLabel || 'Mixed');
        }
        setIndex(0);
      })
      .catch(err => {
        if (active) setError(err instanceof Error ? err.message : 'Không thể tải câu hỏi.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [quizSetId]);

  const questions = isRetrying ? retryQueue : originalQuestions;
  const total = originalQuestions.length;
  const currentTotal = questions.length;
  const question = questions[index];
  const actualIndex = isRetrying ? originalQuestions.findIndex(q => q.id === question?.id) : index;
  const record = isRetrying ? null : records[index];
  const submitted = record !== null;
  const awaitingContinue = submitted && record?.isCorrect === false;
  const isMulti = question?.questionType === 'MultipleCorrect';
  const isLast = index >= currentTotal - 1;
  const meta = useMemo(() => typeLabel(question?.questionType), [question?.questionType]);
  const options = useMemo(
    () =>
      (question?.options ?? [])
        .map((option, i) => ({ ...option, key: option.key || OPTION_KEYS[i] }))
        .filter(option => option.text.trim()),
    [question],
  );
  const correctKeySet = useMemo(
    () => new Set(options.filter(option => option.isCorrect).map(option => option.key)),
    [options],
  );
  const correctAnswerLabel = useMemo(() => [...correctKeySet].join(', ') || '--', [correctKeySet]);

  const masteredCount = masteredIds.size;
  const unmasteredCount = total - masteredCount;
  const isFullyMastered = masteredCount >= total && total > 0;

  const progressWidth = total > 0 ? ((index + (submitted ? 1 : 0)) / currentTotal) * 100 : 0;

  const updateSettings = useCallback((patch: Partial<PlaySettings>) => {
    setSettings(prev => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const [retryResult, setRetryResult] = useState<'correct' | 'wrong' | null>(null);

  const grade = useCallback(
    (chosenKeys: string[]) => {
      if (!question) return;

      if (isRetrying) {
        const chosenSet = new Set(chosenKeys);
        const isCorrect =
          chosenSet.size === correctKeySet.size &&
          [...chosenSet].every(key => correctKeySet.has(key));

        if (question.id) {
          const list = attemptsRef.current.get(question.id) ?? [];
          list.push(chosenKeys);
          attemptsRef.current.set(question.id, list);
        }
        if (isCorrect) {
          setRetryResult('correct');
          if (question.id) {
            setMasteredIds(prev => {
              const next = new Set(prev);
              next.add(question.id!);
              return next;
            });
          }
        } else {
          setRetryResult('wrong');
        }
        
        if (settings.soundEnabled) playFeedbackSound(isCorrect);
        return;
      }
      
      if (recordsRef.current[index]) return;
      if (question.id) {
        const list = attemptsRef.current.get(question.id) ?? [];
        list.push(chosenKeys);
        attemptsRef.current.set(question.id, list);
      }
      const chosenSet = new Set(chosenKeys);
      const isCorrect =
        chosenSet.size === correctKeySet.size &&
        [...chosenSet].every(key => correctKeySet.has(key));

      if (isCorrect) armedIndexRef.current = index;
      setRecords(prev => {
        if (prev[index]) return prev;
        const next = [...prev];
        next[index] = { chosenKeys, isCorrect };
        return next;
      });

      if (isCorrect && question.id) {
        setMasteredIds(prev => {
          const next = new Set(prev);
          next.add(question.id!);
          return next;
        });
      }

      if (settings.soundEnabled) playFeedbackSound(isCorrect);
    },
    [correctKeySet, index, question, settings.soundEnabled, isRetrying, correctKeySet],
  );

  // ── Analytics tracking (Phase 2A): exactly one POST when the session is fully
  // mastered (final result). Intermediate passes are not tracked — the attempts
  // buffer already holds the full first-attempt + retry history at that point.
  useEffect(() => {
    if (!showResults || !isFullyMastered || trackSentRef.current) return;
    const startedAt = startedAtRef.current;
    const setId = Number(quizSetId);
    if (!startedAt || !Number.isFinite(setId) || setId <= 0) return;
    if (!clientKeyRef.current) clientKeyRef.current = newStudyClientKey();
    const answers: StudyAnswerInput[] = [];
    attemptsRef.current.forEach((attempts, questionId) => {
      attempts.forEach((keys, i) => {
        answers.push({
          questionId,
          attemptNo: i + 1,
          chosenOptionKey: keys[0] ?? null,
          chosenOptionKeys: keys,
          timeSpentSeconds: null,
        });
      });
    });
    if (answers.length === 0) return;
    trackSentRef.current = true;
    trackStudySessionFinish({
      clientKey: clientKeyRef.current,
      mode: 'LEARN',
      quizSetId: setId,
      startedAt,
      answers,
    });
  }, [showResults, isFullyMastered, quizSetId]);

  const toggleOption = useCallback(
    (key: string) => {
      if (isRetrying) {
        if (retryResult) return;
        if (!isMulti) {
          grade([key]);
          return;
        }
        setPending(prev => {
          const next = new Set(prev);
          if (next.has(key)) next.delete(key);
          else next.add(key);
          return next;
        });
        return;
      }
      if (recordsRef.current[index]) return;
      if (!isMulti) {
        grade([key]);
        return;
      }
      setPending(prev => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      });
    },
    [grade, index, isMulti, isRetrying, retryResult],
  );

  const continueToNext = useCallback(() => {
    setHintOpen(false);
    setPending(new Set());
    setRetryResult(null);
    
    if (isRetrying) {
      if (isFullyMastered) {
        setShowResults(true);
      } else {
        const unmastered = originalQuestions.filter(q => q.id && !masteredIds.has(q.id));
        if (unmastered.length > 0) {
          setRetryQueue(unmastered);
          setIndex(0);
        } else {
          setShowResults(true);
        }
      }
      return;
    }
    
    if (index < currentTotal - 1) {
      setIndex(i => i + 1);
      mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      if (isFullyMastered) {
        setShowResults(true);
      } else {
        const unmastered = originalQuestions.filter(q => q.id && !masteredIds.has(q.id));
        if (unmastered.length > 0) {
          setRetryQueue(unmastered);
          setIsRetrying(true);
          setIndex(0);
        } else {
          setShowResults(true);
        }
      }
    }
  }, [index, currentTotal, isFullyMastered, originalQuestions, masteredIds, isRetrying]);

  const goNext = useCallback(() => {
    continueToNext();
  }, [continueToNext]);

  const handleRetryWrongContinue = useCallback(() => {
    setRetryResult(null);
    setPending(new Set());
    if (index < currentTotal - 1) {
      setIndex(i => i + 1);
      mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      if (isFullyMastered) {
        setShowResults(true);
      } else {
        const unmastered = originalQuestions.filter(q => q.id && !masteredIds.has(q.id));
        if (unmastered.length > 0) {
          setRetryQueue(unmastered);
          setIndex(0);
        } else {
          setShowResults(true);
        }
      }
    }
  }, [index, currentTotal, isFullyMastered, originalQuestions, masteredIds]);

  const jumpTo = useCallback((target: number) => {
    armedIndexRef.current = null;
    setHintOpen(false);
    setPending(new Set());
    setRetryResult(null);
    setIndex(target);
    mainRef.current?.scrollTo({ top: 0 });
  }, []);

  const restart = useCallback(() => {
    const shuffled = [...originalQuestions].sort(() => Math.random() - 0.5);
    setOriginalQuestions(shuffled);
    setRecords(shuffled.map(() => null));
    setMasteredIds(new Set());
    setRetryQueue([]);
    setIsRetrying(false);
    setRetryWrongCount(0);
    setRetryResult(null);
    armedIndexRef.current = null;
    setIndex(0);
    setPending(new Set());
    setHintOpen(false);
    setShowResults(false);
  }, [originalQuestions]);

  useEffect(() => {
    if (isRetrying || !submitted || !settings.autoNext || armedIndexRef.current !== index) return;

    const timerId = window.setTimeout(goNext, settings.autoNextDelayMs);
    return () => window.clearTimeout(timerId);
  }, [goNext, index, settings.autoNext, settings.autoNextDelayMs, submitted, isRetrying]);

  // Retry wrong → auto-advance after brief flash
  useEffect(() => {
    if (!isRetrying || retryResult !== 'wrong') return;
    const timer = window.setTimeout(() => {
      handleRetryWrongContinue();
    }, 800);
    return () => window.clearTimeout(timer);
  }, [isRetrying, retryResult, handleRetryWrongContinue]);

  const handleKey = useCallback(
    (event: KeyboardEvent) => {
      if (showResults || loading || !question) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }

      if (isRetrying) {
        if (retryResult) {
          const key = event.key;
          const isModifierOnly =
            key === 'Shift' || key === 'Control' || key === 'Alt' || key === 'Meta' || key === 'CapsLock' || key === 'NumLock';
          if (!isModifierOnly && !event.ctrlKey && !event.altKey && !event.metaKey && !/^F\d{1,2}$/.test(key)) {
            event.preventDefault();
            handleRetryWrongContinue();
          }
          return;
        }
        if (event.key === 'Enter') {
          event.preventDefault();
          if (isMulti && pending.size > 0) {
            grade([...pending]);
          }
          return;
        }
        const optionIndex = resolveOptionIndex(event.key);
        if (optionIndex < 0 || optionIndex >= options.length) return;
        event.preventDefault();
        toggleOption(options[optionIndex].key);
        return;
      }

      const currentRecord = recordsRef.current[index];
      if (currentRecord && !currentRecord.isCorrect) {
        const key = event.key;
        const isModifierOnly =
          key === 'Shift' || key === 'Control' || key === 'Alt' || key === 'Meta' || key === 'CapsLock' || key === 'NumLock';
        if (!isModifierOnly && !event.ctrlKey && !event.altKey && !event.metaKey && !/^F\d{1,2}$/.test(key)) {
          event.preventDefault();
          goNext();
        }
        return;
      }

      if (event.key === 'Enter') {
        event.preventDefault();
        if (recordsRef.current[index]) {
          goNext();
        } else if (isMulti && pending.size > 0) {
          grade([...pending]);
        }
        return;
      }

      const optionIndex = resolveOptionIndex(event.key);
      if (optionIndex < 0 || optionIndex >= options.length) return;
      event.preventDefault();
      toggleOption(options[optionIndex].key);
    },
    [goNext, grade, index, isMulti, loading, options, pending, question, showResults, toggleOption, isRetrying, retryResult, handleRetryWrongContinue],
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [handleKey]);

  const onStudyItem = (item: StudyMenuItem) => {
    setStudyActive(item.key);
    setStudyOpen(false);
    if (item.to) { navigate(item.to); return; }
    switch (item.key) {
      case 'learn': navigate(`/quiz/${quizSetId}`); break;
      case 'cards': navigate(`/flashcard/${quizSetId}`); break;
      case 'test': navigate(`/test/${quizSetId}`); break;
      case 'exam': navigate(`/exam/${quizSetId}`); break;
      case 'stats': navigate('/analytics'); break;
    }
  };

  const getNavState = (i: number): NavItemProps['state'] => {
    if (i === index) return 'current';
    const q = originalQuestions[i];
    if (q?.id && masteredIds.has(q.id)) return 'correct';
    const entry = records[i];
    if (!entry) return 'upcoming';
    return entry.isCorrect ? 'correct' : 'wrong';
  };

  const feedbackClass = submitted
    ? `qp-feedback qp-feedback--visible ${record?.isCorrect ? 'qp-feedback--correct' : 'qp-feedback--wrong'}`
    : isMulti
      ? 'qp-feedback qp-feedback--visible qp-feedback--info'
      : 'qp-feedback';

  const navQuestions = isRetrying ? questions : originalQuestions;

  return (
    <div className="qp-page">
      <style>{quizPlayPageCSS}</style>

      {/* ── Top bar ── */}
      <header className={`qp-topbar ${isRetrying ? 'qp-topbar--smart' : ''}`}>
        <div className="qp-topbar-left">
          <button
            type="button"
            className={`qp-study-btn ${studyOpen ? 'active' : ''}`}
            onClick={() => {
              setStudyOpen(o => !o);
              setSettingsOpen(false);
            }}
            aria-haspopup="menu"
          >
            <span className="material-symbols-outlined">menu_book</span>
            Học
            <span className="material-symbols-outlined qp-chev">{studyOpen ? 'expand_less' : 'expand_more'}</span>
          </button>

          {isRetrying && (
            <span className="qp-smart-badge">
              <span className="material-symbols-outlined">local_fire_department</span>
              Ôn lại câu sai
            </span>
          )}

          {studyOpen && (
            <nav className="qp-mega" aria-label="Học">
              <div className="qp-mega-head">
                <span className="material-symbols-outlined">school</span>
                Học tập
              </div>
              <div className="qp-mega-main">
                {STUDY_MAIN.map(item => (
                  <button
                    key={item.key}
                    type="button"
                    className={`qp-mega-item ${studyActive === item.key ? 'active' : ''}`}
                    onClick={() => onStudyItem(item)}
                  >
                    <span className="material-symbols-outlined">{item.icon}</span>
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="qp-mega-divider" />
              <div className="qp-mega-extra">
                {STUDY_EXTRA.map(item => (
                  <button
                    key={item.key}
                    type="button"
                    className={`qp-mega-item qp-mega-item--sm ${studyActive === item.key ? 'active' : ''}`}
                    onClick={() => onStudyItem(item)}
                  >
                    <span className="material-symbols-outlined">{item.icon}</span>
                    {item.label}
                  </button>
                ))}
              </div>
            </nav>
          )}
        </div>

        <div className="qp-top-progress">
          <div className="qp-progress-track">
            <div className="qp-progress-bar" style={{ width: `${progressWidth}%` }} />
          </div>
          <span className="qp-top-progress-label">
            {isRetrying ? (
              <>Ôn lại câu sai · Còn <b>{unmasteredCount}</b> câu</>
            ) : (
              <>Câu <b>{index + 1}</b>/{currentTotal}</>
            )}
          </span>
        </div>

        <div className="qp-topbar-right">
          <ElapsedClock />
          <div className="qp-iconbox-wrap">
            <button
              type="button"
              className={`qp-btn qp-btn--icon ${settingsOpen ? 'active' : ''}`}
              onClick={() => {
                setSettingsOpen(o => !o);
                setStudyOpen(false);
              }}
              aria-label="Cài đặt"
              aria-expanded={settingsOpen}
            >
              <span className="material-symbols-outlined">settings</span>
            </button>
            {settingsOpen && (
              <>
                <div className="qp-pop-backdrop" onClick={() => setSettingsOpen(false)} />
                <div className="qp-settings-pop">
                  <p className="qp-settings-title">Tùy chọn</p>
                  <div className="qp-setting-row">
                    <span>
                      <span className="material-symbols-outlined">volume_up</span>
                      Âm thanh
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.soundEnabled}
                      className={`qp-switch ${settings.soundEnabled ? 'qp-switch--on' : ''}`}
                      onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
                    >
                      <span />
                    </button>
                  </div>
                  <div className="qp-setting-row">
                    <span>
                      <span className="material-symbols-outlined">bolt</span>
                      Tự động sang câu
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.autoNext}
                      className={`qp-switch ${settings.autoNext ? 'qp-switch--on' : ''}`}
                      onClick={() => updateSettings({ autoNext: !settings.autoNext })}
                    >
                      <span />
                    </button>
                  </div>
                  <div className="qp-setting-row">
                    <span>
                      <span className="material-symbols-outlined">hourglass_bottom</span>
                      Thời gian chờ
                    </span>
                    <div className="qp-seg">
                      {AUTO_DELAY_CHOICES.map(ms => (
                        <button
                          key={ms}
                          type="button"
                          className={settings.autoNextDelayMs === ms ? 'active' : ''}
                          onClick={() => updateSettings({ autoNextDelayMs: ms })}
                        >
                          {ms / 1000}s
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
          <button type="button" className="qp-btn qp-btn--icon" onClick={() => navigate('/quiz-sets')} aria-label="Đóng">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
      </header>

      {/* ── Mobile navigator strip ── */}
      {!loading && !error && currentTotal > 0 && (
        <div className="qp-mobilenav">
          {questions.map((q, i) => {
            const actualIdx = isRetrying ? originalQuestions.indexOf(q) : i;
            return (
              <NavItem key={i} label={String(i + 1)} state={getNavState(actualIdx)} target={i} onJump={jumpTo} />
            );
          })}
        </div>
      )}

      {/* ── Body split ── */}
      <div className="qp-body">
        {!loading && !error && total > 0 && (
          <aside className="qp-sidebar">
            <div>
              <span className="qp-kicker">{categoryName}</span>
              <h2 className="qp-set-title">{setTitle}</h2>
              <div className="qp-chips">
                <span className="qp-chip">{difficultyLabel}</span>
                <span className="qp-chip">{total} câu</span>
                {isRetrying && (
                  <span className="qp-chip" style={{ background: 'rgba(255,140,0,0.2)', color: '#ff8c00' }}>
                    Còn {unmasteredCount} câu sai
                  </span>
                )}
              </div>
              <div className="qp-live-stats">
                {isRetrying ? (
                  <>
                    <span className="qp-stat qp-stat--ok">
                      <span className="material-symbols-outlined">check_circle</span>
                      {masteredCount}
                    </span>
                    <span className="qp-stat qp-stat--no">
                      <span className="material-symbols-outlined">cancel</span>
                      {unmasteredCount}
                    </span>
                    <span className="qp-stat">{Math.round((masteredCount / total) * 100)}%</span>
                  </>
                ) : (
                  <span className="qp-stat">Câu {index + 1}/{total}</span>
                )}
              </div>
            </div>

            <div>
              <p className="qp-nav-title">{isRetrying ? 'Ôn lại câu sai' : 'Danh sách câu hỏi'}</p>
              <div className="qp-nav-grid">
                {questions.map((q, i) => {
                  const actualIdx = isRetrying ? originalQuestions.indexOf(q) : i;
                  return (
                    <NavItem
                      key={i}
                      label={String(i + 1).padStart(2, '0')}
                      state={getNavState(actualIdx)}
                      target={i}
                      onJump={jumpTo}
                    />
                  );
                })}
              </div>
            </div>
          </aside>
        )}

        <main className="qp-main" ref={mainRef}>
          {loading && (
            <div className="qp-stage">
              <div className="qp-question qp-skeleton">
                <div className="qp-sk qp-sk--chip" />
                <div className="qp-sk qp-sk--line" />
                <div className="qp-sk qp-sk--line" />
                <div className="qp-sk qp-sk--opt" />
                <div className="qp-sk qp-sk--opt" />
              </div>
            </div>
          )}

          {!loading && error && (
            <div className="qp-stage">
              <div className="qp-question qp-empty">
                <span className="material-symbols-outlined">error</span>
                <h2>Không thể tải câu hỏi</h2>
                <p>{error}</p>
                <button type="button" className="qp-primary-btn" onClick={() => navigate('/quiz-sets')}>
                  Quay lại
                </button>
              </div>
            </div>
          )}

          {!loading && !error && questions.length === 0 && (
            <div className="qp-stage">
              <div className="qp-question qp-empty">
                <span className="material-symbols-outlined">quiz</span>
                <h2>Bộ đề trống</h2>
                <p>Bộ đề này chưa có câu hỏi nào để làm.</p>
                <button type="button" className="qp-primary-btn" onClick={() => navigate('/quiz-sets')}>
                  Quay lại
                </button>
              </div>
            </div>
          )}

          {!loading && !error && question && (
            <div className="qp-stage" key={`${isRetrying}-${index}`}>
              <div className={`qp-question ${isRetrying ? (retryResult === 'correct' ? 'is-correct' : retryResult === 'wrong' ? 'is-wrong' : '') : (submitted ? (record?.isCorrect ? 'is-correct' : 'is-wrong') : '')}`}>
                <div className="qp-q-head">
                  <span className="qp-type-chip">
                    <span className="material-symbols-outlined">{meta.icon}</span>
                    {meta.label}
                  </span>
                  {isRetrying && retryResult && (
                    <span className={`qp-verdict ${retryResult === 'correct' ? 'ok' : 'no'}`}>
                      <span className="material-symbols-outlined">{retryResult === 'correct' ? 'check_circle' : 'cancel'}</span>
                      {retryResult === 'correct' ? 'Chính xác!' : 'Chưa đúng'}
                    </span>
                  )}
                  {!isRetrying && submitted && (
                    <span className={`qp-verdict ${record?.isCorrect ? 'ok' : 'no'}`}>
                      <span className="material-symbols-outlined">{record?.isCorrect ? 'check_circle' : 'cancel'}</span>
                      {record?.isCorrect ? 'Chính xác' : 'Chưa đúng'}
                    </span>
                  )}
                </div>

                <h1 className="qp-qtext">{question.questionText}</h1>
                {question.imageUrl && <img src={question.imageUrl} alt="" className="qp-qimg" />}

                <div className="qp-options">
                  {options.map(option => {
                    const key = option.key;
                    const isSelected = pending.has(key);
                    let cls = 'qp-opt';
                    
                    if (isRetrying) {
                      if (retryResult === 'correct' && correctKeySet.has(key)) cls += ' correct';
                      else if (retryResult === 'wrong' && isSelected) cls += ' wrong';
                      else if (retryResult) cls += ' dim';
                      else if (isSelected) cls += ' selected';
                    } else {
                      if (isSelected && !submitted) cls += ' selected';
                      if (submitted) {
                        if (correctKeySet.has(key)) cls += ' correct';
                        else if (record?.chosenKeys.includes(key)) cls += ' wrong';
                        else cls += ' dim';
                      }
                    }
                    
                    return (
                      <button
                        key={key}
                        type="button"
                        className={cls}
                        onClick={() => toggleOption(key)}
                        disabled={(isRetrying && retryResult !== null) || (!isRetrying && submitted)}
                        aria-pressed={isMulti ? isSelected : undefined}
                      >
                        <span className="qp-opt-key">{key}</span>
                        <span className="qp-opt-text">{option.text}</span>
                        {isRetrying && retryResult === 'correct' && correctKeySet.has(key) && (
                          <span className="material-symbols-outlined qp-opt-check">check_circle</span>
                        )}
                        {!isRetrying && submitted && correctKeySet.has(key) && (
                          <span className="material-symbols-outlined qp-opt-check">check_circle</span>
                        )}
                        {!isRetrying && submitted && record?.chosenKeys.includes(key) && !correctKeySet.has(key) && (
                          <span className="material-symbols-outlined qp-opt-check qp-opt-check--no">cancel</span>
                        )}
                        {!submitted && isMulti && isSelected && (
                          <span className="material-symbols-outlined qp-opt-check">check_box</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="qp-support">
                  <button
                    type="button"
                    className={`qp-hint ${hintOpen ? 'active' : ''}`}
                    onClick={() => setHintOpen(o => !o)}
                  >
                    <span className="material-symbols-outlined">lightbulb</span>
                    {hintOpen ? 'Ẩn gợi ý' : 'Gợi ý'}
                  </button>
                </div>

                {hintOpen && (
                  <div className="qp-hintbox">
                    <p>{question.explanationText || 'Không có giải thích cho câu này.'}</p>
                  </div>
                )}
              </div>

              {!isRetrying && !submitted && (
                <p className="qp-keyhint">
                  {isMulti
                    ? 'Chọn tất cả đáp án đúng rồi nhấn "Kiểm tra" · Phím A–H hoặc 1–8 · Enter để xác nhận'
                    : 'Nhấn A–H hoặc 1–8 để chọn nhanh · Enter để sang câu tiếp theo'}
                </p>
              )}
              {isRetrying && !retryResult && (
                <p className="qp-keyhint">
                  {isMulti
                    ? 'Ôn lại: Chọn đáp án đúng rồi nhấn "Kiểm tra"'
                    : 'Ôn lại: Nhấn A–H hoặc 1–8 để chọn'}
                </p>
              )}
              {isRetrying && retryResult === 'wrong' && (
                <p className="qp-keyhint" style={{ color: '#EF4444' }}>
                  Chưa đúng. Chuyển câu tiếp theo...
                </p>
              )}
            </div>
          )}
        </main>
      </div>

      {/* ── Bottom feedback bar ── */}
      {!loading && !error && question && (
        <div className={`${isRetrying ? (retryResult === 'correct' ? 'qp-feedback qp-feedback--visible qp-feedback--correct' : retryResult === 'wrong' ? 'qp-feedback qp-feedback--visible qp-feedback--wrong' : 'qp-feedback') : feedbackClass}`} role="status" aria-live="polite">
          {isRetrying && retryResult ? (
            <>
              <span className="material-symbols-outlined qp-feedback-icon">
                {retryResult === 'correct' ? 'check_circle' : 'cancel'}
              </span>
              <div className="qp-feedback-body">
                <strong>
                  {retryResult === 'correct'
                    ? 'Chính xác! Câu này đã hoàn thành.'
                    : 'Chưa đúng. Chuyển câu tiếp theo...'}
                </strong>
              </div>
              {retryResult === 'correct' && (
                <div className="qp-feedback-actions">
                  <button type="button" className="qp-primary-btn" onClick={handleRetryWrongContinue}>
                    {isLast && isFullyMastered ? 'Xem kết quả' : 'Câu tiếp theo'}
                    <span className="material-symbols-outlined">
                      {isLast && isFullyMastered ? 'emoji_events' : 'arrow_forward'}
                    </span>
                  </button>
                </div>
              )}
            </>
          ) : !isRetrying && submitted && record ? (
            <>
              <span className="material-symbols-outlined qp-feedback-icon">
                {record.isCorrect ? 'check_circle' : 'cancel'}
              </span>
              <div className="qp-feedback-body">
                <strong>
                  {record.isCorrect
                    ? 'Chính xác! Tuyệt vời.'
                    : `Chưa đúng! Đáp án đúng là ${correctAnswerLabel}.`}
                </strong>
                {question.explanationText && <p>{question.explanationText}</p>}
              </div>
              <div className="qp-feedback-actions">
                {record.isCorrect ? (
                  settings.autoNext && (
                    <span className="qp-auto">
                      <span className="qp-auto-track">
                        <span
                          key={`${index}-${record.chosenKeys.join('')}`}
                          className="qp-auto-fill"
                          style={{ animationDuration: `${settings.autoNextDelayMs}ms` }}
                        />
                      </span>
                      {(settings.autoNextDelayMs / 1000).toFixed(1)}s
                    </span>
                  )
                ) : (
                  <span className="qp-continue-hint">
                    <span className="material-symbols-outlined">keyboard</span>
                    Nhấp vào câu trả lời đúng hoặc nhấn phím bất kỳ để tiếp tục
                  </span>
                )}
                <button type="button" className="qp-primary-btn" onClick={goNext}>
                  {record.isCorrect ? (isLast ? 'Xem kết quả' : 'Câu tiếp theo') : 'Tiếp tục'}
                  <span className="material-symbols-outlined">
                    {record.isCorrect && isLast ? 'emoji_events' : 'arrow_forward'}
                  </span>
                </button>
              </div>
            </>
          ) : isMulti && !isRetrying ? (
            <>
              <span className="material-symbols-outlined qp-feedback-icon">touch_app</span>
              <div className="qp-feedback-body">
                <strong>Chọn tất cả đáp án đúng rồi xác nhận.</strong>
              </div>
              <div className="qp-feedback-actions">
                <button
                  type="button"
                  className="qp-primary-btn"
                  disabled={pending.size === 0}
                  onClick={() => grade([...pending])}
                >
                  Kiểm tra
                  <span className="material-symbols-outlined">task_alt</span>
                </button>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* ── Results overlay ── */}
      {showResults && isFullyMastered && (
        <div className="qp-overlay">
          <div className="qp-results qp-results--completed">
            <div className="qp-results-confetti">
              <span className="material-symbols-outlined">celebration</span>
            </div>
            <p className="qp-results-kicker">HOÀN THÀNH!</p>
            <h2 className="qp-results-title qp-results-title--success">100%</h2>
            <p className="qp-results-sub">
              Bạn đã trả lời đúng <b>{masteredCount}</b>/{total} câu
            </p>
            <div className="qp-results-bar">
              <div style={{ width: '100%' }} />
            </div>
            <p className="qp-results-mastery">
              <span className="material-symbols-outlined">local_fire_department</span>
              Bạn đã làm chủ bài luyện tập!
            </p>
            <div className="qp-results-actions">
              <button type="button" className="qp-primary-btn" onClick={() => navigate('/quiz-sets')}>
                <span className="material-symbols-outlined">check</span>
                Hoàn tất
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const quizPlayPageCSS = `
.qp-page {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100dvh;
  min-height: 0;
  background:
    radial-gradient(120% 90% at 50% 0%, rgba(255, 77, 61, 0.07), transparent 55%),
    #0A0A0A;
  color: #e5e5e5;
  font-family: 'Plus Jakarta Sans', sans-serif;
  overflow: hidden;
}
.qp-page * { box-sizing: border-box; }
.qp-page .material-symbols-outlined { font-size: 20px; }

/* ── Top bar ── */
.qp-topbar {
  position: relative;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-shrink: 0;
  height: 64px;
  padding: 0 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.09);
  background: rgba(10, 10, 10, 0.75);
  backdrop-filter: blur(18px);
}
.qp-topbar-left {
  position: relative;
  display: flex;
  align-items: center;
}
.qp-study-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 16px;
  border-radius: 12px;
  border: 1px solid rgba(255, 77, 61, 0.4);
  background: rgba(255, 77, 61, 0.12);
  color: #ff7a6b;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}
.qp-study-btn:hover,
.qp-study-btn.active {
  background: rgba(255, 77, 61, 0.22);
  border-color: rgba(255, 77, 61, 0.7);
  box-shadow: 0 0 18px rgba(255, 77, 61, 0.3);
}
.qp-study-btn .qp-chev { font-size: 16px; transition: transform 0.2s ease; }
.qp-study-btn .material-symbols-outlined { font-size: 18px; }

/* ── Top progress ── */
.qp-top-progress {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 14px;
  max-width: 520px;
  margin: 0 auto;
}
.qp-top-progress .qp-progress-track { flex: 1; }
.qp-top-progress-label {
  flex-shrink: 0;
  font-size: 12.5px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.5);
  white-space: nowrap;
}
.qp-top-progress-label b {
  color: #ffffff;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 15px;
}

/* ── Clock ── */
.qp-clock {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 13px;
  border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
  color: rgba(255, 255, 255, 0.85);
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.qp-clock .material-symbols-outlined { font-size: 17px; color: #FF6B4D; }

/* ── Mega menu ── */
.qp-mega {
  position: absolute;
  top: calc(100% + 10px);
  left: 0;
  width: 264px;
  display: flex;
  flex-direction: column;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 16px;
  background: rgba(15, 15, 15, 0.96);
  backdrop-filter: blur(20px);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 77, 61, 0.08);
  padding: 12px;
  animation: qpMenuIn 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes qpMenuIn {
  from { opacity: 0; transform: translateY(-6px); }
  to { opacity: 1; transform: translateY(0); }
}
.qp-mega-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px 10px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: rgba(255, 255, 255, 0.4);
}
.qp-mega-head .material-symbols-outlined { font-size: 16px; color: #FF4D3D; }
.qp-mega-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.qp-mega-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 12px;
  border-radius: 10px;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.75);
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  text-align: left;
  transition: background 0.18s ease, color 0.18s ease;
}
.qp-mega-item .material-symbols-outlined { font-size: 19px; color: rgba(255, 255, 255, 0.5); }
.qp-mega-item:hover { background: rgba(255, 255, 255, 0.06); color: #ffffff; }
.qp-mega-item.active {
  background: rgba(255, 77, 61, 0.14);
  color: #ff8a7c;
}
.qp-mega-item.active .material-symbols-outlined { color: #FF4D3D; }
.qp-mega-divider {
  height: 1px;
  margin: 10px 4px;
  background: rgba(255, 255, 255, 0.09);
}
.qp-mega-extra {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.qp-mega-item--sm {
  font-size: 13px;
  font-weight: 500;
  padding: 9px 12px;
  color: rgba(255, 255, 255, 0.55);
}
.qp-mega-item--sm .material-symbols-outlined { font-size: 17px; }

/* ── Top right controls ── */
.qp-topbar-right {
  display: flex;
  align-items: center;
  gap: 10px;
}
.qp-primary-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 11px 20px;
  border-radius: 12px;
  border: 1px solid #FF4D3D;
  background: linear-gradient(90deg, #FF4D3D, #FF6B5E);
  color: #ffffff;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 6px 20px rgba(255, 77, 61, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.25);
  transition: transform 0.2s ease, box-shadow 0.2s ease, filter 0.2s ease;
}
.qp-primary-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.08);
  box-shadow: 0 10px 28px rgba(255, 77, 61, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.25);
}
.qp-primary-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  box-shadow: none;
}
.qp-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.75);
  cursor: pointer;
  font-family: 'Space Grotesk', sans-serif;
  transition: background 0.2s ease, color 0.2s ease;
}
.qp-btn--icon {
  width: 40px;
  height: 40px;
  border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
}
.qp-btn--icon:hover,
.qp-btn--icon.active { background: rgba(255, 77, 61, 0.16); color: #ffffff; border-color: rgba(255, 77, 61, 0.45); }
.qp-btn--ghost {
  padding: 10px 18px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.05);
  color: #ffffff;
}
.qp-btn--ghost:hover { background: rgba(255, 255, 255, 0.1); }
.qp-btn--smart {
  padding: 10px 18px;
  border: 1px solid rgba(255, 140, 0, 0.5);
  border-radius: 12px;
  background: linear-gradient(135deg, #ff8c00, #ff4d3d);
  color: #fff;
  box-shadow: 0 0 20px rgba(255, 140, 0, 0.3);
  animation: qp-smart-glow 2s ease-in-out infinite;
}
.qp-btn--smart:hover {
  filter: brightness(1.1);
  box-shadow: 0 0 28px rgba(255, 140, 0, 0.5);
}
@keyframes qp-smart-glow {
  0%, 100% { box-shadow: 0 0 20px rgba(255, 140, 0, 0.3); }
  50% { box-shadow: 0 0 28px rgba(255, 140, 0, 0.5); }
}
.qp-smart-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  background: linear-gradient(135deg, #ff8c00, #ff4d3d);
  border-radius: 20px;
  font-size: 12px;
  font-weight: 700;
  color: #fff;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  box-shadow: 0 0 16px rgba(255, 140, 0, 0.4);
  margin-left: 12px;
  animation: qp-smart-pulse 2s ease-in-out infinite;
}
.qp-smart-badge .material-symbols-outlined {
  font-size: 16px;
}
@keyframes qp-smart-pulse {
  0%, 100% { box-shadow: 0 0 16px rgba(255, 140, 0, 0.4); }
  50% { box-shadow: 0 0 24px rgba(255, 140, 0, 0.6); }
}
.qp-topbar--smart {
  border-bottom-color: rgba(255, 140, 0, 0.25);
  background: linear-gradient(180deg, rgba(255, 140, 0, 0.08) 0%, rgba(10, 10, 10, 0.75) 100%);
}
.qp-topbar--smart .qp-progress-bar {
  background: linear-gradient(90deg, #ff8c00, #ff4d3d);
  box-shadow: 0 0 12px rgba(255, 140, 0, 0.5);
}
.qp-iconbox-wrap { position: relative; }
.qp-pop-backdrop { position: fixed; inset: 0; z-index: 60; }
.qp-settings-pop {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  z-index: 61;
  width: 272px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 14px;
  background: rgba(15, 15, 15, 0.97);
  backdrop-filter: blur(20px);
  box-shadow: 0 20px 48px rgba(0, 0, 0, 0.6);
  animation: qpMenuIn 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}
.qp-settings-title {
  margin: 0;
  padding: 4px 8px 8px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: rgba(255, 255, 255, 0.4);
}
.qp-setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 10px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.8);
}
.qp-setting-row:hover { background: rgba(255, 255, 255, 0.04); }
.qp-setting-row > span:first-child {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.qp-setting-row .material-symbols-outlined { font-size: 18px; color: rgba(255, 107, 77, 0.85); }
.qp-switch {
  width: 40px;
  height: 22px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.08);
  position: relative;
  cursor: pointer;
  transition: all 0.2s ease;
  flex-shrink: 0;
  padding: 0;
}
.qp-switch span {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.7);
  transition: transform 0.2s ease, background 0.2s ease;
}
.qp-switch--on {
  background: linear-gradient(90deg, #FF4D3D, #FF6B5E);
  border-color: rgba(255, 77, 61, 0.6);
}
.qp-switch--on span { transform: translateX(18px); background: #ffffff; }
.qp-seg {
  display: inline-flex;
  gap: 4px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  padding: 3px;
}
.qp-seg button {
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.55);
  font-family: 'Space Grotesk', sans-serif;
  font-size: 12px;
  font-weight: 700;
  padding: 4px 9px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.qp-seg button:hover { color: #ffffff; }
.qp-seg button.active {
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
  color: #ffffff;
}

/* ── Mobile navigator strip ── */
.qp-mobilenav {
  display: none;
  gap: 6px;
  padding: 10px 14px;
  overflow-x: auto;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
  scrollbar-width: none;
  flex-shrink: 0;
}
.qp-mobilenav::-webkit-scrollbar { display: none; }

/* ── Body split ── */
.qp-body {
  flex: 1;
  display: flex;
  min-height: 0;
}
.qp-sidebar {
  width: 280px;
  flex-shrink: 0;
  border-right: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.015);
  padding: 22px 16px;
  display: flex;
  flex-direction: column;
  gap: 24px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.12) transparent;
}
.qp-kicker {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(255, 122, 107, 0.85);
}
.qp-set-title {
  margin: 6px 0 0;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 19px;
  font-weight: 700;
  line-height: 1.3;
  color: #ffffff;
  word-break: break-word;
}
.qp-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}
.qp-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: rgba(255, 255, 255, 0.65);
}
.qp-live-stats {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px dashed rgba(255, 255, 255, 0.1);
}
.qp-stat {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 15px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.45);
  font-variant-numeric: tabular-nums;
}
.qp-stat .material-symbols-outlined { font-size: 18px; }
.qp-stat--ok { color: #4ade80; }
.qp-stat--no { color: #ff6b5e; }
.qp-nav-title {
  margin: 0 0 10px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.4);
}
.qp-nav-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 7px;
}
.qp-nav-item {
  aspect-ratio: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
  color: rgba(255, 255, 255, 0.55);
  font-family: 'Space Grotesk', sans-serif;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
  padding: 0;
}
.qp-nav-item:hover {
  border-color: rgba(255, 77, 61, 0.45);
  color: #ffffff;
  transform: translateY(-1px);
}
.qp-nav-item--current {
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
  border-color: rgba(255, 77, 61, 0.7);
  color: #ffffff;
  box-shadow: 0 0 16px rgba(255, 77, 61, 0.4);
}
.qp-nav-item--correct {
  background: rgba(34, 197, 94, 0.14);
  border-color: rgba(74, 222, 128, 0.4);
  color: #86efac;
}
.qp-nav-item--wrong {
  background: rgba(255, 77, 61, 0.14);
  border-color: rgba(255, 77, 61, 0.42);
  color: #fca5a5;
}

/* ── Main stage ── */
.qp-main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  justify-content: center;
  padding: 28px 24px 150px;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.12) transparent;
}
.qp-stage {
  width: 100%;
  max-width: 880px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  align-self: flex-start;
  animation: qpStageIn 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes qpStageIn {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: translateY(0); }
}
.qp-keyhint {
  margin: 0;
  text-align: center;
  font-size: 12.5px;
  color: rgba(255, 255, 255, 0.35);
}

/* Progress */
.qp-progress-track {
  height: 6px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}
.qp-progress-bar {
  height: 100%;
  border-radius: 99px;
  background: linear-gradient(90deg, #FF4D3D, #FFB14D);
  box-shadow: 0 0 12px rgba(255, 77, 61, 0.6);
  transition: width 0.4s cubic-bezier(0.22, 1, 0.36, 1);
}

/* Question block */
.qp-question {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding: 28px;
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background:
    radial-gradient(120% 140% at 20% 0%, rgba(255, 77, 61, 0.05), transparent 50%),
    #141414;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.4);
  transition: border-color 0.3s ease;
}
.qp-question.is-correct { border-color: rgba(74, 222, 128, 0.45); }
.qp-question.is-wrong { border-color: rgba(255, 77, 61, 0.5); }
.qp-q-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.qp-type-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 12px;
  border-radius: 99px;
  background: rgba(255, 77, 61, 0.12);
  border: 1px solid rgba(255, 77, 61, 0.3);
  color: #ff8a7c;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.qp-type-chip .material-symbols-outlined { font-size: 15px; }
.qp-verdict {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 99px;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 12px;
  font-weight: 700;
}
.qp-verdict .material-symbols-outlined { font-size: 16px; }
.qp-verdict.ok { background: rgba(34, 197, 94, 0.14); color: #4ade80; border: 1px solid rgba(74, 222, 128, 0.35); }
.qp-verdict.no { background: rgba(255, 77, 61, 0.14); color: #ff6b5e; border: 1px solid rgba(255, 77, 61, 0.4); }
.qp-qtext {
  margin: 0;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.4;
  color: #ffffff;
  letter-spacing: -0.01em;
}
.qp-qimg {
  align-self: flex-start;
  max-width: 100%;
  max-height: 300px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

/* 2x2 options grid */
.qp-options {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}
.qp-opt {
  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
  color: #e5e5e5;
  font-family: 'Plus Jakarta Sans', sans-serif;
  font-size: 15px;
  line-height: 1.5;
  text-align: left;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease, transform 0.18s ease, opacity 0.25s ease;
}
.qp-opt:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.07);
  border-color: rgba(255, 77, 61, 0.35);
  transform: translateY(-1px);
}
.qp-opt.selected {
  background: rgba(255, 77, 61, 0.14);
  border-color: #FF4D3D;
  box-shadow: 0 0 0 1px rgba(255, 77, 61, 0.4), 0 8px 24px rgba(255, 77, 61, 0.15);
}
.qp-opt.dim { opacity: 0.45; }
.qp-opt.correct {
  background: rgba(34, 197, 94, 0.14);
  border-color: rgba(74, 222, 128, 0.6);
  box-shadow: 0 0 0 1px rgba(74, 222, 128, 0.4);
  animation: qpPop 0.25s ease;
}
.qp-opt.wrong {
  background: rgba(255, 77, 61, 0.14);
  border-color: rgba(255, 77, 61, 0.6);
  animation: qpShake 0.35s ease;
}
@keyframes qpPop {
  from { transform: scale(0.98); }
  to { transform: scale(1); }
}
@keyframes qpShake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-5px); }
  50% { transform: translateX(4px); }
  75% { transform: translateX(-2px); }
}
.qp-opt:disabled { cursor: default; }
.qp-opt-key {
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #ffffff;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 800;
}
.qp-opt.selected .qp-opt-key,
.qp-opt.correct .qp-opt-key {
  background: #FF4D3D;
  border-color: #FF4D3D;
}
.qp-opt.correct .qp-opt-key { background: #22C55E; border-color: #22C55E; }
.qp-opt.wrong .qp-opt-key { background: #FF4D3D; border-color: #FF4D3D; }
.qp-opt-text { flex: 1; }
.qp-opt-check {
  font-size: 19px !important;
  color: #22C55E;
}
.qp-opt-check--no { color: #FF4D3D; }

/* Support bottom-right */
.qp-support {
  display: flex;
  justify-content: flex-end;
  margin-top: -6px;
}
.qp-hint {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 14px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.04);
  color: rgba(255, 255, 255, 0.6);
  font-family: 'Space Grotesk', sans-serif;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}
.qp-hint:hover,
.qp-hint.active {
  background: rgba(255, 179, 77, 0.12);
  border-color: rgba(255, 179, 77, 0.4);
  color: #ffc98a;
}
.qp-hint .material-symbols-outlined { font-size: 16px; }
.qp-hintbox {
  margin-top: -8px;
  padding: 14px 16px;
  border-radius: 12px;
  border-left: 3px solid #FFB14D;
  background: rgba(255, 177, 77, 0.08);
  font-size: 13.5px;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.75);
  animation: qpFade 0.25s ease;
}
@keyframes qpFade { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }

/* Skeleton */
.qp-skeleton { gap: 16px; }
.qp-sk {
  border-radius: 10px;
  background: linear-gradient(90deg, rgba(255,255,255,0.05), rgba(255,255,255,0.11), rgba(255,255,255,0.05));
  background-size: 200% 100%;
  animation: qpShimmer 1.4s infinite linear;
}
@keyframes qpShimmer { to { background-position: -200% 0; } }
.qp-sk--chip { width: 120px; height: 26px; }
.qp-sk--line { width: 100%; height: 20px; }
.qp-sk--opt { width: 100%; height: 64px; }

/* Empty / error */
.qp-empty {
  align-items: center;
  text-align: center;
  padding: 60px 28px;
  gap: 14px;
}
.qp-empty > .material-symbols-outlined { font-size: 48px; color: rgba(255, 77, 61, 0.8); }
.qp-empty h2 { margin: 0; font-family: 'Space Grotesk', sans-serif; font-size: 22px; color: #ffffff; }
.qp-empty p { margin: 0; font-size: 14px; color: rgba(255, 255, 255, 0.5); }

/* ── Bottom feedback bar ── */
.qp-feedback {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 22px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(16px);
  background: rgba(15, 15, 15, 0.92);
  transform: translateY(110%);
  opacity: 0;
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.28s ease,
    background 0.2s ease, border-color 0.2s ease;
}
.qp-feedback--visible { transform: translateY(0); opacity: 1; }
.qp-feedback--correct {
  background: linear-gradient(90deg, rgba(34, 197, 94, 0.16), rgba(15, 15, 15, 0.94));
  border-top-color: rgba(74, 222, 128, 0.35);
}
.qp-feedback--wrong {
  background: linear-gradient(90deg, rgba(255, 77, 61, 0.16), rgba(15, 15, 15, 0.94));
  border-top-color: rgba(255, 77, 61, 0.35);
}
.qp-feedback-icon { font-size: 30px !important; flex-shrink: 0; }
.qp-feedback--correct .qp-feedback-icon { color: #4ade80; }
.qp-feedback--wrong .qp-feedback-icon { color: #ff6b5e; }
.qp-feedback--info .qp-feedback-icon { color: rgba(255, 255, 255, 0.5); }
.qp-feedback-body { flex: 1; min-width: 0; }
.qp-feedback-body strong {
  display: block;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 15px;
  font-weight: 700;
  color: #ffffff;
}
.qp-feedback-body p {
  margin: 3px 0 0;
  font-size: 13px;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.6);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.qp-feedback-actions {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-shrink: 0;
}
.qp-auto {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.45);
  font-variant-numeric: tabular-nums;
}
.qp-auto-track {
  width: 74px;
  height: 4px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.12);
  overflow: hidden;
}
.qp-auto-fill {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: currentColor;
  animation: qpCountdown linear forwards;
}
@keyframes qpCountdown {
  from { width: 100%; }
  to { width: 0%; }
}
.qp-continue-hint {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.55);
}
.qp-continue-hint .material-symbols-outlined { font-size: 16px; color: #ff6b5e; }
.qp-opt--continue {
  cursor: pointer;
  animation: qpPop 0.25s ease, qpGlowPulse 1.8s ease-in-out infinite;
}
.qp-opt--continue:hover {
  background: rgba(34, 197, 94, 0.22);
  transform: translateY(-1px);
}
@keyframes qpGlowPulse {
  0%, 100% { box-shadow: 0 0 0 1px rgba(74, 222, 128, 0.4); }
  50% { box-shadow: 0 0 0 1px rgba(74, 222, 128, 0.8), 0 0 20px rgba(74, 222, 128, 0.35); }
}

/* Results overlay */
.qp-overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(5, 5, 5, 0.75);
  backdrop-filter: blur(10px);
  animation: qpFade 0.25s ease;
}
.qp-results {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  width: min(430px, calc(100vw - 40px));
  padding: 40px 36px;
  border-radius: 22px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background:
    radial-gradient(120% 140% at 50% 0%, rgba(255, 77, 61, 0.1), transparent 55%),
    #141414;
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.7);
  animation: qpResultsIn 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes qpResultsIn {
  from { opacity: 0; transform: translateY(18px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
.qp-results-icon {
  font-size: 52px !important;
  color: #FFB14D;
  filter: drop-shadow(0 0 18px rgba(255, 177, 77, 0.5));
}
.qp-results-kicker {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: rgba(255, 255, 255, 0.45);
  margin: 4px 0 0;
}
.qp-results-title {
  margin: 0;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 64px;
  font-weight: 800;
  line-height: 1;
  background: linear-gradient(92deg, #FF4D3D, #FFB14D);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.qp-results-sub { margin: 0; font-size: 14.5px; color: rgba(255, 255, 255, 0.65); }
.qp-results-sub b { color: #ffffff; font-family: 'Space Grotesk', sans-serif; }
.qp-results-bar {
  width: 100%;
  height: 8px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
  margin: 6px 0 14px;
}
.qp-results-bar > div {
  height: 100%;
  border-radius: 99px;
  background: linear-gradient(90deg, #FF4D3D, #FFB14D);
  box-shadow: 0 0 14px rgba(255, 77, 61, 0.6);
  transition: width 0.8s cubic-bezier(0.22, 1, 0.36, 1);
}
.qp-results-actions {
  display: flex;
  gap: 10px;
  width: 100%;
}
.qp-results-actions .qp-btn--ghost,
.qp-results-actions .qp-primary-btn { flex: 1; }
.qp-results--completed {
  border-color: rgba(34, 197, 94, 0.3);
  background: linear-gradient(180deg, rgba(34, 197, 94, 0.08) 0%, rgba(10, 10, 10, 0.95) 100%);
}
.qp-results-confetti {
  font-size: 64px;
  margin-bottom: 8px;
  animation: qp-confetti-bounce 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.qp-results-confetti .material-symbols-outlined {
  font-size: 64px;
  color: #22c55e;
}
@keyframes qp-confetti-bounce {
  0% { transform: scale(0); opacity: 0; }
  50% { transform: scale(1.2); }
  100% { transform: scale(1); opacity: 1; }
}
.qp-results-title--success {
  color: #22c55e !important;
  text-shadow: 0 0 30px rgba(34, 197, 94, 0.5);
}
.qp-results-mastery {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background: rgba(255, 140, 0, 0.15);
  border: 1px solid rgba(255, 140, 0, 0.3);
  border-radius: 20px;
  font-size: 14px;
  font-weight: 700;
  color: #ff8c00;
  margin: 12px 0 20px;
}
.qp-results-mastery .material-symbols-outlined {
  font-size: 18px;
  color: #ff8c00;
}
.qp-results-warning {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 12px 16px;
  background: rgba(255, 193, 7, 0.08);
  border: 1px solid rgba(255, 193, 7, 0.2);
  border-radius: 12px;
  margin: 12px 0 20px;
  text-align: center;
}
.qp-results-warning .material-symbols-outlined {
  font-size: 20px;
  color: #fbbf24;
}
.qp-results-warning p {
  margin: 0;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.85);
}
.qp-results-warning b {
  color: #fbbf24;
}
.qp-results-warning-sub {
  font-size: 12px !important;
  color: rgba(255, 255, 255, 0.5) !important;
}

@media (max-width: 1024px) {
  .qp-sidebar { display: none; }
  .qp-mobilenav { display: flex; }
  .qp-main { padding-bottom: 150px; }
}
@media (max-width: 640px) {
  .qp-topbar { padding: 0 14px; gap: 10px; }
  .qp-options { grid-template-columns: 1fr; }
  .qp-question { padding: 20px; }
  .qp-qtext { font-size: 19px; }
  .qp-main { padding: 20px 14px 170px; }
  .qp-clock { display: none; }
  .qp-top-progress-label { display: none; }
  .qp-feedback { flex-wrap: wrap; gap: 10px; padding: 12px 14px; }
  .qp-feedback-actions { width: 100%; justify-content: space-between; }
  .qp-auto, .qp-continue-hint { display: none; }
  .qp-feedback-actions .qp-primary-btn { flex: 1; }
}

@media (prefers-reduced-motion: reduce) {
  .qp-stage,
  .qp-opt.correct,
  .qp-opt.wrong,
  .qp-opt--continue,
  .qp-mega,
  .qp-settings-pop,
  .qp-overlay,
  .qp-results { animation: none; }
  .qp-opt:hover:not(:disabled),
  .qp-nav-item:hover { transform: none; }
}
`;
