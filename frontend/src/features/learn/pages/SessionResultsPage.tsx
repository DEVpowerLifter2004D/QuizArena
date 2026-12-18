import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mascot } from '@/shared/components/ui/Mascot';
import type { SessionSnapshot } from '../types/learn.types';
import { isCorrectSelection, QuestionRenderer } from '../components/questions/QuestionRenderer';
import { LearnError } from '../components/LearnStates';
import { LearnDialog } from '../components/dialogs/LearnDialog';
import { clock, learnRoutes, modeLabel } from '../utils/learnRoutes';
import styles from '../styles/Learn.module.css';
export function SessionResultsPage({ session, status, error, retrySave, restart, backTo = learnRoutes.library, backLabel = 'Return to Library', restartLabel = 'Retry this Quiz' }: { session: SessionSnapshot; status: 'idle' | 'saving' | 'saved' | 'error'; error: string; retrySave: () => void; restart: () => void; backTo?: string; backLabel?: string; restartLabel?: string }) {
  const [review, setReview] = useState(false); const [restartOpen, setRestartOpen] = useState(false); const flash = session.mode === 'FLASHCARD'; const saved = session.result;
  const canonical = session.attempts.filter(a => a.attemptNo === 1); const localCorrect = canonical.filter(a => { const q = session.questions.find(q => q.id === a.questionId); return q && isCorrectSelection(q, a.chosenOptionKeys ?? []); }).length;
  const eventual = session.mastered.length; const corrected = Math.max(0, eventual - localCorrect);
  const unanswered = flash ? 0 : canonical.filter(a => !a.chosenOptionKeys?.length).length;
  const count = saved?.totalQuestions ?? canonical.length; const correct = saved?.correctCount ?? localCorrect;
  const remembered = saved?.selfMasteredCount ?? canonical.filter(a => a.outcome === 'SELF_MASTERED').length;
  const duration = saved?.durationSeconds ?? Math.max(0, Math.floor((Date.parse(session.completedAt ?? session.startedAt) - Date.parse(session.startedAt)) / 1000));
  const accuracy = saved ? saved.hasObjectiveAccuracy && saved.objectiveAccuracy !== null ? Math.round(saved.objectiveAccuracy * 100) : null : count ? Math.round(localCorrect / count * 100) : null;
  return <div className={styles.results}><section className={styles.resultHero}><div><p className={styles.eyebrow}>{modeLabel[session.mode]} · ROUND COMPLETE</p><h1>A little more knowledge.<br />A little more confidence.</h1><p>{flash ? 'Your self-assessments are recorded separately from graded answers.' : 'Every first attempt counts. Later practice stays separate from first-attempt accuracy.'}</p></div><Mascot mascotId="quizzy" className={styles.resultMascot} /></section>
    <div className={styles.persistence} role="status" data-status={status}>{saved ? <strong>Session saved to your learning history.</strong> : status === 'error' ? <><strong>Session could not be saved.</strong><span>Your completed attempt and original save request are retained.</span></> : <><strong>Saving your session…</strong><span>This screen updates when the server confirms.</span></>}</div>
    {status === 'error' && <LearnError message={error} retry={retrySave} />}
    <div className={styles.resultGrid}>{(flash ? [
      ['Cards reviewed', count], ['Remembered · first pass', remembered], ['Still learning · first pass', saved?.selfNotMasteredCount ?? canonical.filter(a => a.outcome === 'SELF_NOT_MASTERED').length], ['Duration', clock(duration)],
    ] : [['First-attempt accuracy', accuracy === null ? '—' : `${accuracy}%`], ['Correct', correct], ['Incorrect answered', Math.max(0, count - correct - unanswered)], ['Unanswered', unanswered], ['Duration', clock(duration)]]).map(([label, value]) => <div key={String(label)} className={styles.resultStat}><span>{label}</span><strong>{value}</strong></div>)}</div>
    {!saved && <p className={styles.notice}>These are local preview values, not a successful persistence receipt.</p>}
    {(session.mode === 'LEARN' || flash) && <div className={styles.improvementRow}>
      <div><span>Eventually correct</span><strong>{eventual} of {session.questions.length}</strong></div>
      <div><span>{flash ? 'Marked remembered' : 'Corrected during practice'}</span><strong>{flash ? eventual : corrected}</strong></div>
      {!flash && <div><span>Still unresolved</span><strong>{Math.max(0, session.questions.length - eventual)}</strong></div>}
    </div>}
    <div className={styles.actions}><button type="button" className={styles.primary} onClick={() => setReview(v => !v)}>{review ? 'Hide answer review' : 'Review Answers'}</button><button type="button" className={styles.secondary} disabled={status === 'saving'} onClick={() => setRestartOpen(true)}>{restartLabel}</button><Link className={styles.secondary} to={backTo}>{backLabel}</Link><Link className={styles.textLink} to="/home">Back to Home</Link></div>
    {restartOpen && <LearnDialog title="Start a new attempt?" onClose={() => setRestartOpen(false)}><p className={styles.body}>This starts a new attempt and clears the saved progress of this one. Your results above stay in your learning history.</p><div className={styles.actions}><button type="button" className={styles.secondary} onClick={() => setRestartOpen(false)}>Keep these results</button><button type="button" className={styles.primary} onClick={() => { setRestartOpen(false); restart(); }}>Start new attempt</button></div></LearnDialog>}
    {review && <section className={styles.reviewList}><h2>Your answers, with context</h2>{session.questions.map((q, i) => { const attempts = session.attempts.filter(a => a.questionId === q.id); const first = attempts[0]; return           <article key={q.id} className={styles.panel}><div className={styles.pageToolbar}><h3>Question {i + 1}</h3><span className={styles.badge}>{flash ? first?.outcome === 'SELF_MASTERED' ? 'Remembered' : 'Still learning' : !first?.chosenOptionKeys?.length ? 'Unanswered' : isCorrectSelection(q, first.chosenOptionKeys) ? 'Correct' : 'Incorrect'}</span></div><QuestionRenderer question={q} selected={flash ? [] : first?.chosenOptionKeys ?? []} reveal readOnly />
      {attempts.length > 1 && <details><summary>{attempts.length - 1} later practice attempt(s)</summary><ul className={styles.attemptList}>{attempts.slice(1).map(a => <li key={a.sequence}>Attempt {a.attemptNo}: {flash ? a.outcome === 'SELF_MASTERED' ? 'Remembered' : 'Still learning' : `${a.chosenOptionKeys?.join(', ') || 'No selection'} · ${isCorrectSelection(q, a.chosenOptionKeys ?? []) ? 'Correct' : 'Incorrect'}`}</li>)}</ul></details>}</article>; })}</section>}
  </div>;
}
