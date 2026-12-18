import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppSelector } from '@/features/auth/store/hooks';
import { Mascot } from '@/shared/components/ui/Mascot';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { learnApi } from '../api/learn.api';
import { useLearnResource } from '../hooks/useLearnResource';
import { LearnEmpty, LearnError, LearnLoading } from '../components/LearnStates';
import { questionIssue } from '../components/questions/QuestionRenderer';
import { learnRoutes, modeDuration, modeLabel, parseQuizId, clock } from '../utils/learnRoutes';
import { saveSessionConfig } from '../utils/sessionConfig';
import type { LearningMode } from '../types/learn.types';
import styles from '../styles/Learn.module.css';

const MODES = [
  { mode: 'LEARN', icon: 'book', description: 'Study questions with instant feedback and practise your mistakes.' },
  { mode: 'FLASHCARD', icon: 'review', description: 'Recall answers and strengthen your memory.' },
  { mode: 'TEST', icon: 'target', description: 'Check your knowledge at your own pace.' },
  { mode: 'EXAM', icon: 'clock', description: 'Simulate a real exam and manage your time.' },
] as const;

const COUNT_PRESETS = [10, 15, 20, 30];
const DURATION_PRESETS = [5, 10, 15, 30, 60];

export function QuizDetailsPage() {
  const { quizSetId } = useParams(); const id = parseQuizId(quizSetId); const userId = useAppSelector(s => s.auth.user?.id);
  const navigate = useNavigate();
  const detail = useLearnResource(useCallback((signal: AbortSignal) => id ? learnApi.detail(id, signal) : Promise.reject(new Error('Invalid quiz ID')), [id]));
  const practice = useLearnResource(useCallback((signal: AbortSignal) => id ? learnApi.practice(id, signal) : Promise.reject(new Error('Invalid quiz ID')), [id]));
  const [mode, setMode] = useState<LearningMode>('LEARN');
  const [count, setCount] = useState(10);
  const [minutes, setMinutes] = useState(10);
  const [untimed, setUntimed] = useState(false);
  const [shuffle, setShuffle] = useState(true);
  const pool = practice.data ?? [];
  const max = pool.length;
  const isAssessment = mode === 'TEST' || mode === 'EXAM';

  useEffect(() => {
    const fallback = modeDuration(mode, max || 10);
    setMinutes(Math.max(1, Math.round((fallback ?? 600) / 60)));
    setCount(previous => Math.min(Math.max(1, previous), Math.max(1, max || 10)));
  }, [mode, max]);

  const durationSeconds = isAssessment ? (mode === 'TEST' && untimed ? null : minutes * 60) : null;
  const invalid = pool.find(q => questionIssue(q));
  const eligible = !practice.loading && !practice.error && pool.length > 0 && pool.length <= 1000 && !invalid;
  // One question and no timer means there is nothing to configure: start directly.
  const simpleStart = eligible && max === 1 && !isAssessment;
  const selectedCount = Math.min(Math.max(1, count), Math.max(1, max));
  const presets = useMemo(() => COUNT_PRESETS.filter(value => value < max), [max]);

  const start = () => {
    if (!id || !userId) return;
    saveSessionConfig(userId, id, mode, { count: selectedCount, durationSeconds, shuffle });
    navigate(learnRoutes.session(id, mode));
  };

  if (!id) return <div className={styles.learn}><LearnEmpty title="That quiz address is invalid.">Return to the library to choose a quiz.</LearnEmpty><Link to={learnRoutes.library}>Back to Library</Link></div>;
  if (detail.loading) return <div className={styles.learn}><LearnLoading label="Opening your quiz…" /></div>;
  if (!detail.data) return <div className={styles.learn}><LearnError message={detail.error?.message ?? 'Quiz unavailable.'} retry={detail.retry} /><Link to={learnRoutes.library}>Back to Library</Link></div>;
  const quiz = detail.data;
  return <div className={styles.learn}><Link className={styles.backLink} to={learnRoutes.library}>← Back to Library</Link>
    <section className={styles.detailBanner}><div><p className={styles.eyebrow}>{quiz.categoryName || 'YOUR LEARNING COLLECTION'}</p><h1>{quiz.title}</h1><p className={styles.preserveText}>{quiz.description || 'A fresh opportunity to learn something new.'}</p><div className={styles.chips}><span>{quiz.isPublic ? 'Public' : 'Private'}</span><span>By {quiz.creatorUsername}</span><span>{quiz.questionCount} questions</span></div></div><Mascot mascotId="quizzy" className={styles.detailMascot} /></section>
    <div className={styles.pageToolbar}><div><p className={styles.eyebrow}>Step 1</p><h2>Choose your learning style</h2><p className={styles.muted}>Pick the way you want to study today.</p></div>{quiz.creatorId === userId && <Link className={styles.secondary} to={learnRoutes.edit(id)}>Edit quiz &amp; questions</Link>}</div>
    <div className={styles.modeGrid}>{MODES.map(item => <button type="button" key={item.mode} className={styles.modeCard} data-mode={item.mode} aria-pressed={mode === item.mode} onClick={() => setMode(item.mode)}><WorkspaceIcon name={item.icon} size={32} /><strong>{modeLabel[item.mode]}</strong><span>{item.description}</span>{mode === item.mode && <span className={styles.modeSelected}>Selected</span>}</button>)}</div>

    {simpleStart ? <section className={styles.quickStart} aria-label="Start your session">
      <div><p className={styles.eyebrow}>Ready</p><h2>Start when you&apos;re ready</h2><p className={styles.muted}>1 question · {modeLabel[mode]} mode.</p></div>
      <button type="button" className={styles.primary} onClick={start}>Start {modeLabel[mode]} <WorkspaceIcon name="arrow" size={20} /></button>
    </section> : <section className={styles.configPanel} aria-labelledby="session-config-title">
      <div className={styles.configIntro}><p className={styles.eyebrow}>Step 2</p><h2 id="session-config-title">Set up {modeLabel[mode]}</h2>
        <p className={styles.muted}>{practice.loading ? 'Checking available questions…' : practice.error ? 'Questions could not be loaded.' : max === 0 ? 'No questions are available for this quiz yet.' : `${max} question${max === 1 ? '' : 's'} available.`}</p></div>
      {practice.error && <LearnError message={practice.error.message} retry={practice.retry} />}
      {!practice.loading && !practice.error && max === 0 && <p className={styles.notice}>This quiz has no approved questions yet, so you cannot start a session.</p>}
      {invalid && <LearnError message="One question in this quiz has unsupported data. Ask its author to review it." />}
      {max > 1000 && <LearnError message="This quiz exceeds the supported 1,000-answer session limit." />}
      {eligible && <div className={styles.configBody}>
        <div className={styles.configFields}>
        <div className={styles.configField}>
          <span className={styles.configLabel}>Number of questions</span>
          <div className={styles.presetRow}>
            {presets.map(value => <button key={value} type="button" className={styles.presetButton} aria-pressed={selectedCount === value} onClick={() => setCount(value)}>{value}</button>)}
            <button type="button" className={styles.presetButton} aria-pressed={selectedCount === max} onClick={() => setCount(max)}>All · {max}</button>
            <label className={styles.customCount}>Custom<input type="number" min={1} max={max} value={selectedCount} onChange={e => setCount(Math.min(max, Math.max(1, Number(e.target.value) || 1)))} /></label>
          </div>
        </div>
        {isAssessment && <div className={styles.configField}>
          <span className={styles.configLabel}>Time limit</span>
          <div className={styles.presetRow}>
            {DURATION_PRESETS.map(value => <button key={value} type="button" className={styles.presetButton} aria-pressed={!untimed && minutes === value} onClick={() => { setMinutes(value); setUntimed(false); }}>{value} min</button>)}
            <label className={styles.customCount}>Custom<input type="number" min={1} max={240} value={minutes} onChange={e => { setMinutes(Math.min(240, Math.max(1, Number(e.target.value) || 1))); setUntimed(false); }} /> min</label>
            {mode === 'TEST' && <button type="button" className={styles.presetButton} aria-pressed={untimed} onClick={() => setUntimed(true)}>No time limit</button>}
          </div>
        </div>}
        <div className={styles.configField}>
          <span className={styles.configLabel}>Question order</span>
          <div className={styles.presetRow}>
            <button type="button" className={styles.presetButton} aria-pressed={shuffle} onClick={() => setShuffle(true)}>Random order</button>
            <button type="button" className={styles.presetButton} aria-pressed={!shuffle} onClick={() => setShuffle(false)}>Question number order</button>
          </div>
        </div>
        </div>
        <aside className={styles.configSummaryCard} aria-label="Your session">
          <h3>Your session</h3>
          <dl className={styles.summaryList}>
            <div><dt>Mode</dt><dd>{modeLabel[mode]}</dd></div>
            <div><dt>Questions</dt><dd>{selectedCount} of {max}</dd></div>
            <div><dt>Time</dt><dd>{durationSeconds === null ? 'No time limit' : clock(durationSeconds)}</dd></div>
            <div><dt>Order</dt><dd>{shuffle ? 'Random order' : 'Question number order'}</dd></div>
          </dl>
          <button type="button" className={styles.primary} onClick={start}>Start {modeLabel[mode]} <WorkspaceIcon name="arrow" size={20} /></button>
        </aside>
      </div>}
    </section>}
  </div>;
}
