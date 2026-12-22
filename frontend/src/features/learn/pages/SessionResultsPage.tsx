import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mascot } from '@/shared/components/ui/Mascot';
import type { SessionSnapshot } from '../types/learn.types';
import { isCorrectSelection, QuestionRenderer } from '../components/questions/QuestionRenderer';
import { LearnError } from '../components/LearnStates';
import { LearnDialog } from '../components/dialogs/LearnDialog';
import { clock, learnRoutes, modeLabel } from '../utils/learnRoutes';
import styles from '../styles/Learn.module.css';

export function SessionResultsPage({ session, status, error, retrySave, restart, backTo = learnRoutes.library, backLabel, restartLabel }: { session: SessionSnapshot; status: 'idle' | 'saving' | 'saved' | 'error'; error: string; retrySave: () => void; restart: () => void; backTo?: string; backLabel?: string; restartLabel?: string }) {
  const { t } = useTranslation();
  const [review, setReview] = useState(false); const [restartOpen, setRestartOpen] = useState(false); const flash = session.mode === 'FLASHCARD'; const saved = session.result;
  const canonical = session.attempts.filter(a => a.attemptNo === 1); const localCorrect = canonical.filter(a => { const q = session.questions.find(q => q.id === a.questionId); return q && isCorrectSelection(q, a.chosenOptionKeys ?? []); }).length;
  const eventual = session.mastered.length; const corrected = Math.max(0, eventual - localCorrect);
  const unanswered = flash ? 0 : canonical.filter(a => !a.chosenOptionKeys?.length).length;
  const count = saved?.totalQuestions ?? canonical.length; const correct = saved?.correctCount ?? localCorrect;
  const remembered = saved?.selfMasteredCount ?? canonical.filter(a => a.outcome === 'SELF_MASTERED').length;
  const duration = saved?.durationSeconds ?? Math.max(0, Math.floor((Date.parse(session.completedAt ?? session.startedAt) - Date.parse(session.startedAt)) / 1000));
  const accuracy = saved ? saved.hasObjectiveAccuracy && saved.objectiveAccuracy !== null ? Math.round(saved.objectiveAccuracy * 100) : null : count ? Math.round(localCorrect / count * 100) : null;
  const stats: Array<[string, string | number]> = flash ? [
    [t('Cards reviewed'), count], [t('Remembered · first pass'), remembered], [t('Still learning · first pass'), saved?.selfNotMasteredCount ?? canonical.filter(a => a.outcome === 'SELF_NOT_MASTERED').length], [t('Duration'), clock(duration)],
  ] : [
    [t('First-attempt accuracy'), accuracy === null ? '—' : `${accuracy}%`], [t('Correct'), correct], [t('Incorrect answered'), Math.max(0, count - correct - unanswered)], [t('Unanswered'), unanswered], [t('Duration'), clock(duration)],
  ];
  return <div className={styles.results}><section className={styles.resultHero}><div><p className={styles.eyebrow}>{t('{{mode}} · ROUND COMPLETE', { mode: modeLabel(session.mode) })}</p><h1>{t('A little more knowledge.')}<br />{t('A little more confidence.')}</h1><p>{flash ? t('Your self-assessments are recorded separately from graded answers.') : t('Every first attempt counts. Later practice stays separate from first-attempt accuracy.')}</p></div><Mascot mascotId="quizzy" className={styles.resultMascot} /></section>
    <div className={styles.persistence} role="status" data-status={status}>{saved ? <strong>{t('Session saved to your learning history.')}</strong> : status === 'error' ? <><strong>{t('Session could not be saved.')}</strong><span>{t('Your completed attempt and original save request are retained.')}</span></> : <><strong>{t('Saving your session…')}</strong><span>{t('This screen updates when the server confirms.')}</span></>}</div>
    {status === 'error' && <LearnError message={error} retry={retrySave} />}
    <div className={styles.resultGrid}>{stats.map(([label, value]) => <div key={String(label)} className={styles.resultStat}><span>{label}</span><strong>{value}</strong></div>)}</div>
    {!saved && <p className={styles.notice}>{t('These are local preview values, not a successful persistence receipt.')}</p>}
    {(session.mode === 'LEARN' || flash) && <div className={styles.improvementRow}>
      <div><span>{t('Eventually correct')}</span><strong>{t('{{value}} of {{total}}', { value: eventual, total: session.questions.length })}</strong></div>
      <div><span>{flash ? t('Marked remembered') : t('Corrected during practice')}</span><strong>{flash ? eventual : corrected}</strong></div>
      {!flash && <div><span>{t('Still unresolved')}</span><strong>{Math.max(0, session.questions.length - eventual)}</strong></div>}
    </div>}
    <div className={styles.actions}><button type="button" className={styles.primary} onClick={() => setReview(v => !v)}>{review ? t('Hide answer review') : t('Review Answers')}</button><button type="button" className={styles.secondary} disabled={status === 'saving'} onClick={() => setRestartOpen(true)}>{restartLabel ?? t('Retry this Quiz')}</button><Link className={styles.secondary} to={backTo}>{backLabel ?? t('Return to Library')}</Link><Link className={styles.textLink} to="/home">{t('Back to Home')}</Link></div>
    {restartOpen && <LearnDialog title={t('Start a new attempt?')} onClose={() => setRestartOpen(false)}><p className={styles.body}>{t('This starts a new attempt and clears the saved progress of this one. Your results above stay in your learning history.')}</p><div className={styles.actions}><button type="button" className={styles.secondary} onClick={() => setRestartOpen(false)}>{t('Keep these results')}</button><button type="button" className={styles.primary} onClick={() => { setRestartOpen(false); restart(); }}>{t('Start new attempt')}</button></div></LearnDialog>}
    {review && <section className={styles.reviewList}><h2>{t('Your answers, with context')}</h2>{session.questions.map((q, i) => { const attempts = session.attempts.filter(a => a.questionId === q.id); const first = attempts[0]; return <article key={q.id} className={styles.panel}><div className={styles.pageToolbar}><h3>{t('Question {{number}}', { number: i + 1 })}</h3><span className={styles.badge}>{flash ? first?.outcome === 'SELF_MASTERED' ? t('Remembered') : t('Still learning') : !first?.chosenOptionKeys?.length ? t('Unanswered') : isCorrectSelection(q, first.chosenOptionKeys) ? t('Correct') : t('Incorrect')}</span></div><QuestionRenderer question={q} selected={flash ? [] : first?.chosenOptionKeys ?? []} reveal readOnly />
      {attempts.length > 1 && <details><summary>{t('learn.laterAttempts', { count: attempts.length - 1 })}</summary><ul className={styles.attemptList}>{attempts.slice(1).map(a => <li key={a.sequence}>{t('Attempt {{number}}', { number: a.attemptNo })}: {flash ? a.outcome === 'SELF_MASTERED' ? t('Remembered') : t('Still learning') : `${a.chosenOptionKeys?.join(', ') || t('No selection')} · ${isCorrectSelection(q, a.chosenOptionKeys ?? []) ? t('Correct') : t('Incorrect')}`}</li>)}</ul></details>}</article>; })}</section>}
  </div>;
}
