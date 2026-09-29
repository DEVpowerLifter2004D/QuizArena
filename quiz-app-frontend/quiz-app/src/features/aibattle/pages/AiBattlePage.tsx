import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import {
  ArrowLeft,
  AlertTriangle,
  BookOpen,
  Bot,
  Brain,
  Check,
  ChevronRight,
  FileText,
  Flame,
  GraduationCap,
  LogOut,
  Pencil,
  Plus,
  RotateCcw,
  Settings2,
  Sparkles,
  Swords,
  Target,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import type { RootState } from '../../../store';
import { quizSetApi, type QuizSetDto } from '../../../api/quizSetApi';
import useAiBattleApi from '../hooks/useAiBattleApi';
import { NOVA, novaFallbackReaction, novaLoadingLine, novaSpeech } from '../data/nova';
import type {
  AiAnswerRecord,
  AiAnswerResult,
  AiBattleBundle,
  AiBattleResult,
  AiBattleSettings,
  AiMaterialAnalysis,
} from '../types/aibattle.types';
import {
  AI_DIFFICULTY_OPTIONS,
  AI_QUESTION_COUNT_OPTIONS,
  AI_QUESTION_TYPE_OPTIONS,
  AI_TIME_PER_QUESTION_OPTIONS,
  DEFAULT_AI_BATTLE_SETTINGS,
  isAiBattleBundle,
} from '../types/aibattle.types';
import styles from './AiBattlePage.module.css';

type Phase =
  | 'intro'
  | 'material'
  | 'analyzing'
  | 'scope'
  | 'generating'
  | 'countdown'
  | 'battle'
  | 'result'
  | 'review'
  | 'error';

type MaterialTab = 'lessons' | 'custom';
type ErrorContext = 'analyze' | 'challenge' | null;
type AiMaterialSource = 'QuizSet' | 'Custom';

const MIN_CUSTOM_LENGTH = 20;

/* ── Tiny Web Audio helpers (same oscillator pattern as QuickMatchPage) ── */
let _audioCtx: AudioContext | null = null;

function tone(frequency: number, start: number, duration: number, type: OscillatorType = 'sine', volume = 0.12) {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    _audioCtx ??= new Ctor();
    if (_audioCtx.state === 'suspended') void _audioCtx.resume();
    const ctx = _audioCtx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime + start;
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    _audioCtx = null;
  }
}

function playTick() {
  tone(760, 0, 0.08, 'square', 0.05);
}
function playCorrect() {
  tone(660, 0, 0.09, 'sine', 0.12);
  tone(880, 0.09, 0.12, 'sine', 0.12);
}
function playWrong() {
  tone(220, 0, 0.2, 'sine', 0.12);
}
function playFinal() {
  [523.25, 659.25, 783.99].forEach((f, i) => tone(f, i * 0.08, 0.35, 'sine', 0.14));
}

/* ── Formatting helpers ──────────────────────────────────────────────── */
function formatScore(score: number) {
  return new Intl.NumberFormat('en-US').format(score);
}

function formatAccuracy(value: number) {
  const percent = value <= 1 ? value * 100 : value;
  return `${Math.round(percent)}%`;
}

function getDifficultyLabel(difficulty: number) {
  if (difficulty === 3) return 'Hard';
  if (difficulty === 2) return 'Medium';
  return 'Easy';
}

/* ── Math / Markdown rendering (KaTeX) ────────────────────────────── */
const KATEX_OPTIONS = { throwOnError: false, strict: false };

const MATH_KEYWORDS = new Set(['sqrt', 'sin', 'cos', 'tan', 'cot', 'log', 'ln', 'exp', 'lim', 'sum', 'prod', 'max', 'min', 'frac', 'dfrac']);
const MATH_KEYWORD_RE = /[A-Za-zÀ-ỹ]{4,}/g;

function isProseWord(word: string) {
  return word.length >= 4 && !MATH_KEYWORDS.has(word.toLowerCase());
}

function looksLikeMathExpression(s: string) {
  const t = s.trim();
  if (!t || t.length > 260) return false;
  if (t.includes('\n')) return false;
  if (/\$|\\\(|\\\[|\\begin/.test(t)) return false;
  const words = t.match(MATH_KEYWORD_RE) ?? [];
  if (words.some(isProseWord)) return false;
  return /sqrt\(|[=≠≤≥×·°²³√]|[\dA-Za-z)\]]\^\{?[\dA-Za-z{}]+|_\{|<=|>=/.test(t);
}

function toLatexExpression(s: string) {
  return s
    .replace(/sqrt\(([^()]*)\)/g, '\\sqrt{$1}')
    .replace(/([A-Za-z0-9)\]])\^([A-Za-z0-9])/g, '$1^{$2}')
    .replace(/<=/g, '\\le ')
    .replace(/>=/g, '\\ge ');
}

function normalizeMathMarkdown(text: string) {
  if (!text) return text;
  if (/\$|\\\(|\\\[|\\begin/.test(text)) return text;
  if (looksLikeMathExpression(text)) return `$${toLatexExpression(text.trim())}$`;
  return text;
}

function MathMarkdown({ text, inline = false }: { text: string; inline?: boolean }) {
  const source = normalizeMathMarkdown(text);
  const hasMath = source !== text || /\$|\\\(|\\\[|\\begin/.test(source);
  if (!hasMath) return <>{text}</>;
  return (
    <ReactMarkdown
      remarkPlugins={[remarkMath]}
      rehypePlugins={[[rehypeKatex, KATEX_OPTIONS]]}
      components={
        inline
          ? {
              p: ({ children }) => <span>{children}</span>,
            }
          : undefined
      }
    >
      {source}
    </ReactMarkdown>
  );
}

function getErrorMessage(error: unknown) {
  const err = error as {
    message?: string;
    code?: string;
    response?: { status?: number; data?: { error?: string } | string };
  };
  if (err?.code === 'ECONNABORTED' || String(err?.message || '').toLowerCase().includes('timeout')) {
    return 'The connection timed out. Please try again.';
  }
  const status = err?.response?.status;
  if (status === 401) return 'Your session expired. Sign in again.';
  if (status === 404) return 'The material you chose is no longer available.';
  if (status === 400) return 'NOVA couldn’t process that request. Check the material and try again.';
  if (status === 500) return 'NOVA hit a snag on the server. Please try again.';
  return 'NOVA couldn’t reach the server. Check your connection and try again.';
}

const FALLBACK_ERRORS = {
  analyze: 'NOVA couldn’t read the material. Please try again.',
  challenge: 'NOVA couldn’t prepare the battle. Please try again.',
  finish: 'NOVA lost the final tally. Please try again.',
  answer: 'Answer sync failed. Your answer is saved locally and will be verified when the battle finishes.',
};

interface SettingsEditorProps {
  settings: AiBattleSettings;
  onChange: (next: AiBattleSettings) => void;
}

function SettingsEditor({ settings, onChange }: SettingsEditorProps) {
  return (
    <div className={styles.settingsGrid}>
      <div>
        <span className={styles.settingsLabel}>Questions</span>
        <div className={styles.chipRow}>
          {AI_QUESTION_COUNT_OPTIONS.map(count => (
            <button
              type="button"
              key={count}
              className={`${styles.chip} ${settings.questionCount === count ? styles.chipActive : ''}`}
              onClick={() => onChange({ ...settings, questionCount: count })}
            >
              {count}
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className={styles.settingsLabel}>Seconds / question</span>
        <div className={styles.chipRow}>
          {AI_TIME_PER_QUESTION_OPTIONS.map(seconds => (
            <button
              type="button"
              key={seconds}
              className={`${styles.chip} ${settings.timePerQuestion === seconds ? styles.chipActive : ''}`}
              onClick={() => onChange({ ...settings, timePerQuestion: seconds })}
            >
              {seconds}s
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className={styles.settingsLabel}>Difficulty</span>
        <div className={styles.chipRow}>
          {AI_DIFFICULTY_OPTIONS.map(difficulty => (
            <button
              type="button"
              key={difficulty}
              className={`${styles.chip} ${settings.difficulty === difficulty ? styles.chipActive : ''}`}
              onClick={() => onChange({ ...settings, difficulty })}
            >
              {difficulty}
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className={styles.settingsLabel}>Question types</span>
        <div className={styles.chipRow}>
          {AI_QUESTION_TYPE_OPTIONS.map(type => {
            const active = settings.questionTypes.includes(type);
            return (
              <button
                type="button"
                key={type}
                className={`${styles.chip} ${active ? styles.chipActive : ''}`}
                onClick={() =>
                  onChange({
                    ...settings,
                    questionTypes: active
                      ? settings.questionTypes.filter(t => t !== type)
                      : [...settings.questionTypes, type],
                  })
                }
              >
                {type === 'MultipleChoice' ? 'Multiple Choice' : 'True / False'}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function NovaAvatar({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  return (
    <div
      className={`${styles.novaAvatar} ${size === 'sm' ? styles.novaAvatarSm : ''} ${
        size === 'lg' ? styles.novaAvatarLg : ''
      }`}
    >
      <span>{NOVA.avatarEmoji}</span>
    </div>
  );
}

export default function AiBattlePage() {
  const navigate = useNavigate();
  const apiRef = useRef(useAiBattleApi());
  const user = useSelector((state: RootState) => state.auth.user);

  const [phase, setPhase] = useState<Phase>('intro');
  const [error, setError] = useState('');
  const [errorContext, setErrorContext] = useState<ErrorContext>(null);

  // Material selection
  const [materialTab, setMaterialTab] = useState<MaterialTab>('lessons');
  const [myQuizSets, setMyQuizSets] = useState<QuizSetDto[]>([]);
  const [quizSetsLoading, setQuizSetsLoading] = useState(true);
  const [quizSetsError, setQuizSetsError] = useState(false);
  const [selectedQuizSetId, setSelectedQuizSetId] = useState<number | null>(null);
  const [customText, setCustomText] = useState('');
  const [materialError, setMaterialError] = useState('');

  // Scope + settings
  const [analysis, setAnalysis] = useState<AiMaterialAnalysis | null>(null);
  const [settings, setSettings] = useState<AiBattleSettings>(DEFAULT_AI_BATTLE_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Editable understanding (seeded from /analyze, sent as guidance to /challenge)
  const [editedTopic, setEditedTopic] = useState('');
  const [editingTopic, setEditingTopic] = useState(false);
  const [editedFocusAreas, setEditedFocusAreas] = useState<string[]>([]);
  const [addingFocus, setAddingFocus] = useState(false);
  const [addingFocusValue, setAddingFocusValue] = useState('');
  const [editingFocusIndex, setEditingFocusIndex] = useState<number | null>(null);
  const [editingFocusValue, setEditingFocusValue] = useState('');

  // Battle
  const [bundle, setBundle] = useState<AiBattleBundle | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [timeLimit, setTimeLimit] = useState(15);
  const [timeLeft, setTimeLeft] = useState(15);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<AiAnswerResult | null>(null);
  const [novaLine, setNovaLine] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [countdownNum, setCountdownNum] = useState(3);
  const [novaScore, setNovaScore] = useState(0);
  const [answerSyncFailed, setAnswerSyncFailed] = useState(false);
  const [degradedMode, setDegradedMode] = useState(false);

  // Result
  const [result, setResult] = useState<AiBattleResult | null>(null);
  const [resultLoading, setResultLoading] = useState(false);
  const [resultError, setResultError] = useState(false);
  const [resultRevealed, setResultRevealed] = useState(false);

  // Generating phase elapsed time (UX: never let the screen sit silently)
  const [generatingAt, setGeneratingAt] = useState<number | null>(null);
  const [generatingElapsed, setGeneratingElapsed] = useState(0);

  // Refs
  const phaseRef = useRef<Phase>('intro');
  const lockedRef = useRef(false);
  const questionStartedAtRef = useRef(0);
  const recordsRef = useRef<AiAnswerRecord[]>([]);
  const scoreRef = useRef(0);
  const materialRef = useRef<{ source: AiMaterialSource; quizSetId: number | null; customText: string }>({
    source: 'QuizSet',
    quizSetId: null,
    customText: '',
  });
  const settingsUsedRef = useRef<AiBattleSettings>(DEFAULT_AI_BATTLE_SETTINGS);
  const editedTopicRef = useRef('');
  const editedFocusAreasRef = useRef<string[]>([]);
  const novaScoreRef = useRef(0);
  const leaderRef = useRef<'you' | 'nova' | null>(null);
  const nearEndShownRef = useRef(false);
  const streakMilestoneShownRef = useRef(0);
  // Analytics (Phase 2B): battle start for DurationSeconds. Set at countdown→battle transition.
  const battleStartedAtRef = useRef<string | null>(null);

  const setPhaseAndRef = (next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  const resetBattleState = useCallback(() => {
    lockedRef.current = false;
    recordsRef.current = [];
    battleStartedAtRef.current = null;
    scoreRef.current = 0;
    novaScoreRef.current = 0;
    leaderRef.current = null;
    nearEndShownRef.current = false;
    streakMilestoneShownRef.current = 0;
    setBundle(null);
    setScore(0);
    setNovaScore(0);
    setSelectedKey(null);
    setFeedback(null);
    setNovaLine(null);
    setAnswerSyncFailed(false);
    setDegradedMode(false);
    setQuestionIndex(0);
    setResult(null);
    setResultLoading(false);
    setResultError(false);
    setResultRevealed(false);
  }, []);

  // Load "My Lessons" (the user's own quiz sets) using existing data patterns.
  const loadQuizSets = useCallback(() => {
    setQuizSetsLoading(true);
    setQuizSetsError(false);
    quizSetApi
      .getMyQuizSets()
      .then(sets => {
        setMyQuizSets(sets);
        setQuizSetsLoading(false);
      })
      .catch(() => {
        setMyQuizSets([]);
        setQuizSetsLoading(false);
        setQuizSetsError(true);
      });
  }, []);

  useEffect(() => {
    loadQuizSets();
  }, [loadQuizSets]);

  const handleStart = async () => {
    const source: AiMaterialSource = materialTab === 'lessons' ? 'QuizSet' : 'Custom';
    const quizSetId = source === 'QuizSet' ? selectedQuizSetId : null;
    const custom = source === 'Custom' ? customText.trim() : null;

    if (source === 'QuizSet' && quizSetId == null) {
      setMaterialError('Pick one of your lessons first.');
      return;
    }
    if (source === 'Custom' && (!custom || custom.length < MIN_CUSTOM_LENGTH)) {
      setMaterialError('Paste at least a few sentences so NOVA has material to work with.');
      return;
    }
    setMaterialError('');
    materialRef.current = { source, quizSetId, customText: custom ?? '' };
    setError('');
    setErrorContext(null);
    setPhaseAndRef('analyzing');

    try {
      const result = await apiRef.current.analyze({
        source,
        quizSetId,
        customText: custom,
      });
      if (!result || typeof result.topic !== 'string') {
        throw new Error('bad-analyze');
      }
      setAnalysis(result);
      // Seed the editable understanding so the player can tweak NOVA's read before generating.
      editedTopicRef.current = result.topic;
      editedFocusAreasRef.current = [...result.focusAreas];
      setEditedTopic(result.topic);
      setEditedFocusAreas([...result.focusAreas]);
      setAddingFocus(false);
      setAddingFocusValue('');
      setEditingFocusIndex(null);
      setEditingFocusValue('');
      setEditingTopic(false);
      setPhaseAndRef('scope');
    } catch (err) {
      setError(getErrorMessage(err) || FALLBACK_ERRORS.analyze);
      setErrorContext('analyze');
      setPhaseAndRef('error');
    }
  };

  useEffect(() => {
    if (phase !== 'generating') return;
    const id = window.setInterval(() => {
      setGeneratingElapsed(generatingAt ? Math.floor((Date.now() - generatingAt) / 1000) : 0);
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, generatingAt]);

  const runChallenge = async () => {
    const material = materialRef.current;
    const activeSettings = { ...settingsUsedRef.current };
    setError('');
    setErrorContext(null);
    setGeneratingAt(Date.now());
    setGeneratingElapsed(0);
    setPhaseAndRef('generating');

    try {
      const nextBundle = await apiRef.current.challenge({
        source: material.source,
        quizSetId: material.quizSetId,
        customText: material.customText || null,
        settings: activeSettings,
        // Player-edited understanding — guidance only; the server keeps grounding in the material.
        topic: editedTopicRef.current.trim() || null,
        focusAreas:
          editedFocusAreasRef.current.length > 0 ? [...editedFocusAreasRef.current] : null,
      });
      if (!isAiBattleBundle(nextBundle)) {
        throw new Error('invalid-bundle');
      }
      setBundle(nextBundle);
      setDegradedMode(nextBundle.generationMode === 'fallback');
      setQuestionIndex(0);
      setTimeLimit(nextBundle.timePerQuestion);
      setTimeLeft(nextBundle.timePerQuestion);
      setCountdownNum(3);
      setNovaLine(novaSpeech.battleStart(nextBundle.topic));
      setPhaseAndRef('countdown');
    } catch (err) {
      setError(getErrorMessage(err) || FALLBACK_ERRORS.challenge);
      setErrorContext('challenge');
      setPhaseAndRef('error');
    }
  };

  const commitTopic = (value: string) => {
    const trimmed = value.trim();
    if (trimmed) {
      editedTopicRef.current = trimmed;
      setEditedTopic(trimmed);
    }
    setEditingTopic(false);
  };

  const startEditFocus = (index: number) => {
    setEditingFocusIndex(index);
    setEditingFocusValue(editedFocusAreasRef.current[index] ?? '');
  };

  const commitFocusEdit = (value: string) => {
    const trimmed = value.trim();
    if (editingFocusIndex !== null) {
      if (trimmed) {
        const next = [...editedFocusAreasRef.current];
        next[editingFocusIndex] = trimmed;
        editedFocusAreasRef.current = next;
        setEditedFocusAreas(next);
      }
      setEditingFocusIndex(null);
      setEditingFocusValue('');
    }
  };

  const removeFocus = (index: number) => {
    const next = editedFocusAreasRef.current.filter((_, i) => i !== index);
    editedFocusAreasRef.current = next;
    setEditedFocusAreas(next);
    if (editingFocusIndex === index) {
      setEditingFocusIndex(null);
      setEditingFocusValue('');
    }
  };

  const commitAddFocus = () => {
    const trimmed = addingFocusValue.trim();
    if (trimmed && !editedFocusAreasRef.current.includes(trimmed)) {
      const next = [...editedFocusAreasRef.current, trimmed];
      editedFocusAreasRef.current = next;
      setEditedFocusAreas(next);
    }
    setAddingFocus(false);
    setAddingFocusValue('');
  };

  const handleGenerate = () => {
    settingsUsedRef.current = settings;
    resetBattleState();
    void runChallenge();
  };

  const handleChallengeAgain = () => {
    resetBattleState();
    void runChallenge();
  };

  const handleExit = () => {
    navigate('/arena', { replace: true });
  };

  // ── Countdown 3 → 2 → 1 → GET READY → battle ──
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (countdownNum > 0) {
      playTick();
      const t = window.setTimeout(() => setCountdownNum(n => n - 1), 800);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => {
      setQuestionIndex(0);
      lockedRef.current = false;
      setSelectedKey(null);
      setFeedback(null);
      setAnswerSyncFailed(false);
      setTimeLeft(timeLimit);
      battleStartedAtRef.current = new Date().toISOString();
      setPhaseAndRef('battle');
    }, 450);
    return () => window.clearTimeout(t);
  }, [phase, countdownNum, timeLimit]);

  const submitForCurrent = useCallback(
    async (chosenKey: string, timeSpent: number) => {
      if (!bundle || lockedRef.current) return;
      const q = bundle.questions[questionIndex];
      if (!q) return;
      lockedRef.current = true;
      setSelectedKey(chosenKey || null);

      const record: AiAnswerRecord = {
        questionIndex: q.index,
        chosenOptionKey: chosenKey,
        timeSpent: Math.max(0, Math.min(Math.round(timeSpent), bundle.timePerQuestion)),
      };
      recordsRef.current = [...recordsRef.current, record];

      // Time ran out — the server recomputes this at /finish; local display only.
      if (!chosenKey) {
        setFeedback({
          battleId: bundle.battleId,
          questionIndex: q.index,
          isCorrect: false,
          gained: 0,
          basePoints: 0,
          speedBonus: 0,
          streakBonus: 0,
          streak: 0,
          totalScore: scoreRef.current,
          reaction: '',
          aiStatus: 'answered',
        });
        setNovaLine(novaSpeech.slow());
        playWrong();
        return;
      }

      try {
        const answer = await apiRef.current.answer({
          battleId: bundle.battleId,
          manifest: bundle.manifest,
          answers: recordsRef.current,
          questionIndex: q.index,
        });
        setFeedback(answer);
        setScore(answer.totalScore);
        scoreRef.current = answer.totalScore;
        // Track NOVA's running score (same seed as /finish) so the player sees a live opponent.
        if (typeof answer.aiScore === 'number') {
          novaScoreRef.current = answer.aiScore;
          setNovaScore(answer.aiScore);
        }
        // Pick the NOVA line: leader change > streak milestone > server reaction.
        const prevLeader = leaderRef.current;
        const nextLeader =
          scoreRef.current > novaScoreRef.current
            ? 'you'
            : novaScoreRef.current > scoreRef.current
            ? 'nova'
            : null;
        leaderRef.current = nextLeader;
        if (nextLeader && nextLeader !== prevLeader) {
          setNovaLine(nextLeader === 'you' ? novaSpeech.takeLead() : novaSpeech.novaLead());
        } else if (answer.streak >= 3 && answer.streak > streakMilestoneShownRef.current) {
          streakMilestoneShownRef.current = answer.streak;
          setNovaLine(novaSpeech.streakMilestone(answer.streak));
        } else {
          setNovaLine(answer.reaction || novaFallbackReaction(answer.isCorrect, answer.streak));
        }
        if (answer.isCorrect) playCorrect();
        else playWrong();
      } catch {
        // Never trap the player: the answer is already recorded locally and the
        // server recomputes it at /finish, so unlock the flow with a warning.
        setAnswerSyncFailed(true);
        setNovaLine('Answer recorded — connection hiccup, carry on.');
      }
    },
    [bundle, questionIndex],
  );

  // Question timer
  useEffect(() => {
    if (phase !== 'battle' || !bundle) return;
    const q = bundle.questions[questionIndex];
    if (!q) return;

    questionStartedAtRef.current = Date.now();
    setTimeLeft(timeLimit);
    const timerId = window.setInterval(() => {
      const remaining = Math.max(
        0,
        Math.ceil((timeLimit * 1000 - (Date.now() - questionStartedAtRef.current)) / 1000),
      );
      setTimeLeft(remaining);
      if (remaining <= 0) {
        window.clearInterval(timerId);
        if (!lockedRef.current) void submitForCurrent('', timeLimit);
      }
    }, 200);
    return () => window.clearInterval(timerId);
  }, [phase, questionIndex, timeLimit, bundle, submitForCurrent]);

  const finalizeBattle = useCallback(async () => {
    if (!bundle) return;
    setPhaseAndRef('result');
    setResultLoading(true);
    setResultError(false);
    try {
      const finalResult = await apiRef.current.finish({
        battleId: bundle.battleId,
        manifest: bundle.manifest,
        answers: recordsRef.current,
        startedAt: battleStartedAtRef.current,
      });
      if (!finalResult || typeof finalResult.yourScore !== 'number') {
        throw new Error('bad-result');
      }
      setResult(finalResult);
      setResultLoading(false);
      setResultRevealed(false);
      if (finalResult.won) playFinal();
      else playWrong();
    } catch {
      setResultLoading(false);
      setResultError(true);
    }
  }, [bundle]);

  const handleSelect = useCallback(
    (key: string) => {
      if (!bundle || lockedRef.current) return;
      const limit = bundle.timePerQuestion;
      const elapsedMs = Date.now() - questionStartedAtRef.current;
      const secondsLeft = Math.max(1, Math.min(limit, Math.ceil((limit * 1000 - elapsedMs) / 1000)));
      const timeSpent = Math.max(0, limit - secondsLeft);
      void submitForCurrent(key, timeSpent);
    },
    [bundle, submitForCurrent],
  );

  const handleNext = useCallback(() => {
    if (!bundle) return;
    const nextIdx = questionIndex + 1;
    setAnswerSyncFailed(false);
    if (nextIdx < bundle.questions.length) {
      setQuestionIndex(nextIdx);
      setSelectedKey(null);
      setFeedback(null);
      lockedRef.current = false;
      if (nextIdx === bundle.questions.length - 1 && !nearEndShownRef.current) {
        nearEndShownRef.current = true;
        setNovaLine(novaSpeech.nearEnd());
      }
    } else {
      void finalizeBattle();
    }
  }, [bundle, questionIndex, finalizeBattle]);

  // Result reveal (brief "BATTLE COMPLETE" overlay before numbers)
  useEffect(() => {
    if (phase !== 'result' || resultRevealed || resultLoading || resultError) return;
    const t = window.setTimeout(() => setResultRevealed(true), 1500);
    return () => window.clearTimeout(t);
  }, [phase, resultRevealed, resultLoading, resultError]);

  const currentQuestion = bundle?.questions[questionIndex];
  const totalQuestions = bundle?.questions.length ?? 0;
  const timerPercent = Math.max(0, Math.min(100, (timeLeft / Math.max(1, timeLimit)) * 100));
  const timerDashOffset = 176 - (176 * timerPercent) / 100;
  const locked = selectedKey !== null || timeLeft <= 0;
  const youName = user?.username ?? 'You';
  const scopeNovaLine = useMemo(() => (analysis ? novaSpeech.scopeReady() : null), [analysis]);

  /* ── Screens ──────────────────────────────────────────────────────── */

  const renderIntro = () => (
    <main className={styles.stage}>
      <div className={styles.introCard}>
        <div className={styles.introHeader}>
          <NovaAvatar size="lg" />
          <div>
            <p className={styles.kicker}>AI BATTLE</p>
            <h1 className={styles.title}>Challenge NOVA</h1>
          </div>
        </div>
        <p className={styles.tagline}>{NOVA.tagline}</p>

        <div className={styles.introRows}>
          <div className={styles.introRow}>
            <span className={styles.introIcon}><BookOpen /></span>
            <p><strong>Pick your material.</strong> Use one of your lessons or paste your own notes.</p>
          </div>
          <div className={styles.introRow}>
            <span className={styles.introIcon}><Brain /></span>
            <p><strong>NOVA builds the battle.</strong> Questions are generated from your material only.</p>
          </div>
          <div className={styles.introRow}>
            <span className={styles.introIcon}><Swords /></span>
            <p><strong>Head-to-head scoring.</strong> Speed and streaks stack points. NOVA never misses.</p>
          </div>
        </div>

        <button type="button" className={styles.primaryButton} onClick={() => setPhaseAndRef('material')}>
          <Sparkles className={styles.btnIcon} />
          Start AI Battle
          <ChevronRight className={styles.btnIcon} />
        </button>
        <button type="button" className={styles.ghostButton} onClick={handleExit}>
          <LogOut className={styles.btnIcon} />
          Back to Arena
        </button>
      </div>
    </main>
  );

  const renderMaterial = () => (
    <main className={styles.stage}>
      <div className={styles.materialCard}>
        <button type="button" className={styles.ghostButton} onClick={() => setPhaseAndRef('intro')}>
          <ArrowLeft className={styles.btnIcon} />
          Back
        </button>
        <p className={styles.kicker}>STEP 1 OF 3</p>
        <h1 className={styles.screenTitle}>Choose your material</h1>

        <div className={styles.tabs}>
          <button
            type="button"
            className={`${styles.tab} ${materialTab === 'lessons' ? styles.tabActive : ''}`}
            onClick={() => {
              setMaterialTab('lessons');
              setMaterialError('');
            }}
          >
            <BookOpen className={styles.tabIcon} />
            My Lessons
          </button>
          <button
            type="button"
            className={`${styles.tab} ${materialTab === 'custom' ? styles.tabActive : ''}`}
            onClick={() => {
              setMaterialTab('custom');
              setMaterialError('');
            }}
          >
            <FileText className={styles.tabIcon} />
            Custom Material
          </button>
        </div>

        {materialTab === 'lessons' && (
          <div className={styles.lessonPane}>
            {quizSetsLoading && (
              <div className={styles.lessonSkeleton}>
                <div /><div /><div />
              </div>
            )}
            {!quizSetsLoading && quizSetsError && (
              <div className={styles.inlineAlert}>
                <WifiOff />
                <p>Couldn’t load your lessons.</p>
                <button type="button" className={styles.miniButton} onClick={loadQuizSets}>Retry</button>
              </div>
            )}
            {!quizSetsLoading && !quizSetsError && myQuizSets.length === 0 && (
              <div className={styles.inlineAlert}>
                <BookOpen />
                <p>No lessons yet. Create a quiz set under Quiz Sets, or paste custom material.</p>
              </div>
            )}
            {!quizSetsLoading && !quizSetsError && myQuizSets.length > 0 && (
              <div className={styles.lessonGrid}>
                {myQuizSets.map(quizSet => {
                  const count = quizSet.totalQuestions ?? quizSet.questionCount ?? 0;
                  const category = quizSet.categoryName ?? quizSet.category?.name ?? 'Lesson';
                  const selected = selectedQuizSetId === quizSet.id;
                  return (
                    <button
                      type="button"
                      key={quizSet.id}
                      className={`${styles.lessonCard} ${selected ? styles.lessonCardActive : ''}`}
                      onClick={() => {
                        setSelectedQuizSetId(quizSet.id);
                        setMaterialError('');
                      }}
                    >
                      <span className={styles.lessonCheck}>{selected && <Check />}</span>
                      <h3>{quizSet.title}</h3>
                      <p>{quizSet.description || category}</p>
                      <span className={styles.lessonMeta}>
                        <span>{category}</span>
                        <span>{count} questions</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {materialTab === 'custom' && (
          <div className={styles.customPane}>
            <textarea
              className={styles.customTextarea}
              value={customText}
              onChange={e => {
                setCustomText(e.target.value);
                setMaterialError('');
              }}
              placeholder="Paste your notes, a lesson summary, or any text you want to be tested on…&#10;&#10;Tip: 3–5 paragraphs give NOVA the most to work with."
              rows={7}
              maxLength={12000}
            />
            <p className={styles.muted}>{customText.length} characters</p>
          </div>
        )}

        <button
          type="button"
          className={`${styles.settingsToggle} ${settingsOpen ? styles.settingsToggleOpen : ''}`}
          onClick={() => setSettingsOpen(o => !o)}
        >
          <Settings2 className={styles.btnIcon} />
          Battle Settings
          <ChevronRight className={`${styles.btnIcon} ${settingsOpen ? styles.chevronUp : ''}`} />
        </button>
        {settingsOpen && <SettingsEditor settings={settings} onChange={next => setSettings(next)} />}

        {materialError && (
          <div className={styles.formError}>
            <AlertTriangle className={styles.btnIcon} />
            {materialError}
          </div>
        )}

        <button type="button" className={styles.primaryButton} onClick={() => void handleStart()}>
          <Brain className={styles.btnIcon} />
          Let NOVA Analyze
        </button>
      </div>
    </main>
  );

  const renderAnalyzing = () => (
    <main className={styles.stage}>
      <div className={styles.progressWrap}>
        <NovaAvatar size="lg" />
        <div className={styles.scanner}>
          <div className={styles.scanLine} />
        </div>
        <h1 className={styles.screenTitle}>{novaLoadingLine('analyze')}</h1>
        <p className={styles.muted}>NOVA is marking the weak spots in your material.</p>
      </div>
    </main>
  );

  const renderScope = () => {
    if (!analysis) return renderAnalyzing();
    const qualityLabel =
      analysis.quality === 'rich'
        ? 'Rich material'
        : analysis.quality === 'invalid'
        ? 'Hardly usable'
        : 'Limited material';
    const qualityClass =
      analysis.quality === 'rich'
        ? styles.qualityRich
        : analysis.quality === 'invalid'
        ? styles.qualityInvalid
        : styles.qualityLimited;

    return (
      <main className={styles.stage}>
        <div className={styles.materialCard}>
          <button type="button" className={styles.ghostButton} onClick={() => setPhaseAndRef('material')}>
            <ArrowLeft className={styles.btnIcon} />
            Change material
          </button>
          <p className={styles.kicker}>STEP 2 OF 3</p>
          <h1 className={styles.screenTitle}>Battle scope</h1>

          <div className={styles.novaBubble}>
            <Bot className={styles.novaBubbleIcon} />
            {scopeNovaLine}
          </div>

          <div className={styles.scopeRow}>
            <span className={styles.scopeLabel}>Topic</span>
            {editingTopic ? (
              <input
                className={styles.scopeEditInput}
                value={editedTopic}
                onChange={e => setEditedTopic(e.target.value)}
                onBlur={() => commitTopic(editedTopic)}
                onKeyDown={e => {
                  if (e.key === 'Enter') commitTopic(editedTopic);
                  if (e.key === 'Escape') {
                    setEditedTopic(editedTopicRef.current);
                    setEditingTopic(false);
                  }
                }}
                autoFocus
                aria-label="Edit topic"
              />
            ) : (
              <div className={styles.scopeTopicRow}>
                <strong className={styles.scopeTopic}>{editedTopic}</strong>
                <button
                  type="button"
                  className={styles.miniIconButton}
                  onClick={() => setEditingTopic(true)}
                  aria-label="Edit topic"
                >
                  <Pencil />
                </button>
              </div>
            )}
          </div>

          <div className={styles.scopeRow}>
            <span className={styles.scopeLabel}>Focus areas</span>
            <div className={styles.chipRow}>
              {editedFocusAreas.map((area, index) =>
                editingFocusIndex === index ? (
                  <input
                    key={`edit-${index}`}
                    className={styles.scopeEditInput}
                    value={editingFocusValue}
                    onChange={e => setEditingFocusValue(e.target.value)}
                    onBlur={() => commitFocusEdit(editingFocusValue)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') commitFocusEdit(editingFocusValue);
                      if (e.key === 'Escape') {
                        setEditingFocusIndex(null);
                        setEditingFocusValue('');
                      }
                    }}
                    autoFocus
                    aria-label="Edit focus area"
                  />
                ) : (
                  <span key={`${area}-${index}`} className={styles.chipStatic}>
                    <Target className={styles.chipStaticIcon} />
                    {area}
                    <button
                      type="button"
                      className={styles.chipEditIcon}
                      onClick={() => startEditFocus(index)}
                      aria-label={`Edit focus area: ${area}`}
                    >
                      <Pencil />
                    </button>
                    <button
                      type="button"
                      className={styles.chipRemoveIcon}
                      onClick={() => removeFocus(index)}
                      aria-label={`Remove focus area: ${area}`}
                    >
                      <X />
                    </button>
                  </span>
                ),
              )}
              {addingFocus ? (
                <input
                  className={styles.scopeEditInput}
                  value={addingFocusValue}
                  onChange={e => setAddingFocusValue(e.target.value)}
                  onBlur={commitAddFocus}
                  onKeyDown={e => {
                    if (e.key === 'Enter') commitAddFocus();
                    if (e.key === 'Escape') {
                      setAddingFocus(false);
                      setAddingFocusValue('');
                    }
                  }}
                  placeholder="Add a focus area"
                  autoFocus
                  aria-label="Add focus area"
                />
              ) : (
                <button type="button" className={styles.chipAdd} onClick={() => setAddingFocus(true)}>
                  <Plus />
                  Add focus area
                </button>
              )}
            </div>
            <p className={styles.muted}>
              Your edits steer emphasis — NOVA still grounds questions in your material.
            </p>
          </div>

          <div className={styles.scopeRow}>
            <span className={styles.scopeLabel}>Quality</span>
            <span className={`${styles.qualityBadge} ${qualityClass}`}>{qualityLabel}</span>
          </div>

          {analysis.messages.length > 0 && (
            <div className={styles.scopeMessages}>
              {analysis.messages.map((message, index) => (
                <p key={index}>{message}</p>
              ))}
            </div>
          )}

          <button
            type="button"
            className={`${styles.settingsToggle} ${settingsOpen ? styles.settingsToggleOpen : ''}`}
            onClick={() => setSettingsOpen(o => !o)}
          >
            <Settings2 className={styles.btnIcon} />
            Adjust Battle Settings
            <ChevronRight className={`${styles.btnIcon} ${settingsOpen ? styles.chevronUp : ''}`} />
          </button>
          {settingsOpen && <SettingsEditor settings={settings} onChange={next => setSettings(next)} />}

          <button type="button" className={styles.primaryButton} onClick={handleGenerate}>
            <Swords className={styles.btnIcon} />
            Generate Battle
          </button>
        </div>
      </main>
    );
  };

  const renderGenerating = () => {
    const elapsed = generatingElapsed;
    const minutes = Math.floor(elapsed / 60);
    const seconds = elapsed % 60;
    const elapsedLabel = minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
    const status = elapsed < 15
      ? 'NOVA is drafting your questions…'
      : elapsed < 60
        ? 'Still going — the harder the set, the longer NOVA thinks…'
        : 'NOVA is still writing — most sets finish within 1–3 minutes.';
    return (
      <main className={styles.stage}>
        <div className={styles.progressWrap}>
          <NovaAvatar size="lg" />
          <div className={styles.scanner}>
            <div className={styles.scanLine} />
          </div>
          <h1 className={styles.screenTitle}>{novaLoadingLine('generate')}</h1>
          <p className={styles.muted}>{status}</p>
          <p className={styles.generatingElapsed} role="status">
            Taking longer than usual? NOVA is still working — {elapsedLabel} elapsed.
          </p>
        </div>
      </main>
    );
  };

  const renderCountdown = () => {
    if (!bundle) return renderGenerating();
    return (
      <div className={styles.countdownOverlay}>
        <div className={styles.countdownRadial} />
        {degradedMode && (
          <div className={`${styles.degradedBanner} ${styles.degradedBannerOverlay}`} role="status">
            <WifiOff className={styles.degradedBannerIcon} />
            <p>
              <strong>Offline mode.</strong> NOVA couldn’t reach the AI engine, so this battle was
              generated from the built-in engine.
            </p>
          </div>
        )}
        <div className={styles.countdownContent} aria-live="assertive" role="status">
          {countdownNum > 0 ? (
            <div key={countdownNum} className={styles.countdownNumber}>{countdownNum}</div>
          ) : (
            <div className={styles.getReadyText}>GET READY!</div>
          )}
        </div>
        <p className={styles.countdownTopic}>{bundle.topic}</p>
      </div>
    );
  };

  const renderBattle = () => {
    if (!bundle || !currentQuestion) return renderCountdown();
    return (
      <>
        <header className={styles.battleHeader}>
          <div className={styles.brandCluster}>
            <strong>QuizArena</strong>
            <span />
            <p>AI Battle · {bundle.topic}</p>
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
          <div className={styles.scoreCluster} aria-live="polite">
            <small>Score</small>
            <strong>{formatScore(score)}</strong>
          </div>
        </header>

        <section className={styles.progressTrack}>
          <div
            className={styles.progressFill}
            style={{
              width: `${totalQuestions > 0 ? ((questionIndex + (feedback || answerSyncFailed ? 1 : 0)) / totalQuestions) * 100 : 0}%`,
            }}
          />
        </section>

        <header className={styles.versusStrip}>
          <div className={styles.vsChip}>
            <span className={styles.youAvatar}>YOU</span>
            <span>{youName}</span>
            <em className={leaderRef.current === 'you' ? styles.vsYouLead : undefined}>
              {formatScore(score)}
            </em>
            {leaderRef.current === 'you' && <span className={styles.leadTag}>AHEAD</span>}
          </div>
          <div className={styles.stripStatus}>
            <span className={styles.qIndicator}>
              Q{questionIndex + 1} / {totalQuestions}
            </span>
            {feedback && (
              <span className={feedback.isCorrect ? styles.stripCorrect : styles.stripWrong}>
                {feedback.isCorrect ? `✓ CORRECT +${feedback.gained}` : '✗ WRONG'}
              </span>
            )}
            {answerSyncFailed && (
              <span className={styles.stripNote}><WifiOff /> {FALLBACK_ERRORS.answer}</span>
            )}
          </div>
          <div className={`${styles.vsChip} ${styles.vsChipNova}`}>
            <span className={styles.novaChipAvatar}>{NOVA.avatarEmoji}</span>
            <span>{NOVA.name}</span>
            <em className={leaderRef.current === 'nova' ? styles.vsNovaLead : undefined}>
              {formatScore(novaScore)}
            </em>
            {leaderRef.current === 'nova' && <span className={styles.leadTag}>AHEAD</span>}
            {leaderRef.current === 'you' && <span className={styles.leadTag}>BEHIND</span>}
            {!leaderRef.current && <span className={styles.leadTag}>TIED</span>}
          </div>
        </header>

        {degradedMode && (
          <div className={styles.degradedBanner} role="status">
            <WifiOff className={styles.degradedBannerIcon} />
            <p>
              <strong>Offline mode.</strong> NOVA couldn’t reach the AI engine, so this battle was
              generated from the built-in engine. It’s still grounded in your material and graded
              normally.
            </p>
          </div>
        )}

        {novaLine && (
          <div className={styles.novaBubble}>
            <Bot className={styles.novaBubbleIcon} />
            {novaLine}
          </div>
        )}

        <main className={styles.battleLayout}>
          <section className={styles.questionCard}>
            {currentQuestion.imageUrl && (
              <div className={styles.questionImage}>
                <img src={currentQuestion.imageUrl} alt="" />
              </div>
            )}
            <div className={styles.questionBody}>
              <span className={styles.difficultyBadge}>{getDifficultyLabel(currentQuestion.difficulty)}</span>
              <h1><MathMarkdown text={currentQuestion.questionText} inline /></h1>
              {currentQuestion.statement &&
                currentQuestion.statement.trim().toLowerCase() !==
                  currentQuestion.questionText.trim().toLowerCase() && (
                  <p className={styles.statementLine}><MathMarkdown text={currentQuestion.statement} inline /></p>
                )}
              {feedback && (
                <div className={`${styles.feedbackBubble} ${feedback.isCorrect ? styles.feedbackCorrect : styles.feedbackWrong}`}>
                  <span className={styles.feedbackIcon}>{feedback.isCorrect ? '✓' : '✗'}</span>
                  <strong>{feedback.isCorrect ? 'CORRECT' : 'WRONG'}</strong>
                  <em>{feedback.isCorrect ? `+${feedback.gained}` : '+0'}</em>
                  {feedback.streak >= 2 && (
                    <small>🔥 {feedback.streak} STREAK {feedback.streakBonus > 0 ? `(+${feedback.streakBonus})` : ''}</small>
                  )}
                </div>
              )}
              {!feedback && timeLeft <= 0 && !answerSyncFailed && <p className={styles.muted}>Time expired…</p>}
              {!feedback && !answerSyncFailed && selectedKey !== null && timeLeft > 0 && (
                <p className={styles.muted}>Locked in — NOVA is grading…</p>
              )}
              {answerSyncFailed && (
                <p className={styles.muted}>
                  Your answer was saved locally and will be graded when the battle finishes.
                </p>
              )}
            </div>
          </section>

          <section className={styles.answerGrid}>
            {currentQuestion.options.slice(0, 8).map(option => {
              const selected = selectedKey === option.key;
              return (
                <button
                  type="button"
                  key={`${option.id}-${option.key}`}
                  className={`${styles.answerCard} ${selected ? styles.answerCardSelected : ''}`}
                  onClick={() => handleSelect(option.key)}
                  disabled={locked}
                >
                  <span className={styles.answerKey}>{option.key}</span>
                  <span className={styles.answerText}><MathMarkdown text={option.text} inline /></span>
                  {selected && <span className={styles.answerCheck}>✓</span>}
                </button>
              );
            })}
          </section>

          <section className={styles.statusRow}>
            {(feedback || answerSyncFailed) && (
              <button type="button" className={styles.continueButton} onClick={handleNext} autoFocus>
                {questionIndex + 1 < totalQuestions ? (
                  <>Next Question <ChevronRight className={styles.btnIcon} /></>
                ) : (
                  <>Finish <Swords className={styles.btnIcon} /></>
                )}
              </button>
            )}
            {!feedback && !answerSyncFailed && locked && timeLeft <= 0 && <p className={styles.muted}>Grading this one…</p>}
          </section>
        </main>
      </>
    );
  };

  const renderResult = () => {
    if (resultLoading) {
      return (
        <main className={styles.stage}>
          <div className={styles.progressWrap}>
            <NovaAvatar size="lg" />
            <div className={styles.scanner}>
              <div className={styles.scanLine} />
            </div>
            <h1 className={styles.screenTitle}>Tallying the battle…</h1>
            <p className={styles.muted}>NOVA is reviewing your answers.</p>
          </div>
        </main>
      );
    }
    if (resultError) {
      return (
        <main className={styles.stage}>
          <div className={styles.materialCard}>
            <p className={styles.kicker}>RESULT</p>
            <h1 className={styles.screenTitle}>Couldn’t finalize the result</h1>
            <p className={styles.muted}>{FALLBACK_ERRORS.finish}</p>
            <button type="button" className={styles.primaryButton} onClick={() => void finalizeBattle()}>
              <RotateCcw className={styles.btnIcon} />
              Try again
            </button>
            <button type="button" className={styles.ghostButton} onClick={handleExit}>
              <LogOut className={styles.btnIcon} />
              Back to Arena
            </button>
          </div>
        </main>
      );
    }
    if (!result) return renderBattleScreenFallback();

    const winLabel = result.draw ? 'DRAW' : result.won ? 'VICTORY' : 'DEFEAT';
    const winClass = result.draw ? styles.outcomeDraw : result.won ? styles.outcomeWin : styles.outcomeLose;
    const winSubLabel = result.draw ? 'Evenly matched!' : result.won ? 'You outscored NOVA!' : 'NOVA takes this one';
    const novaAccuracy = Math.round((result.aiScore / Math.max(1, result.yourScore + result.aiScore)) * 100);

    return (
      <main className={`${styles.resultStage} ${winClass}`}>
        {!resultRevealed && (
          <div className={styles.resultRevealOverlay}>
            <div className={styles.resultRevealContent}>
              <p className={styles.kicker}>BATTLE COMPLETE</p>
              <div className={styles.resultRevealIcon}><Swords /></div>
              <p className={styles.resultRevealSubtext}>Calculating results…</p>
            </div>
          </div>
        )}

        <section className={styles.outcomeBanner}>
          {result.won && <div className={styles.victoryGlow} />}
          <p className={styles.kicker}>Match Complete</p>
          <h1 className={styles.outcomeTitle}>{winLabel}</h1>
          <p className={styles.outcomeSubLabel}>{winSubLabel}</p>
        </section>

        <div className={styles.resultLayout}>
          <div className={styles.resultMain}>
            <section className={styles.playerCompare}>
              <div className={`${styles.playerCard} ${result.won && !result.draw ? styles.playerWinner : ''}`}>
                <span className={styles.playerYouLabel}>YOU</span>
                <span className={styles.playerName}>{youName}</span>
                <strong className={styles.playerScore}>{formatScore(result.yourScore)}</strong>
                <div className={styles.playerAccRow}>
                  <div className={styles.accBarTrack}>
                    <div className={styles.accBarFillYou} style={{ width: `${Math.round(result.accuracy * 100)}%` }} />
                  </div>
                  <span className={styles.playerAcc}>{formatAccuracy(result.accuracy)}</span>
                </div>
              </div>
              <div className={styles.vsDivider}>
                <div className={styles.vsDividerLine} />
                <div className={styles.vsIconWrap}><Swords className={styles.vsIconSvg} /></div>
                <div className={styles.vsDividerLine} />
              </div>
              <div className={`${styles.playerCard} ${!result.won && !result.draw ? styles.playerWinner : ''}`}>
                <span className={styles.playerYouLabel}>{NOVA.name}</span>
                <span className={styles.playerName}>AI Opponent</span>
                <strong className={styles.playerScore}>{formatScore(result.aiScore)}</strong>
                <div className={styles.playerAccRow}>
                  <div className={styles.accBarTrack}>
                    <div className={styles.accBarFillNova} style={{ width: `${novaAccuracy}%` }} />
                  </div>
                  <span className={styles.playerAcc}>{novaAccuracy}%</span>
                </div>
              </div>
            </section>

            <section className={styles.statChips}>
              <div className={styles.statChip}>
                <div className={`${styles.chipIconWrap} ${styles.chipAmber}`}><Zap className={styles.chipIconSvg} /></div>
                <div>
                  <small>XP Earned</small>
                  <strong className={styles.xpValue}>+{result.xpGained}</strong>
                </div>
              </div>
              <div className={styles.statChip}>
                <div className={`${styles.chipIconWrap} ${styles.chipOrange}`}><Flame className={styles.chipIconSvg} /></div>
                <div>
                  <small>Best Streak</small>
                  <strong>{result.bestStreak}</strong>
                </div>
              </div>
              <div className={styles.statChip}>
                <div className={`${styles.chipIconWrap} ${styles.chipBlue}`}><GraduationCap className={styles.chipIconSvg} /></div>
                <div>
                  <small>Questions</small>
                  <strong>{result.questionsAnswered}</strong>
                </div>
              </div>
            </section>

            {result.aiPerformance && (
              <section className={styles.aiPerformance}>
                <Bot className={styles.aiPerfIcon} />
                <p>{NOVA.name}: {result.aiPerformance}</p>
              </section>
            )}

            {(result.insights?.strongAreas?.length > 0 || result.insights?.weakAreas?.length > 0) && (
              <section className={styles.insights}>
                {result.insights.strongAreas.length > 0 && (
                  <div className={styles.insightGroup}>
                    <span className={`${styles.insightLabel} ${styles.insightStrong}`}>Strong areas</span>
                    <div className={styles.chipRow}>
                      {result.insights.strongAreas.map(area => (
                        <span key={area} className={styles.chipStatic}><Target className={styles.chipStaticIcon} />{area}</span>
                      ))}
                    </div>
                  </div>
                )}
                {result.insights.weakAreas.length > 0 && (
                  <div className={styles.insightGroup}>
                    <span className={`${styles.insightLabel} ${styles.insightWeak}`}>Weak areas</span>
                    <div className={styles.chipRow}>
                      {result.insights.weakAreas.map(area => (
                        <span key={area} className={`${styles.chipStatic} ${styles.chipStaticWeak}`}>
                          <AlertTriangle className={styles.chipStaticIcon} />{area}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

            <section className={styles.resultActions}>
              <button type="button" className={`${styles.primaryButton} ${styles.rematchBtn}`} onClick={handleChallengeAgain}>
                <RotateCcw className={styles.btnIcon} />
                Challenge Again
              </button>
              <button type="button" className={`${styles.secondaryButton} ${styles.reviewBtn}`} onClick={() => setPhaseAndRef('review')}>
                <BookOpen className={styles.btnIcon} />
                Review Answers
              </button>
              <button type="button" className={`${styles.ghostButton} ${styles.exitBtn}`} onClick={handleExit}>
                <LogOut className={styles.btnIcon} />
                Exit
              </button>
            </section>
          </div>
        </div>
      </main>
    );
  };

  const renderBattleScreenFallback = () => (
    <main className={styles.stage}>
      <div className={styles.materialCard}>
        <p className={styles.kicker}>AI BATTLE</p>
        <h1 className={styles.screenTitle}>No active battle</h1>
        <button type="button" className={styles.primaryButton} onClick={handleExit}>
          <LogOut className={styles.btnIcon} />
          Back to Arena
        </button>
      </div>
    </main>
  );

  const renderReview = () => {
    if (!result) return renderResult();
    return (
      <main className={styles.reviewStage}>
        <header className={styles.reviewHeader}>
          <button type="button" className={styles.ghostButton} onClick={() => setPhaseAndRef('result')}>
            <ArrowLeft className={styles.btnIcon} />
            Results
          </button>
          <div>
            <p className={styles.kicker}>Answer Review</p>
            <h1 className={styles.screenTitle}>Learn from every miss</h1>
          </div>
        </header>

        <div className={styles.reviewList}>
          {result.review.map((item, index) => {
            const isAnswered = item.chosenOptionKey !== '';
            const isCorrect = isAnswered && item.isCorrect;
            return (
              <article key={`${item.questionIndex}-${index}`} className={styles.reviewCard}>
                <div className={styles.reviewCardTop}>
                  <span>Question {index + 1}</span>
                  <strong className={isCorrect ? styles.correctText : styles.wrongText}>
                    {!isAnswered ? 'Skipped' : isCorrect ? 'Correct' : 'Missed'}
                  </strong>
                </div>
                <h2><MathMarkdown text={item.questionText} inline /></h2>
                {item.statement &&
                  item.statement.trim().toLowerCase() !==
                    item.questionText.trim().toLowerCase() && (
                    <p className={styles.statementLine}><MathMarkdown text={item.statement} inline /></p>
                  )}
                <div className={styles.reviewOptions}>
                  {item.allOptions.map(option => {
                    const isChosen = option.key === item.chosenOptionKey;
                    const isCorrectKey = option.key === item.correctOptionKey;
                    return (
                      <div
                        key={`${option.id}-${option.key}`}
                        className={`${styles.reviewOption} ${isCorrectKey ? styles.reviewOptionCorrect : ''} ${isChosen && !isCorrectKey ? styles.reviewOptionWrong : ''}`}
                      >
                        <span>{option.key}</span>
                        <p><MathMarkdown text={option.text} inline /></p>
                      </div>
                    );
                  })}
                </div>
                {item.explanationText && <p className={styles.explanation}><MathMarkdown text={item.explanationText} inline /></p>}
                <small>Answered in {item.timeSpent}s{item.sourceRef ? ` · ${item.sourceRef}` : ''}</small>
              </article>
            );
          })}
        </div>

        <div className={styles.reviewFooter}>
          <button type="button" className={styles.primaryButton} onClick={handleChallengeAgain}>
            <RotateCcw className={styles.btnIcon} />
            Challenge Again
          </button>
          <button type="button" className={styles.ghostButton} onClick={handleExit}>
            <LogOut className={styles.btnIcon} />
            Exit to Arena
          </button>
        </div>
      </main>
    );
  };

  const renderError = () => (
    <main className={styles.stage}>
      <div className={styles.materialCard}>
        <p className={styles.kicker}>AI BATTLE</p>
        <h1 className={styles.screenTitle}>The battle hit a wall</h1>
        <p className={styles.muted}>{error}</p>
        <div className={styles.errorActions}>
          {errorContext === 'analyze' && (
            <button type="button" className={styles.primaryButton} onClick={() => void handleStart()}>
              <RotateCcw className={styles.btnIcon} />
              Try Again
            </button>
          )}
          {errorContext === 'challenge' && (
            <button type="button" className={styles.primaryButton} onClick={() => void runChallenge()}>
              <RotateCcw className={styles.btnIcon} />
              Try Again
            </button>
          )}
          <button type="button" className={styles.ghostButton} onClick={() => setPhaseAndRef('material')}>
            <FileText className={styles.btnIcon} />
            Change Material
          </button>
          <button type="button" className={styles.ghostButton} onClick={handleExit}>
            <LogOut className={styles.btnIcon} />
            Back to Arena
          </button>
        </div>
      </div>
    </main>
  );

  const root = (
    <div className={styles.root}>
      <div className={styles.backdrop} />
      {phase === 'intro' && renderIntro()}
      {phase === 'material' && renderMaterial()}
      {phase === 'analyzing' && renderAnalyzing()}
      {phase === 'scope' && renderScope()}
      {phase === 'generating' && renderGenerating()}
      {phase === 'countdown' && renderCountdown()}
      {phase === 'battle' && renderBattle()}
      {phase === 'result' && renderResult()}
      {phase === 'review' && renderReview()}
      {phase === 'error' && renderError()}
    </div>
  );

  return createPortal(root, document.body);
}