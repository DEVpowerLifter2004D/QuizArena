import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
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

type ExamPhase = 'playing' | 'submit-confirm' | 'result';

export default function ExamPage() {
  const navigate = useNavigate();
  const { quizSetId } = useParams();
  const session = useLearningSession('EXAM', Number(quizSetId));
  const answerOrder = useRef<number[]>([]);
  const saveNotice = <LearningSaveNotice status={session.status} error={session.error} retry={() => session.finish()} />;
  const [questions, setQuestions] = useState<QuestionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [setTitle, setSetTitle] = useState('Đề thi');
  const [index, setIndex] = useState(0);
  const [records, setRecords] = useState<Map<number, AnswerRecord>>(new Map());
  const [bookmarked, setBookmarked] = useState<Set<number>>(new Set());
  const [phase, setPhase] = useState<ExamPhase>('playing');
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [timeLeft, setTimeLeft] = useState(2700);
  const [totalTime, setTotalTime] = useState(2700);
  const [showExpiredModal, setShowExpiredModal] = useState(false);

  // ── Analytics tracking (Phase 2A): fire-and-forget, never blocks the result UI ──
  const dataRef = useRef<{ questions: QuestionDto[]; records: Map<number, AnswerRecord> }>({
    questions: [],
    records: new Map(),
  });

  const total = questions.length;
  const question = questions[index];
  const record = question ? records.get(index) : undefined;
  const answeredCount = records.size;
  const unansweredCount = total - answeredCount;
  const bookmarkedCount = bookmarked.size;
  const isLowTime = timeLeft <= 120;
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
        setSetTitle(detail?.title || 'Đề thi');
        const timeLimit = Math.min(Math.max(data.length * 90, 600), 5400);
        setTotalTime(timeLimit);
        setTimeLeft(timeLimit);
      })
      .catch(() => { if (active) setError('Không thể tải đề thi.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [quizSetId]);

  useEffect(() => {
    if (phase !== 'playing') return;
    if (timeLeft <= 0) {
      handleSubmit(true);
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
  const trackExamFinish = () => { void session.finish(collectAnswers()); };
  const beforeNavigate = async (go: () => void) => {
    const answers = collectAnswers(false);
    if (answers.length) setPhase('result');
    await session.leave(go, answers);
  };

  const handleSubmit = useCallback((autoSubmit = false) => {
    setShowSubmitModal(false);
    setShowExpiredModal(false);
    setPhase('result');
    trackExamFinish();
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
      else if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        setBookmarked(prev => {
          const next = new Set(prev);
          if (next.has(index)) next.delete(index);
          else next.add(index);
          return next;
        });
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [phase, index, total, questions.length, jumpTo, toggleOption]);

  const getNavState = (i: number): StudyNavState => {
    if (i === index) return 'current';
    if (bookmarked.has(i)) return 'bookmarked';
    const rec = records.get(i);
    if (!rec || rec.chosenKeys.length === 0) return 'unanswered';
    return 'correct';
  };

  if (loading) return (
    <StudyShell onBeforeNavigate={beforeNavigate} saveNotice={saveNotice} activeKey="exam" title="Đề thi" subtitle={setTitle} styles={examCSS}>
      <div className="exam-loading"><div className="exam-spinner" /><p>Đang tải đề thi...</p></div>
    </StudyShell>
  );

  if (error) return (
    <StudyShell onBeforeNavigate={beforeNavigate} saveNotice={saveNotice} activeKey="exam" title="Đề thi" subtitle={setTitle} styles={examCSS}>
      <div className="exam-loading"><p style={{ color: '#EF4444' }}>{error}</p>
        <button className="exam-btn exam-btn--ghost" onClick={() => navigate(-1)}>Quay lại</button>
      </div>
    </StudyShell>
  );

  if (phase === 'result') {
    const pct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    return (
      <StudyShell onBeforeNavigate={beforeNavigate} saveNotice={saveNotice} activeKey="exam" title="Đề thi" subtitle={setTitle} styles={examCSS}>
        <div className="exam-result">
          <h1 className="exam-result-title">Kết quả đề thi</h1>
          <div className="exam-result-score">
            <span className="exam-result-pct">{pct}%</span>
            <span className="exam-result-sub">{correctCount} / {total} câu đúng</span>
          </div>
          <div className="exam-result-stats">
            <div className="exam-stat exam-stat--ok">
              <span className="material-symbols-outlined">check_circle</span>
              {correctCount} đúng
            </div>
            <div className="exam-stat exam-stat--no">
              <span className="material-symbols-outlined">cancel</span>
              {wrongCount} sai
            </div>
            <div className="exam-stat">
              <span className="material-symbols-outlined">schedule</span>
              Thời gian đã dùng: {formatTime(Math.max(0, totalTime - timeLeft))}
            </div>
          </div>
          <div className="exam-result-actions">
            <button className="exam-btn exam-btn--ghost" onClick={() => void beforeNavigate(() => navigate('/quiz-sets'))}>
              <span className="material-symbols-outlined">home</span>
              Về trang chủ
            </button>
          </div>
        </div>
      </StudyShell>
    );
  }

  return (
    <StudyShell onBeforeNavigate={beforeNavigate} saveNotice={saveNotice}
      activeKey="exam"
      title="Đề thi"
      subtitle={setTitle}
      styles={examCSS}
      headerExtra={
        <>
          <div className={`exam-timer ${isLowTime ? 'exam-timer--warn' : ''}`}>
            <span className="material-symbols-outlined">schedule</span>
            {formatTime(timeLeft)}
          </div>
          <button
            className="exam-btn exam-btn--primary exam-btn--sm"
            onClick={() => setShowSubmitModal(true)}
          >
            Nộp bài
          </button>
        </>
      }
    >
      <div className="exam-body">
        <StudySidebar
          kicker="Đề thi"
          title={setTitle}
          chips={[{ label: `${total} câu` }, { label: `Thời gian: ${formatTime(totalTime)}` }]}
          stats={[
            { icon: 'check_circle', value: answeredCount, tone: 'ok' },
            { icon: 'help', value: unansweredCount, tone: 'no' },
            { icon: 'bookmark', value: bookmarkedCount },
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
            <span>Đánh dấu: <b>{bookmarkedCount}</b></span>
          </div>
        </StudySidebar>

        <main className="exam-main">
          {question && (
            <div className="exam-question">
              <div className="exam-q-head">
                <span className="exam-q-number">Câu {String(index + 1).padStart(2, '0')} / {total}</span>
                <button
                  className={`exam-bookmark-btn ${bookmarked.has(index) ? 'active' : ''}`}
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
                  Đánh dấu
                </button>
              </div>
              <h2 className="exam-qtext">{question.questionText}</h2>
              {question.imageUrl && <img src={question.imageUrl} alt="" className="exam-qimg" />}
              <div className="exam-options">
                {(question.options ?? [])
                  .map((opt, i) => ({ ...opt, key: opt.key || OPTION_KEYS[i] }))
                  .filter(opt => opt.text.trim())
                  .map(opt => {
                    const isSelected = record?.chosenKeys.includes(opt.key) ?? false;
                    let cls = 'exam-opt';
                    if (isSelected) cls += ' selected';
                    return (
                      <button
                        key={opt.key}
                        className={cls}
                        onClick={() => toggleOption(opt.key)}
                      >
                        <span className="exam-opt-key">{opt.key}</span>
                        <span className="exam-opt-text">{opt.text}</span>
                      </button>
                    );
                  })}
              </div>
              <div className="exam-nav-bottom">
                <button
                  className="exam-btn exam-btn--ghost"
                  onClick={() => jumpTo(index - 1)}
                  disabled={index === 0}
                >
                  <span className="material-symbols-outlined">arrow_back</span>
                  Trước
                </button>
                <button
                  className="exam-btn exam-btn--primary"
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
        <div className="exam-modal-overlay" onClick={() => setShowSubmitModal(false)}>
          <div className="exam-modal" onClick={e => e.stopPropagation()}>
            <h3 className="exam-modal-title">⚠ Nộp bài thi?</h3>
            <div className="exam-modal-info">
              <p>Đã trả lời: {answeredCount} / {total}</p>
              <p>Chưa trả lời: {unansweredCount}</p>
              <p>Đánh dấu: {bookmarkedCount}</p>
            </div>
            <p className="exam-modal-warn">Sau khi nộp, bạn không thể thay đổi câu trả lời.</p>
            <div className="exam-modal-actions">
              <button className="exam-btn exam-btn--ghost" onClick={() => setShowSubmitModal(false)}>
                Quay lại làm bài
              </button>
              <button className="exam-btn exam-btn--primary" onClick={() => handleSubmit(false)}>
                Nộp bài
              </button>
            </div>
          </div>
        </div>
      )}
    </StudyShell>
  );
}

const examCSS = `
.exam-page {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  background: radial-gradient(120% 90% at 50% 0%, rgba(255,77,61,0.06), transparent 55%), #0A0A0A;
  color: #e5e5e5;
  font-family: 'Plus Jakarta Sans', sans-serif;
  overflow: hidden;
}
.exam-page * { box-sizing: border-box; }
.exam-page .material-symbols-outlined { font-size: 20px; }

.exam-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  gap: 16px;
  color: #888;
}
.exam-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid rgba(255,77,61,0.2);
  border-top-color: #FF4D3D;
  border-radius: 50%;
  animation: exspin 0.8s linear infinite;
}
@keyframes exspin { to { transform: rotate(360deg); } }

.exam-topbar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 24px;
  border-bottom: 1px solid rgba(255,255,255,0.06);
  background: rgba(10,10,10,0.85);
  backdrop-filter: blur(18px);
  flex-shrink: 0;
  z-index: 10;
}
.exam-topbar-title {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 16px;
  font-weight: 700;
  color: #fff;
  letter-spacing: 2px;
}
.exam-timer {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 10px;
  background: rgba(255,255,255,0.06);
  font-family: 'Space Grotesk', sans-serif;
  font-size: 18px;
  font-weight: 600;
  color: #ccc;
  font-variant-numeric: tabular-nums;
  margin-left: auto;
}
.exam-timer--warn {
  background: rgba(239,68,68,0.15);
  color: #EF4444;
  animation: empulse 1s ease-in-out infinite;
}
@keyframes empulse { 0%,100% { opacity: 1; } 50% { opacity: 0.6; } }

.exam-body {
  flex: 1;
  display: flex;
  overflow: hidden;
}

.exam-sidebar {
  width: 240px;
  flex-shrink: 0;
  padding: 20px;
  border-right: 1px solid rgba(255,255,255,0.06);
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow-y: auto;
}
.exam-sidebar-title {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 700;
  color: #fff;
  text-transform: uppercase;
  letter-spacing: 1px;
}
.exam-nav-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 5px;
}
.exam-nav-item {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 32px;
  border-radius: 6px;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(255,255,255,0.03);
  color: #666;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}
.exam-nav-item:hover { background: rgba(255,255,255,0.06); color: #ccc; }
.exam-nav-item--current {
  background: rgba(255,77,61,0.2);
  border-color: rgba(255,77,61,0.5);
  color: #FF4D3D;
}
.exam-nav-item--answered {
  background: rgba(255,255,255,0.08);
  color: #fff;
}
.exam-nav-item--bookmarked {
  background: rgba(251,191,36,0.15);
  border-color: rgba(251,191,36,0.4);
  color: #FBBF24;
}
.exam-sidebar-legend {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 11px;
  color: #555;
}
.exam-sidebar-legend span {
  display: flex;
  align-items: center;
  gap: 6px;
}
.exam-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  display: inline-block;
}
.exam-dot--current { background: #FF4D3D; }
.exam-dot--answered { background: #fff; }
.exam-dot--unanswered { background: #333; }
.exam-dot--bookmarked { background: #FBBF24; }
.exam-sidebar-counts {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: #555;
  padding-top: 8px;
  border-top: 1px solid rgba(255,255,255,0.06);
}

.exam-main {
  flex: 1;
  overflow-y: auto;
  padding: 32px 40px;
}
.exam-question {
  max-width: 720px;
  margin: 0 auto;
}
.exam-q-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.exam-q-number {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 600;
  color: #888;
}
.exam-bookmark-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(255,255,255,0.03);
  color: #888;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
  font-family: inherit;
}
.exam-bookmark-btn:hover { background: rgba(255,255,255,0.06); }
.exam-bookmark-btn.active { color: #FBBF24; border-color: rgba(251,191,36,0.4); background: rgba(251,191,36,0.1); }

.exam-qtext {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 22px;
  font-weight: 600;
  line-height: 1.5;
  color: #fff;
  margin-bottom: 24px;
}
.exam-qimg {
  max-width: 100%;
  border-radius: 12px;
  margin-bottom: 24px;
}

.exam-options {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 32px;
}
.exam-opt {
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
.exam-opt:hover { background: rgba(255,255,255,0.06); border-color: rgba(255,255,255,0.12); }
.exam-opt.selected {
  background: rgba(255,77,61,0.12);
  border-color: rgba(255,77,61,0.4);
  color: #fff;
}
.exam-opt-key {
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
.exam-opt-text { flex: 1; }

.exam-nav-bottom {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.exam-btn {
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
.exam-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.exam-btn--primary {
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
  color: #fff;
}
.exam-btn--primary:hover:not(:disabled) { filter: brightness(1.1); }
.exam-btn--ghost {
  background: none;
  color: #888;
}
.exam-btn--ghost:hover:not(:disabled) { color: #ccc; }
.exam-btn--sm { padding: 8px 16px; font-size: 13px; }

.exam-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.7);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}
.exam-modal {
  background: #1a1a1a;
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 20px;
  padding: 32px;
  max-width: 440px;
  width: 90%;
}
.exam-modal-title {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 22px;
  font-weight: 700;
  color: #FBBF24;
  margin-bottom: 16px;
}
.exam-modal-info {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 15px;
  color: #aaa;
  margin-bottom: 12px;
}
.exam-modal-warn {
  font-size: 14px;
  color: #EF4444;
}
.exam-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 24px;
}

.exam-result {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 40px;
  text-align: center;
}
.exam-result-title {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 28px;
  font-weight: 700;
  color: #fff;
}
.exam-result-score {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.exam-result-pct {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 64px;
  font-weight: 700;
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
.exam-result-sub { font-size: 16px; color: #aaa; }
.exam-result-stats {
  display: flex;
  gap: 24px;
  margin: 8px 0;
}
.exam-stat {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: #888;
}
.exam-stat--ok { color: #22C55E; }
.exam-stat--no { color: #EF4444; }
.exam-result-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 16px;
  width: 100%;
  max-width: 320px;
}
`;
