import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LearningLayout } from '@/layouts/LearningLayout/LearningLayout';
import { useLearningSession } from '../../hooks/useLearningSession';
import type { SessionLoader } from '../../hooks/useLearningSession';
import { useSessionFinalization } from '../../hooks/useSessionFinalization';
import { LearnError, LearnLoading } from '../LearnStates';
import { LearnDialog } from '../dialogs/LearnDialog';
import { Flashcard } from '../modes/Flashcard';
import { isCorrectSelection, QuestionRenderer } from '../questions/QuestionRenderer';
import { SessionResultsPage } from '../../pages/SessionResultsPage';
import { modeLabel } from '../../utils/learnRoutes';
import type { LearningMode } from '../../types/learn.types';
import styles from '../../styles/Learn.module.css';

export interface SessionWorkspaceProps {
  userId: number; owner: string; mode: LearningMode; quizSetId: number | null; load: SessionLoader;
  exitTo: string; resultBackTo: string; resultBackLabel: string; restartLabel?: string;
  reasonFor?: (questionId: number) => { reason: string; conceptName: string } | null;
}

/** Shared learning workspace: one engine, one renderer, for every mode. */
export function SessionWorkspace({ userId, owner, mode, quizSetId, load, exitTo, resultBackTo, resultBackLabel, restartLabel, reasonFor }: SessionWorkspaceProps) {
  const navigate = useNavigate();
  const engine = useLearningSession(userId, quizSetId, mode, load); const s = engine.snapshot;
  const save = useSessionFinalization(owner, s?.frozen ?? null, s?.result ?? null, engine.accept);
  const [now, setNow] = useState(Date.now()); const [exitOpen, setExitOpen] = useState(false); const [submitOpen, setSubmitOpen] = useState(false); const questionFocus = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (!s || s.phase !== 'active') return; const tick = () => { const t = Date.now(); setNow(t); if (s.deadline !== null && t >= s.deadline) engine.finish(); }; tick(); const timer = window.setInterval(tick, 1000); document.addEventListener('visibilitychange', tick); window.addEventListener('focus', tick); return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); window.removeEventListener('focus', tick); }; }, [s?.clientKey, s?.phase, s?.deadline, engine.finish]);
  useEffect(() => { questionFocus.current?.focus(); }, [s?.position, s?.round, s?.phase]);
  if (engine.loading) return <div className={`${styles.learn} ${styles.sessionContent}`}><LearnLoading label="Preparing approved questions…" /></div>;
  if (!s) return <div className={`${styles.learn} ${styles.sessionContent}`}><LearnError message={engine.error || 'No learning session is available.'} retry={engine.retryLoad} /><Link to={exitTo}>Go back</Link></div>;
  if (s.phase === 'completed') return <div className={`${styles.learn} ${styles.sessionContent}`}><SessionResultsPage key={s.clientKey} session={s} status={save.status} error={save.error} retrySave={() => void save.retry()} restart={engine.restart} backTo={resultBackTo} backLabel={resultBackLabel} restartLabel={restartLabel} /></div>;
  const question = s.questions.find(q => q.id === s.queue[s.position])!; const selected = s.selections[question.id] ?? [];
  const timed = mode === 'TEST' || mode === 'EXAM'; const graded = mode === 'LEARN' || mode === 'SMART_PRACTICE';
  const unanswered = s.questions.filter(q => !s.selections[q.id]?.length).length;
  const answered = s.questions.length - unanswered;
  const feedbackCorrect = s.feedback ? isCorrectSelection(question, s.feedback.chosenOptionKeys ?? []) : false;
  const attempted = new Set(s.attempts.map(a => a.questionId)).size;
  const timer = s.deadline === null ? null : Math.max(0, Math.ceil((s.deadline - now) / 1000));
  const reason = reasonFor?.(question.id) ?? null;
  const marked = s.marked.includes(question.id);
  return <LearningLayout title={s.title} label={modeLabel[mode]} progress={`Question ${s.position + 1} of ${s.queue.length}${s.round > 1 ? ` · round ${s.round}` : ''}`} timer={timer} onExit={() => setExitOpen(true)}>
    {!engine.durable && <p className={styles.notice}>Browser storage is unavailable. In-page retry works, but reloading may lose this local session.</p>}
    <div className={styles.sessionProgress}><label htmlFor="session-progress">{timed ? `${s.questions.length - unanswered} of ${s.questions.length} answered` : `${attempted} of ${s.questions.length} reviewed · ${s.mastered.length} ${mode === 'FLASHCARD' ? 'remembered' : 'answered correctly'}`}</label><progress id="session-progress" max={s.questions.length} value={timed ? s.questions.length - unanswered : attempted} /></div>
    {s.phase === 'round' ? <section className={styles.roundPanel}><h1>One round closer.</h1><p>{s.questions.length - s.mastered.length} {mode === 'FLASHCARD' ? 'cards are still learning' : 'questions are ready for another look'}. Your first attempts stay unchanged.</p>{s.attempts.length >= 1000 ? <p className={styles.notice}>The supported 1,000-answer limit has been reached. Finish this reviewed practice to save it.</p> : <button type="button" className={styles.primary} onClick={engine.retryRound}>Practice these again</button>}<button type="button" className={styles.secondary} onClick={engine.finish}>Finish reviewed practice</button></section> : <div className={`${styles.learningGrid} ${timed ? styles.withNavigator : ''}`}>
      <section className={styles.learningPanel}><div className={styles.pageToolbar}><h1 ref={questionFocus} tabIndex={-1}>Question {s.position + 1}</h1><span className={styles.badge}>{modeLabel[mode]}{question.questionType === 'MultipleCorrect' ? ' · Multiple answers' : ''}</span></div>
        {reason && <p className={styles.practiceReason}>Practice for {reason.conceptName}<span>Chosen to strengthen this topic.</span></p>}
        {mode === 'FLASHCARD' ? <Flashcard question={question} revealed={s.revealed} onFlip={engine.reveal} onAssess={remembered => { engine.record(remembered ? 'SELF_MASTERED' : 'SELF_NOT_MASTERED'); engine.next(); }} /> : <><QuestionRenderer question={question} selected={s.feedback?.chosenOptionKeys ?? selected} onChange={engine.choose} reveal={graded && Boolean(s.feedback)} readOnly={Boolean(s.feedback)} />
          {graded && s.feedback && <div className={styles.feedback} data-correct={feedbackCorrect} role="status"><strong>{feedbackCorrect ? 'Correct — nicely done.' : 'Not quite. Here’s what to look for.'}</strong><p>{feedbackCorrect ? 'You can move on when you’re ready.' : 'Review the answer and explanation. You can revisit this in the next round.'}</p></div>}
          <div className={styles.sessionControls}>{timed ? <><button type="button" className={styles.secondary} disabled={s.position === 0} onClick={() => engine.jump(s.position - 1)}>Previous</button><button type="button" className={styles.markButton} data-marked={marked} aria-pressed={marked} onClick={engine.flag}><span aria-hidden="true">{marked ? '★' : '☆'}</span>{marked ? 'Marked for review' : 'Mark for review'}</button>{s.position < s.queue.length - 1 && <button type="button" className={styles.primary} onClick={() => engine.jump(s.position + 1)}>Next question →</button>}<button type="button" className={s.position === s.queue.length - 1 ? styles.primary : styles.secondary} onClick={() => setSubmitOpen(true)}>Submit {modeLabel[mode]}</button></> : s.feedback ? <button type="button" className={styles.primary} onClick={engine.next}>Continue →</button> : <button type="button" className={styles.primary} disabled={!selected.length} onClick={() => engine.record()}>Check Answer</button>}</div>
        </>
        }
      </section>
      {timed && <aside className={styles.navigator}><details open><summary>Question navigator</summary><p className={styles.small}>● Answered · ★ Marked (yellow) · current question outlined</p><div className={styles.questionNav}>{s.questions.map((q, i) => <button type="button" key={q.id} className={styles.navQuestion} data-current={i === s.position} data-answered={Boolean(s.selections[q.id]?.length)} data-marked={s.marked.includes(q.id)} aria-label={`Question ${i + 1}, ${s.selections[q.id]?.length ? 'answered' : 'unanswered'}${s.marked.includes(q.id) ? ', marked for review' : ''}`} aria-current={i === s.position ? 'step' : undefined} onClick={() => engine.jump(i)}>{i + 1}{s.marked.includes(q.id) && <span aria-hidden="true">★</span>}</button>)}</div><button type="button" className={styles.primary} onClick={() => setSubmitOpen(true)}>Submit {modeLabel[mode]}</button><p className={styles.small}>{unanswered} unanswered. Correct answers stay hidden until submission.</p></details></aside>}
    </div>}
    {submitOpen && <LearnDialog title={`Submit ${modeLabel[mode]}?`} onClose={() => setSubmitOpen(false)}>
      {mode === 'EXAM' ? <div className={styles.submitSummary}>
        <div><span>Total questions</span><strong>{s.questions.length}</strong></div>
        <div><span>Answered</span><strong>{answered}</strong></div>
        <div><span>Unanswered</span><strong>{unanswered}</strong></div>
        <div><span>Flagged</span><strong>{s.marked.length}</strong></div>
      </div> : <p className={styles.body}>{answered} of {s.questions.length} answered · {unanswered} unanswered.</p>}
      <p className={styles.body}>{unanswered > 0 ? 'Unanswered questions are submitted empty. ' : ''}You cannot change answers after submission.</p>
      <div className={styles.actions}><button type="button" className={styles.secondary} onClick={() => setSubmitOpen(false)}>Return to {modeLabel[mode]}</button><button type="button" className={styles.primary} onClick={() => { setSubmitOpen(false); engine.finish(); }}>Confirm submit</button></div>
    </LearnDialog>}
    {exitOpen && <LearnDialog title="Leave this learning session?" onClose={() => setExitOpen(false)}><p className={styles.body}>This session is not finished yet. Your progress stays in this browser for this account, so you can continue later on this device.</p><div className={styles.actions}><button type="button" className={styles.secondary} onClick={() => setExitOpen(false)}>Keep learning</button><button type="button" className={styles.secondary} onClick={() => navigate(exitTo)}>Save progress &amp; leave</button><button type="button" className={styles.danger} onClick={() => { engine.abandon(); navigate(exitTo); }}>Discard &amp; leave</button></div></LearnDialog>}
  </LearningLayout>;
}
