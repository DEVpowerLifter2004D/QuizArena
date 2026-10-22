import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { quizSetApi, type QuestionDto } from '../api/quizSetApi';
import { persistStudySession, newStudyClientKey, type StudyAnswerInput } from '../api/studySessionApi';
import StudyShell from './StudyShell';

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

type Verdict = 'correct' | 'wrong' | null;

export default function SmartPracticePage() {
  const navigate = useNavigate();
  const { quizSetId } = useParams();
  const location = useLocation();
  const passedQuestions = (location.state as { wrongQuestions?: QuestionDto[] } | null)?.wrongQuestions;
  // Phase 2C: recommendations preload through the same mechanism (AnalyticsPage
  // navigates here with recommendedQuestions grouped to this quiz set).
  const recommendedQuestions = (location.state as { recommendedQuestions?: QuestionDto[] } | null)?.recommendedQuestions;
  const initialQuestions =
    passedQuestions && passedQuestions.length > 0
      ? passedQuestions
      : recommendedQuestions && recommendedQuestions.length > 0
        ? recommendedQuestions
        : null;

  const [allQuestions, setAllQuestions] = useState<QuestionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [queue, setQueue] = useState<QuestionDto[]>([]);
  const [index, setIndex] = useState(0);
  const [verdict, setVerdict] = useState<Verdict>(null);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [hintOpen, setHintOpen] = useState(false);
  const [masteredCount, setMasteredCount] = useState(0);
  const [totalWrong, setTotalWrong] = useState(0);
  const [sessionComplete, setSessionComplete] = useState(false);

  // Phase 2A: persistence bookkeeping (no UX impact). Every graded submission is
  // buffered here; the whole pass is POSTed once when the pass completes.
  // TimeSpent is not measured on this page today, so it is sent as null
  // (never fabricated) — see StudyAnswerInput.timeSpentSeconds.
  const attemptsRef = useRef(new Map<number, string[][]>());
  const startedAtRef = useRef<string | null>(null);
  const clientKeyRef = useRef<string | null>(null);
  const trackSentRef = useRef(false);
  // Final audit: in-flight persist promise. Completion-screen buttons await it
  // (bounded) before navigating so the finished pass survives instant taps.
  const pendingPersistRef = useRef<Promise<void> | null>(null);

  const question = queue[index];
  const isMulti = question?.questionType === 'MultipleCorrect';
  const total = queue.length;

  const correctKeySet = useMemo(
    () => new Set((question?.options ?? []).filter(o => o.isCorrect).map(o => o.key)),
    [question],
  );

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

    const init = async () => {
      try {
        if (initialQuestions && initialQuestions.length > 0) {
          if (active) {
            setQueue([...initialQuestions]);
            setTotalWrong(initialQuestions.length);
            startedAtRef.current = new Date().toISOString();
          }
        } else {
          const data = await quizSetApi.getPracticeQuestions(setId);
          if (active) {
            setQueue([...data]);
            setTotalWrong(data.length);
            startedAtRef.current = new Date().toISOString();
          }
        }
      } catch {
        if (active) setError('Không thể tải câu hỏi.');
      } finally {
        if (active) setLoading(false);
      }
    };
    init();
    return () => { active = false; };
  }, [quizSetId, initialQuestions]);

  const toggleOption = useCallback((key: string) => {
    if (verdict) return;
    setSelectedKeys(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, [verdict]);

  const grade = useCallback((keys: string[]) => {
    if (!question || verdict) return;
    const chosenSet = new Set(keys);
    const isCorrect = chosenSet.size === correctKeySet.size && [...chosenSet].every(k => correctKeySet.has(k));

    // Phase 2A: buffer every graded submission for persistence (AttemptNo is the
    // 1-based position of this question's submission within the pass).
    if (question.id) {
      const list = attemptsRef.current.get(question.id) ?? [];
      list.push([...keys]);
      attemptsRef.current.set(question.id, list);
    }

    if (isCorrect) {
      setVerdict('correct');
      setMasteredCount(c => c + 1);
    } else {
      setVerdict('wrong');
    }
  }, [question, correctKeySet, verdict]);

  const handleContinue = useCallback(() => {
    setVerdict(null);
    setSelectedKeys(new Set());
    setHintOpen(false);

    if (verdict === 'correct') {
      const newQueue = queue.filter((_, i) => i !== index);
      if (newQueue.length === 0) {
        setSessionComplete(true);
      } else {
        setQueue(newQueue);
        setIndex(i => i >= newQueue.length ? 0 : i);
      }
    } else {
      if (index < queue.length - 1) {
        setIndex(i => i + 1);
      } else {
        setIndex(0);
      }
    }
  }, [verdict, queue, index]);

  useEffect(() => {
    if (verdict !== 'wrong') return;
    const timer = window.setTimeout(handleContinue, 1200);
    return () => window.clearTimeout(timer);
  }, [verdict, handleContinue]);

  // Phase 2A: persist the completed pass (fire-and-forget, exactly once).
  // Retry-then-correct flows are preserved as AttemptNo 1..n within the payload;
  // cross-pass sequencing is derived server-side into LearningEvent.AttemptNo.
  useEffect(() => {
    if (!sessionComplete || trackSentRef.current) return;
    trackSentRef.current = true;
    if (!clientKeyRef.current) clientKeyRef.current = newStudyClientKey();
    const setId = Number(quizSetId);
    if (!Number.isFinite(setId) || setId <= 0 || !startedAtRef.current) return;
    const answers: StudyAnswerInput[] = [];
    attemptsRef.current.forEach((lists, questionId) => {
      lists.forEach((keys, i) => {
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
    // Fire immediately (usual case: user reads the screen for seconds), but keep
    // the promise so completion buttons can await it before navigating away.
    // The noop catch avoids unhandled rejections; buttons await the same promise.
    const pending = persistStudySession({
      clientKey: clientKeyRef.current,
      mode: 'SMART_PRACTICE',
      quizSetId: setId,
      startedAt: startedAtRef.current,
      answers,
    });
    pendingPersistRef.current = pending;
    pending.catch(() => {});
  }, [sessionComplete, quizSetId]);

  // Final audit: await in-flight persistence (max ~2s) before leaving, so an
  // instant tap right after finishing cannot drop the pass. Failures and
  // timeouts still navigate — persistence never blocks UX.
  const flushThenNavigate = (go: () => void) => async () => {
    try {
      await Promise.race([
        pendingPersistRef.current ?? Promise.resolve(),
        new Promise(resolve => window.setTimeout(resolve, 2000)),
      ]);
    } catch {
      /* persistence failure must not block navigation */
    }
    go();
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (loading || error || sessionComplete) return;
      const target = e.target as HTMLElement;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable) return;

      if (verdict) {
        const isModifierOnly = ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'NumLock'].includes(e.key);
        if (!isModifierOnly && !e.ctrlKey && !e.altKey && !e.metaKey && !/^F\d{1,2}$/.test(e.key)) {
          e.preventDefault();
          handleContinue();
        }
        return;
      }

      if (e.key === 'Enter' && isMulti && selectedKeys.size > 0) {
        e.preventDefault();
        grade([...selectedKeys]);
        return;
      }

      const optIdx = resolveOptionIndex(e.key);
      if (optIdx >= 0 && optIdx < (question?.options?.length || 0)) {
        e.preventDefault();
        // Phase 2A fix: single-choice previously never graded (no continue path —
        // verdict stayed null forever). Mirror Learn mode: grade immediately.
        if (isMulti) toggleOption(OPTION_KEYS[optIdx]);
        else grade([OPTION_KEYS[optIdx]]);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [loading, error, sessionComplete, verdict, handleContinue, isMulti, selectedKeys, grade, toggleOption, question]);

  function resolveOptionIndex(key: string): number {
    const lower = key.toLowerCase();
    const idx = OPTION_KEYS.findIndex(k => k.toLowerCase() === lower);
    if (idx >= 0) return idx;
    const num = parseInt(key);
    if (!isNaN(num) && num >= 1 && num <= OPTION_KEYS.length) return num - 1;
    return -1;
  }

  if (loading) return (
    <StudyShell activeKey="smart" title="Ôn lại câu sai" styles={spCSS}>
      <div className="sp-loading"><div className="sp-spinner" /><p>Đang tải...</p></div>
    </StudyShell>
  );

  if (error) return (
    <StudyShell activeKey="smart" title="Ôn lại câu sai" styles={spCSS}>
      <div className="sp-loading"><p style={{ color: '#EF4444' }}>{error}</p>
        <button className="sp-btn sp-btn--ghost" onClick={() => navigate(-1)}>Quay lại</button>
      </div>
    </StudyShell>
  );

  if (sessionComplete) {
    return (
      <StudyShell activeKey="smart" title="Ôn lại câu sai" styles={spCSS}>
        <div className="sp-completion">
          <div className="sp-completion-icon">🎉</div>
          <h2>Ôn tập hoàn thành!</h2>
          <p>Bạn đã làm đúng tất cả {totalWrong} câu cần ôn.</p>
          <div className="sp-completion-score">
            <span>{totalWrong} / {totalWrong}</span>
            <span className="sp-completion-pct">100%</span>
          </div>
          <div className="sp-completion-actions">
            <button className="sp-btn sp-btn--primary" onClick={() => void flushThenNavigate(() => navigate('/quiz-sets'))()}>
              <span className="material-symbols-outlined">check</span>
              Hoàn thành
            </button>
            <button className="sp-btn sp-btn--secondary" onClick={() => void flushThenNavigate(() => navigate(-1))()}>
              <span className="material-symbols-outlined">visibility</span>
              Xem lại kết quả
            </button>
          </div>
        </div>
      </StudyShell>
    );
  }

  return (
    <StudyShell
      activeKey="smart"
      title="Ôn lại câu sai"
      styles={spCSS}
      progress={((index + (verdict === 'correct' ? 1 : 0)) / total) * 100}
      progressLabel={`${index + 1} / ${total}`}
    >
      <main className="sp-main">
        {question && (
          <div className="sp-question" key={`sp-${question.id}-${index}`}>
            <div className="sp-q-head">
              <span className={`sp-verdict ${verdict === 'correct' ? 'ok' : verdict === 'wrong' ? 'no' : ''}`}>
                {verdict === 'correct' && <><span className="material-symbols-outlined">check_circle</span> Chính xác!</>}
                {verdict === 'wrong' && <><span className="material-symbols-outlined">cancel</span> Chưa đúng. Hãy thử lại.</>}
              </span>
            </div>

            <h1 className="sp-qtext">{question.questionText}</h1>
            {question.imageUrl && <img src={question.imageUrl} alt="" className="sp-qimg" />}

            <div className="sp-options">
                {(question.options ?? [])
                  .map((opt, i) => ({ ...opt, key: opt.key || OPTION_KEYS[i] }))
                .filter(opt => opt.text.trim())
                .map(opt => {
                  const isSelected = selectedKeys.has(opt.key);
                  let cls = 'sp-opt';
                  if (verdict === 'correct' && correctKeySet.has(opt.key)) cls += ' correct';
                  else if (verdict === 'wrong' && isSelected) cls += ' wrong';
                  else if (verdict) cls += ' dim';
                  else if (isSelected) cls += ' selected';

                  return (
                      <button
                        key={opt.key}
                        className={cls}
                        onClick={() => { if (isMulti) toggleOption(opt.key); else grade([opt.key]); }}
                        disabled={verdict !== null}
                      >
                      <span className="sp-opt-key">{opt.key}</span>
                      <span className="sp-opt-text">{opt.text}</span>
                    </button>
                  );
                })}
            </div>

            {!verdict && (
              <div className="sp-bottom">
                <button className="sp-hint-btn" onClick={() => setHintOpen(o => !o)}>
                  <span className="material-symbols-outlined">lightbulb</span>
                  {hintOpen ? 'Ẩn gợi ý' : 'Xem gợi ý'}
                </button>
                {isMulti && (
                  <button
                    className="sp-btn sp-btn--primary"
                    disabled={selectedKeys.size === 0}
                    onClick={() => grade([...selectedKeys])}
                  >
                    Kiểm tra
                    <span className="material-symbols-outlined">task_alt</span>
                  </button>
                )}
              </div>
            )}

            {hintOpen && (
              <div className="sp-hintbox">
                <p>{question.explanationText || 'Không có giải thích cho câu này.'}</p>
              </div>
            )}

            {verdict === 'correct' && (
              <div className="sp-actions">
                <button className="sp-btn sp-btn--primary" onClick={handleContinue}>
                  Tiếp tục
                  <span className="material-symbols-outlined">arrow_forward</span>
                </button>
              </div>
            )}
          </div>
        )}
      </main>
    </StudyShell>
  );
}

const spCSS = `
.sp-page {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  background: radial-gradient(120% 90% at 50% 0%, rgba(255,77,61,0.06), transparent 55%), #0A0A0A;
  color: #e5e5e5;
  font-family: 'Plus Jakarta Sans', sans-serif;
  overflow: hidden;
}
.sp-page * { box-sizing: border-box; }
.sp-page .material-symbols-outlined { font-size: 20px; }

.sp-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  gap: 16px;
  color: #888;
}
.sp-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid rgba(255,77,61,0.2);
  border-top-color: #FF4D3D;
  border-radius: 50%;
  animation: spspin 0.8s linear infinite;
}
@keyframes spspin { to { transform: rotate(360deg); } }

.sp-topbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 24px;
  border-bottom: 1px solid rgba(255,255,255,0.06);
  background: rgba(10,10,10,0.8);
  backdrop-filter: blur(18px);
  flex-shrink: 0;
  flex-wrap: wrap;
}
.sp-topbar-back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  border: 1px solid rgba(255,255,255,0.1);
  background: rgba(255,255,255,0.05);
  color: #ccc;
  cursor: pointer;
}
.sp-topbar-back:hover { background: rgba(255,255,255,0.1); }
.sp-topbar-info {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
}
.sp-topbar-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 20px;
  background: rgba(255,77,61,0.15);
  border: 1px solid rgba(255,77,61,0.3);
  color: #FF4D3D;
  font-size: 13px;
  font-weight: 600;
}
.sp-progress-text {
  font-size: 14px;
  color: #888;
  font-variant-numeric: tabular-nums;
}
.sp-progress-bar-wrap {
  width: 100%;
  height: 3px;
  background: rgba(255,255,255,0.06);
  border-radius: 2px;
  flex-basis: 100%;
}
.sp-progress-bar {
  height: 100%;
  background: linear-gradient(90deg, #FF4D3D, #FF6B5E);
  border-radius: 2px;
  transition: width 0.3s ease;
}

.sp-main {
  flex: 1;
  overflow-y: auto;
  display: flex;
  justify-content: center;
  padding: 32px 24px;
}
.sp-question {
  width: 100%;
  max-width: 680px;
}

.sp-q-head {
  margin-bottom: 16px;
}
.sp-verdict {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
  color: transparent;
  transition: color 0.2s;
}
.sp-verdict.ok { color: #22C55E; }
.sp-verdict.no { color: #EF4444; }

.sp-qtext {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 22px;
  font-weight: 600;
  line-height: 1.5;
  color: #fff;
  margin-bottom: 24px;
}
.sp-qimg {
  max-width: 100%;
  border-radius: 12px;
  margin-bottom: 24px;
}

.sp-options {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sp-opt {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 20px;
  border-radius: 14px;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(255,255,255,0.03);
  color: #ccc;
  font-size: 15px;
  cursor: pointer;
  transition: all 0.15s;
  text-align: left;
}
.sp-opt:hover:not(:disabled) { background: rgba(255,255,255,0.06); border-color: rgba(255,255,255,0.12); }
.sp-opt.selected {
  background: rgba(255,77,61,0.12);
  border-color: rgba(255,77,61,0.4);
  color: #fff;
}
.sp-opt.correct {
  background: rgba(34,197,94,0.12);
  border-color: rgba(34,197,94,0.4);
  color: #22C55E;
}
.sp-opt.wrong {
  background: rgba(239,68,68,0.12);
  border-color: rgba(239,68,68,0.4);
  color: #EF4444;
}
.sp-opt.dim { opacity: 0.4; }
.sp-opt-key {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: rgba(255,255,255,0.06);
  font-weight: 700;
  font-size: 13px;
  flex-shrink: 0;
}
.sp-opt-text { flex: 1; }

.sp-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 20px;
}
.sp-hint-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 10px;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(255,255,255,0.03);
  color: #888;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
  font-family: inherit;
}
.sp-hint-btn:hover { background: rgba(255,255,255,0.06); color: #ccc; }
.sp-hint-btn.active { color: #FBBF24; border-color: rgba(251,191,36,0.3); }

.sp-hintbox {
  margin-top: 16px;
  padding: 16px 20px;
  border-radius: 12px;
  background: rgba(251,191,36,0.06);
  border: 1px solid rgba(251,191,36,0.15);
  color: #ccc;
  font-size: 14px;
  line-height: 1.6;
}

.sp-actions {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}

.sp-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 24px;
  border-radius: 12px;
  border: none;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
  font-family: inherit;
}
.sp-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.sp-btn--primary {
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
  color: #fff;
}
.sp-btn--primary:hover:not(:disabled) { filter: brightness(1.1); }
.sp-btn--secondary {
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  color: #ccc;
}
.sp-btn--secondary:hover:not(:disabled) { background: rgba(255,255,255,0.1); }
.sp-btn--ghost {
  background: none;
  color: #888;
}
.sp-btn--ghost:hover:not(:disabled) { color: #ccc; }

.sp-completion {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 40px;
  text-align: center;
}
.sp-completion-icon { font-size: 64px; margin-bottom: 8px; }
.sp-completion h2 {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 28px;
  font-weight: 700;
  color: #fff;
}
.sp-completion p { color: #aaa; font-size: 16px; }
.sp-completion-score {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 8px 0;
}
.sp-completion-score span:first-child { font-size: 18px; color: #ccc; }
.sp-completion-pct {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 48px;
  font-weight: 700;
  background: linear-gradient(135deg, #22C55E, #4ADE80);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
.sp-completion-actions {
  display: flex;
  gap: 12px;
  margin-top: 16px;
}
`;
