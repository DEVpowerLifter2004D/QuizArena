import { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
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
        <p className={styles.eyebrow}>{t('SMART PRACTICE')}</p>
        <h1>{t('Practice what you struggle with.')}</h1>
        <p>{t('Focus on your weak topics and improve with each session.')}</p>
      </div>
      <Mascot mascotId="brainy" className={styles.bannerMascot} />
    </section>

    <section className={styles.panel} aria-labelledby="weak-concepts-title">
      <div><h2 id="weak-concepts-title">{t('Topics to improve')}</h2>
        <p className={styles.muted}>{hasEvidence ? t('These topics need a little more practice.') : t('Your practice topics appear as you learn.')}</p></div>
      {weak.loading && <LearnLoading label={t('Reading your learning history…')} />}
      {weak.error && <LearnError message={weak.error.message} retry={weak.retry} />}
      {!weak.loading && !weak.error && !hasEvidence && <LearnEmpty title={t('Keep learning to unlock personalized practice.')}>
        {t('Finish a few quiz sessions and your weak topics will appear here.')} <Link to={learnRoutes.library}>{t('Explore quizzes')}</Link>
      </LearnEmpty>}
      {hasEvidence && <ul className={styles.conceptCards}>
        {weak.data!.map(concept => <li key={concept.conceptId} className={styles.conceptCard}>
          <div className={styles.conceptCardHead}><strong>{concept.conceptName}</strong><span className={styles.practiceTag}>{t('Needs practice')}</span></div>
          <p className={styles.conceptMastery}>{percent(concept.masteryScore)} <span>{t('Mastery')}</span></p>
          <div className={styles.masteryTrack} role="img" aria-label={t('{{percent}} mastery', { percent: percent(concept.masteryScore) })}>
            <span style={{ width: `${Math.max(2, Math.min(100, Math.round(concept.masteryScore * 100)))}%` }} />
          </div>
          <p className={styles.small}>{t('learn.basedOnAnswers', { count: concept.seenCount })}</p>
        </li>)}
      </ul>}
    </section>

    <section className={styles.panel} aria-labelledby="practice-setup-title">
      <div><h2 id="practice-setup-title">{t('Set up your practice')}</h2><p className={styles.muted}>{t('Choose how many questions you want and where they come from.')}</p></div>
      <div className={styles.practiceConfig}>
        <label>{t('Number of questions')}
          <select value={count} onChange={e => { setCount(Number(e.target.value)); setPreview(null); }}>
            {COUNTS.map(value => <option key={value} value={value}>{t('count.question', { count: value })}</option>)}
          </select>
        </label>
        <label>{t('Practice scope')}
          <select value={scope} onChange={e => { setScope(e.target.value); setPreview(null); }}>
            <option value="">{t('All my topics')}</option>
            {mine.data?.map(quiz => <option key={quiz.id} value={quiz.id}>{quiz.title}</option>)}
          </select>
        </label>
      </div>
      {mine.error && <p className={styles.small}>{t('Your quiz sets could not be listed. Practice still covers all your topics.')}</p>}
      <div className={styles.actions}>
        <button type="button" className={styles.primary} disabled={busy || !hasEvidence} onClick={() => void prepare()}>{busy ? t('Preparing…') : t('Prepare practice')}</button>
      </div>
      {error && <LearnError message={error} />}
      {preview && preview.length === 0 && <LearnEmpty title={t('No matching questions in this quiz set.')}>
        {t('Try another quiz set or a broader practice scope.')} <Link to={learnRoutes.library}>{t('Explore quizzes')}</Link>
      </LearnEmpty>}
      {preview && preview.length > 0 && <div className={styles.preparedPanel}>
        <div><h3>{t('Your practice is ready!')}</h3>
          <p className={styles.muted}>{t('learn.preparedSummary', { questions: preview.length, topics: topics.length })}{preview.length < count ? ` ${t('learn.preparedAvailable', { count: preview.length })}` : ''}</p>
        </div>
        <ul className={styles.topicSummary}>
          {topics.map(topic => <li key={topic.name}><span><WorkspaceIcon name="spark" size={16} />{topic.name}</span><strong>{t('count.question', { count: topic.questions })}</strong></li>)}
        </ul>
        <button type="button" className={styles.primary} onClick={start}>{t('Start practice')} <WorkspaceIcon name="arrow" size={18} /></button>
      </div>}
    </section>
  </div>;
}
