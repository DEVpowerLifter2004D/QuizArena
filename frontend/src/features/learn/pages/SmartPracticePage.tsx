import { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mascot } from '@/shared/components/ui/Mascot';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { useAppSelector } from '@/features/auth/store/hooks';
import { normalizeApiError } from '@/shared/api/apiError';
import { hubApi } from '../api/hub.api';
import { learnApi } from '../api/learn.api';
import { useLearnOwner, useLearnResource } from '../hooks/useLearnResource';
import { HubTabs } from '../components/hub/HubTabs';
import { LearnEmpty, LearnError, LearnLoading } from '../components/LearnStates';
import { questionIssue } from '../components/questions/QuestionRenderer';
import type { RecommendedQuestion } from '../types/hub.types';
import { learnRoutes } from '../utils/learnRoutes';
import { percent } from '../utils/hubFormat';
import { saveSmartPracticeDraft } from '../utils/smartPracticeStore';
import { sessionStorageKey, removeSession } from '../utils/sessionPersistence';
import styles from '../styles/Learn.module.css';

const COUNTS = [5, 10, 15, 20] as const;

export function SmartPracticePage() {
  const owner = useLearnOwner();
  const userId = useAppSelector(state => state.auth.user?.id);
  const navigate = useNavigate();
  const weak = useLearnResource(useCallback((signal: AbortSignal) => hubApi.weakConcepts(signal), []));
  const mine = useLearnResource(useCallback((signal: AbortSignal) => learnApi.my(signal), []));
  const [count, setCount] = useState<number>(10);
  const [scope, setScope] = useState('');
  const [preview, setPreview] = useState<RecommendedQuestion[] | null>(null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');

  const prepare = async () => {
    if (busy) return;
    setBusy(true); setError(''); setPreview(null);
    try { setPreview(await hubApi.recommendedQuestions(count, scope ? Number(scope) : null)); }
    catch (e: unknown) { setError(normalizeApiError(e).message); }
    finally { setBusy(false); }
  };

  const topics = useMemo(() => {
    if (!preview) return [];
    const map = new Map<string, number>();
    for (const item of preview) map.set(item.conceptName, (map.get(item.conceptName) ?? 0) + 1);
    return [...map.entries()].map(([name, questions]) => ({ name, questions }));
  }, [preview]);

  const start = () => {
    if (!preview || !userId) return;
    const invalid = preview.map(item => questionIssue(item.question)).find(Boolean);
    if (invalid) { setError(invalid); return; }
    const quizSetId = scope ? Number(scope) : null;
    saveSmartPracticeDraft(owner, {
      questions: preview.map(item => item.question), quizSetId, requested: count, createdAt: new Date().toISOString(),
      reasons: preview.map(item => ({ questionId: item.question.id, reason: item.reason, conceptName: item.conceptName })),
    });
    // A finished Smart Practice snapshot must not replace this new question set.
    removeSession(sessionStorageKey(userId, quizSetId ?? 0, 'SMART_PRACTICE'));
    navigate(learnRoutes.smartPracticeSession);
  };

  const hasEvidence = weak.data !== null && weak.data.length > 0;
  return <div className={styles.learn}>
    <HubTabs />
    <section className={`${styles.hubBanner} ${styles.practiceBanner}`}>
      <div>
        <p className={styles.eyebrow}>SMART PRACTICE</p>
        <h1>Practice what you struggle with.</h1>
        <p>Focus on your weak topics and improve with each session.</p>
      </div>
      <Mascot mascotId="brainy" className={styles.bannerMascot} />
    </section>

    <section className={styles.panel} aria-labelledby="weak-concepts-title">
      <div><h2 id="weak-concepts-title">Topics to improve</h2>
        <p className={styles.muted}>{hasEvidence ? 'These topics need a little more practice.' : 'Your practice topics appear as you learn.'}</p></div>
      {weak.loading && <LearnLoading label="Reading your learning history…" />}
      {weak.error && <LearnError message={weak.error.message} retry={weak.retry} />}
      {!weak.loading && !weak.error && !hasEvidence && <LearnEmpty title="Keep learning to unlock personalized practice.">
        Finish a few quiz sessions and your weak topics will appear here. <Link to={learnRoutes.library}>Explore quizzes</Link>
      </LearnEmpty>}
      {hasEvidence && <ul className={styles.conceptCards}>
        {weak.data!.map(concept => <li key={concept.conceptId} className={styles.conceptCard}>
          <div className={styles.conceptCardHead}><strong>{concept.conceptName}</strong><span className={styles.practiceTag}>Needs practice</span></div>
          <p className={styles.conceptMastery}>{percent(concept.masteryScore)} <span>Mastery</span></p>
          <div className={styles.masteryTrack} role="img" aria-label={`${percent(concept.masteryScore)} mastery`}>
            <span style={{ width: `${Math.max(2, Math.min(100, Math.round(concept.masteryScore * 100)))}%` }} />
          </div>
          <p className={styles.small}>Based on {concept.seenCount} previous answer{concept.seenCount === 1 ? '' : 's'}.</p>
        </li>)}
      </ul>}
    </section>

    <section className={styles.panel} aria-labelledby="practice-setup-title">
      <div><h2 id="practice-setup-title">Set up your practice</h2><p className={styles.muted}>Choose how many questions you want and where they come from.</p></div>
      <div className={styles.practiceConfig}>
        <label>Number of questions
          <select value={count} onChange={e => { setCount(Number(e.target.value)); setPreview(null); }}>
            {COUNTS.map(value => <option key={value} value={value}>{value} questions</option>)}
          </select>
        </label>
        <label>Practice scope
          <select value={scope} onChange={e => { setScope(e.target.value); setPreview(null); }}>
            <option value="">All my topics</option>
            {mine.data?.map(quiz => <option key={quiz.id} value={quiz.id}>{quiz.title}</option>)}
          </select>
        </label>
      </div>
      {mine.error && <p className={styles.small}>Your quiz sets could not be listed. Practice still covers all your topics.</p>}
      <div className={styles.actions}>
        <button type="button" className={styles.primary} disabled={busy || !hasEvidence} onClick={() => void prepare()}>{busy ? 'Preparing…' : 'Prepare practice'}</button>
      </div>
      {error && <LearnError message={error} />}
      {preview && preview.length === 0 && <LearnEmpty title="No matching questions in this quiz set.">
        Try another quiz set or a broader practice scope. <Link to={learnRoutes.library}>Explore quizzes</Link>
      </LearnEmpty>}
      {preview && preview.length > 0 && <div className={styles.preparedPanel}>
        <div><h3>Your practice is ready!</h3>
          <p className={styles.muted}>{preview.length} question{preview.length === 1 ? '' : 's'} to help strengthen {topics.length} topic{topics.length === 1 ? '' : 's'}.{preview.length < count ? ` ${preview.length} matching questions are available.` : ''}</p>
        </div>
        <ul className={styles.topicSummary}>
          {topics.map(topic => <li key={topic.name}><span><WorkspaceIcon name="spark" size={16} />{topic.name}</span><strong>{topic.questions} question{topic.questions === 1 ? '' : 's'}</strong></li>)}
        </ul>
        <button type="button" className={styles.primary} onClick={start}>Start practice <WorkspaceIcon name="arrow" size={18} /></button>
      </div>}
    </section>
  </div>;
}
