import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { quizSetApi, type QuestionDto } from '../api/quizSetApi';
import { persistStudySession, newStudyClientKey, type FlashcardOutcome } from '../api/studySessionApi';
import StudyShell from './StudyShell';

type CardPhase = 'front' | 'back';

export default function FlashcardPage() {
  const navigate = useNavigate();
  const { quizSetId } = useParams();
  const [questions, setQuestions] = useState<QuestionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<CardPhase>('front');
  const [mastered, setMastered] = useState<Set<number>>(new Set());
  const [retryQueue, setRetryQueue] = useState<QuestionDto[]>([]);
  const [roundDone, setRoundDone] = useState(false);
  const [sessionComplete, setSessionComplete] = useState(false);
  // Phase 2A: persistence bookkeeping (no UX impact). One self-assessment per
  // card per round; the round buffer is POSTed once when the round ends and
  // then cleared (re-renders/retries can never duplicate it).
  const roundActionsRef = useRef(new Map<number, FlashcardOutcome>());
  const roundStartedAtRef = useRef<string | null>(null);
  // Final audit: in-flight persist promise for await-before-navigate (see below).
  const pendingPersistRef = useRef<Promise<void> | null>(null);
  const allQuestions = questions;
  const currentQueue = retryQueue.length > 0 ? retryQueue : allQuestions;
  const total = allQuestions.length;
  const masteredCount = mastered.size;
  const card = currentQueue[index % currentQueue.length];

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
    quizSetApi.getPracticeQuestions(setId)
      .then(data => {
        if (!active) return;
        setQuestions(data);
        setRetryQueue(data);
        setMastered(new Set());
        setIndex(0);
        setPhase('front');
        setRoundDone(false);
        setSessionComplete(false);
        roundActionsRef.current.clear();
        roundStartedAtRef.current = new Date().toISOString();
      })
      .catch(() => { if (active) setError('Không thể tải bộ đề.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [quizSetId]);

  const flip = useCallback(() => {
    setPhase(p => (p === 'front' ? 'back' : 'front'));
  }, []);

  const handleMaster = useCallback(() => {
    if (!card) return;
    if (card.id) {
      setMastered(prev => {
        const next = new Set(prev);
        next.add(card.id!);
        return next;
      });
      // Phase 2A: record self-assessed mastery (NOT objective correctness).
      roundActionsRef.current.set(card.id, 'SELF_MASTERED');
    }
    goNext();
  }, [card]);

  const handleNotMastered = useCallback(() => {
    // Phase 2A: record self-assessed non-mastery.
    if (card?.id) roundActionsRef.current.set(card.id, 'SELF_NOT_MASTERED');
    goNext();
  }, [card]);

  const goNext = useCallback(() => {
    setPhase('front');

    const nextIndex = index + 1;
    if (nextIndex >= currentQueue.length) {
      const remaining = allQuestions.filter(q => q.id && !mastered.has(q.id));
      if (remaining.length === 0) {
        setSessionComplete(true);
      } else {
        setRetryQueue(remaining);
        setIndex(0);
        setRoundDone(true);
      }
    } else {
      setIndex(nextIndex);
    }
  }, [index, currentQueue.length, allQuestions, mastered]);

  const startRetry = useCallback(() => {
    const remaining = allQuestions.filter(q => q.id && !mastered.has(q.id));
    setRetryQueue(remaining);
    setIndex(0);
    setRoundDone(false);
    setSessionComplete(false);
    setPhase('front');
    // Phase 2A: a new round gets a fresh clock (the finished round was already
    // posted by the roundDone/sessionComplete effects below).
    roundStartedAtRef.current = new Date().toISOString();
  }, [allQuestions, mastered]);

  // Phase 2A: persist one finished round (fire-and-forget, exactly once per
  // round — the buffer is cleared synchronously so re-renders, StrictMode
  // double-effects, or network retries can never duplicate it).
  const postFinishedRound = useCallback(() => {
    const actions = roundActionsRef.current;
    if (actions.size === 0) return;
    const setId = Number(quizSetId);
    if (!Number.isFinite(setId) || setId <= 0 || !roundStartedAtRef.current) {
      actions.clear();
      return;
    }
    const answers = [...actions.entries()].map(([questionId, outcome]) => ({
      questionId,
      attemptNo: 1,
      chosenOptionKey: null,
      timeSpentSeconds: null,
      outcome,
    }));
    actions.clear();
    // Fire immediately; keep the promise so navigating buttons can await it.
    const pending = persistStudySession({
      clientKey: newStudyClientKey(),
      mode: 'FLASHCARD',
      quizSetId: setId,
      startedAt: roundStartedAtRef.current,
      answers,
    });
    pendingPersistRef.current = pending;
    pending.catch(() => {});
  }, [quizSetId]);

  useEffect(() => {
    if (roundDone) postFinishedRound();
  }, [roundDone, postFinishedRound]);

  useEffect(() => {
    if (sessionComplete) postFinishedRound();
  }, [sessionComplete, postFinishedRound]);

  // Final audit: await in-flight persistence (max ~2s) before leaving, so an
  // instant tap cannot drop the finished round. Failures/timeouts still
  // navigate — persistence never blocks UX. In-round "Ôn lại" buttons stay put
  // (no navigation), so they need no flush.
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
      if (loading || error || sessionComplete || roundDone) return;
      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        flip();
      } else if (phase === 'back') {
        if (e.key === 'ArrowLeft') handleNotMastered();
        else if (e.key === 'ArrowRight') handleMaster();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [phase, loading, error, sessionComplete, roundDone, flip, handleMaster, handleNotMastered]);

  if (loading) return (
    <StudyShell activeKey="cards" title="Thẻ ghi nhớ" styles={flashcardCSS}>
      <div className="fc-loading">
        <div className="fc-spinner" />
        <p>Đang tải thẻ...</p>
      </div>
    </StudyShell>
  );

  if (error) return (
    <StudyShell activeKey="cards" title="Thẻ ghi nhớ" styles={flashcardCSS}>
      <div className="fc-loading">
        <p style={{ color: '#EF4444' }}>{error}</p>
        <button className="fc-btn fc-btn--secondary" onClick={() => navigate(-1)}>Quay lại</button>
      </div>
    </StudyShell>
  );

  if (sessionComplete) return (
    <StudyShell activeKey="cards" title="Thẻ ghi nhớ" styles={flashcardCSS}>
      <div className="fc-completion">
        <div className="fc-completion-icon">🎉</div>
        <h2>Bạn đã hoàn thành!</h2>
        <p>Bạn đã thuộc {masteredCount} / {total} thẻ.</p>
        <div className="fc-completion-bar">
          <div style={{ width: `${(masteredCount / total) * 100}%` }} />
        </div>
        <div className="fc-completion-actions">
          <button className="fc-btn fc-btn--primary" onClick={() => void flushThenNavigate(() => navigate('/quiz-sets'))()}>
            <span className="material-symbols-outlined">check</span>
            Hoàn thành
          </button>
          <button className="fc-btn fc-btn--secondary" onClick={startRetry}>
            <span className="material-symbols-outlined">replay</span>
            Ôn lại
          </button>
        </div>
      </div>
    </StudyShell>
  );

  if (roundDone) return (
    <StudyShell activeKey="cards" title="Thẻ ghi nhớ" styles={flashcardCSS}>
      <div className="fc-completion">
        <div className="fc-completion-icon">📋</div>
        <h2>Bạn đã hoàn thành vòng đầu tiên.</h2>
        <p>Còn {allQuestions.length - masteredCount} thẻ cần ôn lại.</p>
        <div className="fc-completion-bar">
          <div style={{ width: `${(masteredCount / total) * 100}%` }} />
        </div>
        <div className="fc-completion-actions">
          <button className="fc-btn fc-btn--primary" onClick={startRetry}>
            <span className="material-symbols-outlined">replay</span>
            Ôn lại {allQuestions.length - masteredCount} thẻ
          </button>
          <button className="fc-btn fc-btn--secondary" onClick={() => void flushThenNavigate(() => navigate('/quiz-sets'))()}>
            <span className="material-symbols-outlined">home</span>
            Về trang chủ
          </button>
        </div>
      </div>
    </StudyShell>
  );

  return (
    <StudyShell
      activeKey="cards"
      title="Thẻ ghi nhớ"
      styles={flashcardCSS}
      progress={((index % currentQueue.length) + 1) / currentQueue.length * 100}
      progressLabel={`${(index % currentQueue.length) + 1} / ${currentQueue.length}`}
    >
      <div className="fc-card-area">
        <div className="fc-slider">
          <div
            key={`${card?.id}-${index}`}
            className={`fc-card ${phase === 'back' ? 'flipped' : ''}`}
            onClick={flip}
          >
            <div className="fc-card-front">
              <span className="fc-card-label">CÂU HỎI</span>
              <p className="fc-card-text">{card?.questionText || '—'}</p>
              <span className="fc-card-front-hint">
                <span className="material-symbols-outlined">touch_app</span>
                Nhấn vào thẻ để xem đáp án
              </span>
            </div>
            <div className="fc-card-back">
              <span className="fc-card-label">ĐÁP ÁN</span>
              {card?.options && (
                <div className="fc-card-answer">
                  {card.options.filter(o => o.isCorrect).map((o, i) => (
                    <span key={i} className="fc-card-option">{o.key}. {o.text}</span>
                  ))}
                </div>
              )}
              {card?.explanationText && (
                <div className="fc-card-explanation">
                  <span className="fc-card-explanation-label">Giải thích</span>
                  <p>{card.explanationText}</p>
                </div>
              )}
              <span className="fc-card-back-hint">
                <span className="material-symbols-outlined">touch_app</span>
                Chọn mức độ ghi nhớ của bạn
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="fc-controls">
        {phase === 'back' && (
          <div className="fc-actions">
            <button className="fc-btn fc-btn--wrong" onClick={handleNotMastered}>
              <span className="material-symbols-outlined">close</span>
              Chưa thuộc
            </button>
            <button className="fc-btn fc-btn--correct" onClick={handleMaster}>
              <span className="material-symbols-outlined">check</span>
              Đã thuộc
            </button>
          </div>
        )}
        {phase === 'front' && (
          <div className="fc-actions fc-actions--hint">
            <span className="fc-fab-hint">Space để xem đáp án</span>
          </div>
        )}
        <div className="fc-shortcuts">
          <span><kbd>Space</kbd> xem đáp án</span>
          <span><kbd>←</kbd> Chưa thuộc</span>
          <span><kbd>→</kbd> Đã thuộc</span>
        </div>
      </div>
    </StudyShell>
  );
}

const flashcardCSS = `
.fc-page {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  background: radial-gradient(120% 90% at 50% 0%, rgba(255,77,61,0.06), transparent 55%), #0A0A0A;
  color: #e5e5e5;
  font-family: 'Plus Jakarta Sans', sans-serif;
  overflow: hidden;
}
.fc-page * { box-sizing: border-box; }
.fc-page .material-symbols-outlined { font-size: 20px; }

.fc-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  gap: 16px;
  color: #888;
}
.fc-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid rgba(255,77,61,0.2);
  border-top-color: #FF4D3D;
  border-radius: 50%;
  animation: fc-spin 0.8s linear infinite;
}
@keyframes fc-spin { to { transform: rotate(360deg); } }

.fc-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 24px;
  flex-shrink: 0;
  border-bottom: 1px solid rgba(255,255,255,0.06);
}
.fc-back-btn {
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
  transition: background 0.2s;
}
.fc-back-btn:hover { background: rgba(255,255,255,0.1); }
.fc-title {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 20px;
  font-weight: 700;
  flex: 1;
}
.fc-progress-text {
  font-size: 14px;
  color: #888;
  font-variant-numeric: tabular-nums;
}

.fc-progress-bar {
  height: 3px;
  background: rgba(255,255,255,0.06);
  flex-shrink: 0;
}
.fc-progress-bar > div {
  height: 100%;
  background: linear-gradient(90deg, #FF4D3D, #FF6B5E);
  border-radius: 0 2px 2px 0;
  transition: width 0.3s ease;
}

.fc-card-area {
  flex: 1;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 28px 24px 0;
  perspective: 1000px;
}

.fc-slider {
  width: 100%;
  max-width: 660px;
  perspective: 1000px;
}

.fc-card {
  width: 100%;
  height: 420px;
  position: relative;
  transform-style: preserve-3d;
  transition: transform 0.5s cubic-bezier(0.4, 0, 0.2, 1);
  cursor: pointer;
  animation: fc-card-in 0.4s ease;
}
@keyframes fc-card-in {
  from { opacity: 0; transform: translateX(30px); }
  to { opacity: 1; transform: translateX(0); }
}
.fc-card.flipped { transform: rotateY(180deg); }

.fc-card-front, .fc-card-back {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 40px 40px;
  border-radius: 24px;
  border: 1px solid rgba(255,255,255,0.08);
  text-align: center;
}
.fc-card-front {
  background: linear-gradient(135deg, rgba(255,77,61,0.08), rgba(255,255,255,0.03));
  box-shadow: 0 20px 60px rgba(255,77,61,0.05);
}
.fc-card-back {
  background: linear-gradient(135deg, rgba(34,197,94,0.08), rgba(255,255,255,0.03));
  transform: rotateY(180deg);
  box-shadow: 0 20px 60px rgba(34,197,94,0.05);
}

.fc-card-label {
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 2px;
  color: #888;
}
.fc-card-text {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 26px;
  font-weight: 600;
  line-height: 1.4;
  color: #fff;
}
.fc-card-front-hint, .fc-card-back-hint {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #555;
  margin-top: 8px;
}
.fc-card-front-hint .material-symbols-outlined,
.fc-card-back-hint .material-symbols-outlined {
  font-size: 16px;
}

.fc-card-answer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 4px;
}
.fc-card-option {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 20px;
  color: #22C55E;
  font-weight: 600;
}
.fc-card-explanation {
  max-width: 520px;
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.fc-card-explanation-label {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 1.5px;
  color: #888;
}
.fc-card-explanation p {
  font-size: 14px;
  color: #aaa;
  line-height: 1.6;
}

.fc-controls {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 24px 24px 28px;
  flex-shrink: 0;
}

.fc-actions {
  display: flex;
  gap: 14px;
  justify-content: center;
}
.fc-actions--hint {
  height: 48px;
}
.fc-fab-hint {
  font-size: 14px;
  color: #555;
}

.fc-shortcuts {
  display: flex;
  gap: 20px;
  align-items: center;
  font-size: 12px;
  color: #555;
}
.fc-shortcuts span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.fc-shortcuts kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 5px;
  border: 1px solid rgba(255,255,255,0.12);
  background: rgba(255,255,255,0.05);
  font-family: inherit;
  font-size: 11px;
  color: #aaa;
}

.fc-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 14px 32px;
  border-radius: 14px;
  border: none;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s, filter 0.2s;
  font-family: inherit;
}
.fc-btn--primary {
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
  color: #fff;
}
.fc-btn--primary:hover { filter: brightness(1.1); }
.fc-btn--secondary {
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  color: #ccc;
}
.fc-btn--secondary:hover { background: rgba(255,255,255,0.1); }
.fc-btn--correct {
  background: rgba(34,197,94,0.15);
  border: 1px solid rgba(34,197,94,0.35);
  color: #22C55E;
}
.fc-btn--correct:hover { background: rgba(34,197,94,0.25); }
.fc-btn--wrong {
  background: rgba(239,68,68,0.15);
  border: 1px solid rgba(239,68,68,0.35);
  color: #EF4444;
}
.fc-btn--wrong:hover { background: rgba(239,68,68,0.25); }

.fc-completion {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 40px;
  text-align: center;
}
.fc-completion-icon { font-size: 64px; margin-bottom: 8px; }
.fc-completion h2 {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 28px;
  font-weight: 700;
  color: #fff;
}
.fc-completion p { color: #aaa; font-size: 16px; }
.fc-completion-bar {
  width: 240px;
  height: 6px;
  background: rgba(255,255,255,0.08);
  border-radius: 3px;
  overflow: hidden;
  margin: 8px 0;
}
.fc-completion-bar > div {
  height: 100%;
  background: linear-gradient(90deg, #22C55E, #4ADE80);
  border-radius: 3px;
  transition: width 0.4s ease;
}
.fc-completion-actions {
  display: flex;
  gap: 12px;
  margin-top: 16px;
}
`;
