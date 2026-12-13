import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { quizSetApi, type QuestionDto } from '../api/quizSetApi';
import type { StudyAnswerInput } from '../api/studySessionApi';
import { useLearningSession } from '../hooks/useLearningSession';
import LearningSaveNotice from '../components/LearningSaveNotice';
import StudyShell from './StudyShell';
import StudySidebar, { studySidebarCSS, type StudyNavState } from './StudySidebar';

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

interface AnswerRecord {
  chosenKeys: string[];
}

type TestPhase = 'playing' | 'submit-confirm' | 'result';

export default function TestPage() {
  const navigate = useNavigate();
  const { quizSetId } = useParams();
  const session = useLearningSession('TEST', Number(quizSetId));
  const answerOrder = useRef<number[]>([]);
  const saveNotice = <LearningSaveNotice status={session.status} error={session.error} retry={() => session.finish()} />;
  const [questions, setQuestions] = useState<QuestionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [setTitle, setSetTitle] = useState('Bộ đề');
  const [index, setIndex] = useState(0);
  const [records, setRecords] = useState<Map<number, AnswerRecord>>(new Map());
  const [bookmarked, setBookmarked] = useState<Set<number>>(new Set());
  const [phase, setPhase] = useState<TestPhase>('playing');
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [timeLeft, setTimeLeft] = useState(600);
  const mainRef = useRef<HTMLElement>(null);

  // ── Analytics tracking (Phase 2A): fire-and-forget, never blocks the result UI ──
  const dataRef = useRef<{ questions: QuestionDto[]; records: Map<number, AnswerRecord> }>({
    questions: [],
    records: new Map(),
  });

  const total = questions.length;
  const question = questions[index];  const record = question ? records.get(index) : undefined;
  const answeredCount = records.size;
  const unansweredCount = total - answeredCount;
  const isLowTime = timeLeft <= 60;
  const isLast = index >= total - 1;
  dataRef.current = { questions, records };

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
    Promise.all([
      quizSetApi.getPracticeQuestions(setId),
      quizSetApi.getQuizSetDetail(setId).catch(() => null),
    ])
      .then(([data, detail]) => {
        if (!active) return;
        setQuestions(data);
        setSetTitle(detail?.title || 'Bộ đề');
        const timeLimit = Math.min(Math.max(data.length * 60, 300), 1800);
        setTimeLeft(timeLimit);
      })
      .catch(() => { if (active) setError('Không thể tải bộ đề.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [quizSetId]);

  useEffect(() => {
    if (phase !== 'playing') return;
    if (timeLeft <= 0) {
      handleSubmit();
      return;
    }
    const timer = setInterval(() => setTimeLeft(t => t - 1), 1000);
    return () => clearInterval(timer);
  }, [phase, timeLeft]);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  const toggleOption = useCallback((key: string) => {
    if (phase !== 'playing' || session.isFinalized) return;
    session.markDirty();
    if (!answerOrder.current.includes(index)) answerOrder.current.push(index);
    setRecords(prev => {
      const next = new Map(prev);
      const existing = next.get(index);
      const chosen = question?.questionType === 'MultipleCorrect' ? (existing ? [...existing.chosenKeys] : []) : (existing?.chosenKeys.includes(key) ? [key] : []);
      const pos = chosen.indexOf(key);
      if (pos >= 0) chosen.splice(pos, 1);
      else chosen.push(key);
      next.set(index, { chosenKeys: chosen });
      return next;
    });
  }, [index, phase, question, session.isFinalized]);

  const collectAnswers = (all = true): StudyAnswerInput[] => {
    const { questions: qs, records: recs } = dataRef.current;
    const order = [...answerOrder.current, ...qs.map((_, i) => i).filter(i => !answerOrder.current.includes(i))];
    return order.filter(i => qs[i]?.id && (all || recs.has(i))).map((i, sequence) => {
      const keys = recs.get(i)?.chosenKeys ?? [];
      return { questionId: qs[i].id!, attemptNo: 1, sequence: sequence + 1,
        chosenOptionKey: keys[0] ?? null, chosenOptionKeys: [...keys], timeSpentSeconds: null };
    });
  };
  const trackTestFinish = () => { void session.finish(collectAnswers()); };
  const beforeNavigate = async (go: () => void) => {
    const answers = collectAnswers(false);
    if (answers.length) setPhase('result');
    await session.leave(go, answers);
  };

  const handleSubmit = useCallback(() => {
    setShowSubmitModal(false);
    setPhase('result');
    trackTestFinish();
  }, [session.finish, records, questions]);

  const correctCount = useMemo(() => {
    let count = 0;
    questions.forEach((q, i) => {
      const rec = records.get(i);
      if (!rec) return;
      const correctKeys = new Set((q.options ?? []).filter(o => o.isCorrect).map(o => o.key));
      const chosenSet = new Set(rec.chosenKeys);
      const isCorrect = chosenSet.size === correctKeys.size && [...chosenSet].every(k => correctKeys.has(k));
      if (isCorrect) count++;
    });
    return count;
  }, [questions, records]);

  const wrongCount = answeredCount - correctCount;

  const jumpTo = useCallback((i: number) => {
    setIndex(i);
    mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return;
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable) return;
      if (e.key === 'ArrowLeft' && index > 0) { e.preventDefault(); jumpTo(index - 1); }
      else if (e.key === 'ArrowRight' && index < total - 1) { e.preventDefault(); jumpTo(index + 1); }
      else if (e.key >= '1' && e.key <= '8') {
        const idx = parseInt(e.key) - 1;
        if (idx < questions.length) { e.preventDefault(); toggleOption(OPTION_KEYS[idx]); }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [phase, index, total, questions.length, jumpTo, toggleOption]);

  const getNavState = (i: number): StudyNavState => {
    if (i === index) return 'current';
    const rec = records.get(i);
    if (!rec || rec.chosenKeys.length === 0) return 'unanswered';
    if (bookmarked.has(i)) return 'bookmarked';
    return 'correct';
  };

  if (loading) return (
    <StudyShell onBeforeNavigate={beforeNavigate} saveNotice={saveNotice} activeKey="test" title="Kiểm tra" styles={testCSS}>
      <div className="test-loading"><div className="test-spinner" /><p>Đang tải...</p></div>
    </StudyShell>
  );

  if (error) return (
    <StudyShell onBeforeNavigate={beforeNavigate} saveNotice={saveNotice} activeKey="test" title="Kiểm tra" styles={testCSS}>
      <div className="test-loading"><p style={{ color: '#EF4444' }}>{error}</p>
        <button className="test-btn test-btn--ghost" onClick={() => navigate(-1)}>Quay lại</button>
      </div>
    </StudyShell>
  );

  if (phase === 'result') {
    const pct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    return (
      <StudyShell onBeforeNavigate={beforeNavigate} saveNotice={saveNotice} activeKey="test" title="Kiểm tra" styles={testCSS}>
        <div className="test-result">
          <h1 className="test-result-title">Kết quả kiểm tra</h1>
          <div className="test-result-score">
            <span className="test-result-pct">{pct}%</span>
            <span className="test-result-sub">{correctCount} / {total} câu đúng</span>
          </div>
          <div className="test-result-stats">
            <div className="test-stat test-stat--ok">
              <span className="material-symbols-outlined">check_circle</span>
              {correctCount} đúng
            </div>
            <div className="test-stat test-stat--no">
              <span className="material-symbols-outlined">cancel</span>
              {wrongCount} sai
            </div>
            <div className="test-stat">
              <span className="material-symbols-outlined">schedule</span>
              Thời gian: {formatTime(600 - timeLeft)}
            </div>
          </div>
          <div className="test-result-actions">
            {wrongCount > 0 && (
              <button
                className="test-btn test-btn--primary"
                onClick={() => void beforeNavigate(() => navigate(`/smart-practice/${quizSetId}`, {
                  state: {
                    wrongQuestions: questions.filter((q, i) => {
                      const rec = records.get(i);
                      if (!rec) return true;
                      const correctKeys = new Set((q.options ?? []).filter(o => o.isCorrect).map(o => o.key));
                      const chosenSet = new Set(rec.chosenKeys);
                      return !(chosenSet.size === correctKeys.size && [...chosenSet].every(k => correctKeys.has(k)));
                    }),
                    fromTest: true,
                  },
                }))}
              >
                <span className="material-symbols-outlined">local_fire_department</span>
                Ôn lại {wrongCount} câu sai
              </button>
            )}
            <button className="test-btn test-btn--secondary" onClick={() => setPhase('playing')}>
              <span className="material-symbols-outlined">visibility</span>
              Xem lại đáp án
            </button>
            <button className="test-btn test-btn--ghost" onClick={() => void beforeNavigate(() => navigate('/quiz-sets'))}>
              <span className="material-symbols-outlined">home</span>
              Về trang chủ
            </button>
          </div>
        </div>
      </StudyShell>
    );
  }

  const isMulti = question?.questionType === 'MultipleCorrect';
  const correctAnswerLabel = question
    ? (question.options ?? []).filter(o => o.isCorrect).map(o => o.key).join(', ') || '--'
    : '--';

  return (
    <StudyShell onBeforeNavigate={beforeNavigate} saveNotice={saveNotice}
      activeKey="test"
      title="Kiểm tra"
      subtitle={setTitle}
      styles={testCSS}
      headerExtra={
        <>
          <div className={`test-timer ${isLowTime ? 'test-timer--warn' : ''}`}>
            <span className="material-symbols-outlined">schedule</span>
            {formatTime(timeLeft)}
          </div>
          <button
            className="test-btn test-btn--primary test-btn--sm"
            onClick={() => setShowSubmitModal(true)}
            disabled={answeredCount === 0}
          >
            Nộp bài
          </button>
        </>
      }
    >
      <div className="test-body">
        <StudySidebar
          kicker="Kiểm tra"
          title={setTitle}
          chips={[{ label: `${total} câu` }]}
          stats={[
            { icon: 'check_circle', value: answeredCount, tone: 'ok' },
            { icon: 'help', value: total - answeredCount, tone: 'no' },
          ]}
          navTitle="Danh sách câu hỏi"
          items={questions.map((_, i) => ({
            label: String(i + 1).padStart(2, '0'),
            state: getNavState(i),
            target: i,
          }))}
          onJump={jumpTo}
          styles={studySidebarCSS}
        >
          <div className="stsb-legend">
            <span><span className="stsb-dot stsb-dot--current" /> Đang làm</span>
            <span><span className="stsb-dot stsb-dot--correct" /> Đã trả lời</span>
            <span><span className="stsb-dot stsb-dot--unanswered" /> Chưa trả lời</span>
            <span><span className="stsb-dot stsb-dot--bookmarked" /> Đánh dấu</span>
          </div>
          <div className="stsb-counts">
            <span>Đã trả lời: <b>{answeredCount} / {total}</b></span>
            <span>Đánh dấu: <b>{bookmarked.size}</b></span>
          </div>
        </StudySidebar>

        <main className="test-main" ref={mainRef}>
          {question && (
            <div className="test-question">
              <div className="test-q-head">
                <span className="test-q-number">Câu {String(index + 1).padStart(2, '0')} / {total}</span>
                <button
                  className={`test-bookmark-btn ${bookmarked.has(index) ? 'active' : ''}`}
                  onClick={() => {
                    setBookmarked(prev => {
                      const next = new Set(prev);
                      if (next.has(index)) next.delete(index);
                      else next.add(index);
                      return next;
                    });
                  }}
                >
                  <span className="material-symbols-outlined">
                    {bookmarked.has(index) ? 'bookmark' : 'bookmark_border'}
                  </span>
                </button>
              </div>
              <h2 className="test-qtext">{question.questionText}</h2>
              {question.imageUrl && <img src={question.imageUrl} alt="" className="test-qimg" />}
              <div className="test-options">
                {(question.options ?? [])
                  .map((opt, i) => ({ ...opt, key: opt.key || OPTION_KEYS[i] }))
                  .filter(opt => opt.text.trim())
                  .map(opt => {
                    const isSelected = record?.chosenKeys.includes(opt.key) ?? false;
                    let cls = 'test-opt';
                    if (isSelected) cls += ' selected';
                    if ((phase as TestPhase) === 'result') {
                      if (opt.isCorrect) cls += ' correct';
                      else if (isSelected) cls += ' wrong';
                      else cls += ' dim';
                    }
                    return (
                      <button
                        key={opt.key}
                        className={cls}
                        onClick={() => toggleOption(opt.key)}
                        disabled={phase !== 'playing' || session.isFinalized}
                      >
                        <span className="test-opt-key">{opt.key}</span>
                        <span className="test-opt-text">{opt.text}</span>
                      </button>
                    );
                  })}
              </div>
              {(phase as TestPhase) === 'result' && (
                <div className="test-answer-reveal">
                  Đáp án đúng: <strong>{correctAnswerLabel}</strong>
                  {question.explanationText && <p>{question.explanationText}</p>}
                </div>
              )}
              <div className="test-nav-bottom">
                <button
                  className="test-btn test-btn--ghost"
                  onClick={() => jumpTo(index - 1)}
                  disabled={index === 0}
                >
                  <span className="material-symbols-outlined">arrow_back</span>
                  Trước
                </button>
                <button
                  className="test-btn test-btn--primary"
                  onClick={() => jumpTo(index + 1)}
                  disabled={index >= total - 1}
                >
                  Tiếp
                  <span className="material-symbols-outlined">arrow_forward</span>
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {showSubmitModal && (
        <div className="test-modal-overlay" onClick={() => setShowSubmitModal(false)}>
          <div className="test-modal" onClick={e => e.stopPropagation()}>
            <h3 className="test-modal-title">Nộp bài kiểm tra?</h3>
            <p className="test-modal-text">Bạn đã trả lời {answeredCount} / {total} câu.</p>
            {unansweredCount > 0 && (
              <p className="test-modal-warn">⚠ {unansweredCount} câu chưa trả lời.</p>
            )}
            <p className="test-modal-text">Bạn có chắc muốn nộp bài không?</p>
            <div className="test-modal-actions">
              <button className="test-btn test-btn--ghost" onClick={() => setShowSubmitModal(false)}>
                Quay lại
              </button>
              <button className="test-btn test-btn--primary" onClick={handleSubmit}>
                Nộp bài
              </button>
            </div>
          </div>
        </div>
      )}
    </StudyShell>
  );
}

const testCSS = `
.test-page {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  background: radial-gradient(120% 90% at 50% 0%, rgba(255,77,61,0.06), transparent 55%), #0A0A0A;
  color: #e5e5e5;
  font-family: 'Plus Jakarta Sans', sans-serif;
  overflow: hidden;
}
.test-page * { box-sizing: border-box; }
.test-page .material-symbols-outlined { font-size: 20px; }

.test-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  gap: 16px;
  color: #888;
}
.test-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid rgba(255,77,61,0.2);
  border-top-color: #FF4D3D;
  border-radius: 50%;
  animation: tspin 0.8s linear infinite;
}
@keyframes tspin { to { transform: rotate(360deg); } }

.test-topbar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 24px;
  border-bottom: 1px solid rgba(255,255,255,0.06);
  background: rgba(10,10,10,0.8);
  backdrop-filter: blur(18px);
  flex-shrink: 0;
  z-index: 10;
}
.test-topbar-back {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 16px;
  font-weight: 700;
  color: #fff;
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
}
.test-timer {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 10px;
  background: rgba(255,255,255,0.06);
  font-family: 'Space Grotesk', sans-serif;
  font-size: 16px;
  font-weight: 600;
  color: #ccc;
  font-variant-numeric: tabular-nums;
  margin-left: auto;
}
.test-timer--warn {
  background: rgba(239,68,68,0.15);
  color: #EF4444;
  animation: tpulse 1s ease-in-out infinite;
}
@keyframes tpulse { 0%,100% { opacity: 1; } 50% { opacity: 0.6; } }

.test-body {
  flex: 1;
  display: flex;
  overflow: hidden;
}

.test-sidebar {
  width: 260px;
  flex-shrink: 0;
  padding: 20px;
  border-right: 1px solid rgba(255,255,255,0.06);
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow-y: auto;
}
.test-sidebar-title {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 16px;
  font-weight: 700;
  color: #fff;
}
.test-nav-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6px;
}
.test-nav-item {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(255,255,255,0.03);
  color: #888;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}
.test-nav-item:hover { background: rgba(255,255,255,0.06); color: #ccc; }
.test-nav-item--current {
  background: rgba(255,77,61,0.2);
  border-color: rgba(255,77,61,0.5);
  color: #FF4D3D;
}
.test-nav-item--answered {
  background: rgba(255,255,255,0.08);
  color: #fff;
}
.test-nav-item--bookmarked {
  background: rgba(251,191,36,0.15);
  border-color: rgba(251,191,36,0.4);
  color: #FBBF24;
}
.test-sidebar-legend {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: #666;
}
.test-sidebar-legend span {
  display: flex;
  align-items: center;
  gap: 6px;
}
.test-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}
.test-dot--current { background: #FF4D3D; }
.test-dot--answered { background: #fff; }
.test-dot--unanswered { background: #444; }
.test-sidebar-count {
  font-size: 13px;
  color: #666;
  padding-top: 8px;
  border-top: 1px solid rgba(255,255,255,0.06);
}

.test-main {
  flex: 1;
  overflow-y: auto;
  padding: 32px 40px;
}
.test-question {
  max-width: 720px;
  margin: 0 auto;
}
.test-q-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.test-q-number {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 600;
  color: #888;
}
.test-bookmark-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(255,255,255,0.03);
  color: #888;
  cursor: pointer;
  transition: all 0.15s;
}
.test-bookmark-btn:hover { background: rgba(255,255,255,0.06); }
.test-bookmark-btn.active { color: #FBBF24; border-color: rgba(251,191,36,0.4); background: rgba(251,191,36,0.1); }

.test-qtext {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 22px;
  font-weight: 600;
  line-height: 1.5;
  color: #fff;
  margin-bottom: 24px;
}
.test-qimg {
  max-width: 100%;
  border-radius: 12px;
  margin-bottom: 24px;
}

.test-options {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 32px;
}
.test-opt {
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
.test-opt:hover { background: rgba(255,255,255,0.06); border-color: rgba(255,255,255,0.12); }
.test-opt.selected {
  background: rgba(255,77,61,0.12);
  border-color: rgba(255,77,61,0.4);
  color: #fff;
}
.test-opt.correct {
  background: rgba(34,197,94,0.12);
  border-color: rgba(34,197,94,0.4);
  color: #22C55E;
}
.test-opt.wrong {
  background: rgba(239,68,68,0.12);
  border-color: rgba(239,68,68,0.4);
  color: #EF4444;
}
.test-opt.dim { opacity: 0.4; }
.test-opt-key {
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
.test-opt-text { flex: 1; }

.test-answer-reveal {
  padding: 16px 20px;
  border-radius: 12px;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.08);
  margin-bottom: 24px;
  color: #aaa;
  font-size: 14px;
  line-height: 1.6;
}
.test-answer-reveal strong { color: #22C55E; }

.test-nav-bottom {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.test-btn {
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
.test-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.test-btn--primary {
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
  color: #fff;
}
.test-btn--primary:hover:not(:disabled) { filter: brightness(1.1); }
.test-btn--secondary {
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  color: #ccc;
}
.test-btn--secondary:hover:not(:disabled) { background: rgba(255,255,255,0.1); }
.test-btn--ghost {
  background: none;
  color: #888;
}
.test-btn--ghost:hover:not(:disabled) { color: #ccc; }
.test-btn--sm { padding: 8px 16px; font-size: 13px; }

.test-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.7);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}
.test-modal {
  background: #1a1a1a;
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 20px;
  padding: 32px;
  max-width: 420px;
  width: 90%;
}
.test-modal-title {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 22px;
  font-weight: 700;
  color: #fff;
  margin-bottom: 12px;
}
.test-modal-text {
  font-size: 15px;
  color: #aaa;
  margin-bottom: 8px;
}
.test-modal-warn {
  font-size: 14px;
  color: #FBBF24;
  margin-bottom: 8px;
}
.test-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 24px;
}

.test-result {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 40px;
  text-align: center;
}
.test-result-title {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 28px;
  font-weight: 700;
  color: #fff;
}
.test-result-score {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.test-result-pct {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 64px;
  font-weight: 700;
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
.test-result-sub { font-size: 16px; color: #aaa; }
.test-result-stats {
  display: flex;
  gap: 24px;
  margin: 8px 0;
}
.test-stat {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: #888;
}
.test-stat--ok { color: #22C55E; }
.test-stat--no { color: #EF4444; }
.test-result-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 16px;
  width: 100%;
  max-width: 320px;
}
`;
