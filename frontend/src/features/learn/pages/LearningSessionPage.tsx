import { useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAppSelector } from '@/features/auth/store/hooks';
import { learnApi } from '../api/learn.api';
import { LearnEmpty } from '../components/LearnStates';
import { SessionWorkspace } from '../components/session/SessionWorkspace';
import type { SessionLoader } from '../hooks/useLearningSession';
import { useLearnOwner } from '../hooks/useLearnResource';
import { learnRoutes, modeLabel, parseQuizId } from '../utils/learnRoutes';
import { shuffleQuestions, takeSessionConfig } from '../utils/sessionConfig';
import type { LearningMode } from '../types/learn.types';
import styles from '../styles/Learn.module.css';

export function LearningSessionPage({ mode }: { mode: LearningMode }) {
  const { t } = useTranslation();
  const { quizSetId } = useParams(); const id = parseQuizId(quizSetId); const userId = useAppSelector(s => s.auth.user?.id); const owner = useLearnOwner();
  if (!id || !userId) return <div className={styles.learn}><LearnEmpty title={t('This learning address is invalid.')}>{t('Choose a quiz from the library.')}</LearnEmpty><Link to={learnRoutes.library}>{t('Back to Library')}</Link></div>;
  return <QuizSession key={`${owner}:${id}:${mode}`} userId={userId} quizId={id} mode={mode} owner={owner} />;
}

function QuizSession({ userId, quizId, mode, owner }: { userId: number; quizId: number; mode: LearningMode; owner: string }) {
  const { t } = useTranslation();
  const load = useCallback<SessionLoader>(async (signal: AbortSignal) => {
    const [quiz, questions] = await Promise.all([learnApi.detail(quizId, signal), learnApi.practice(quizId, signal)]);
    // The configuration is consumed once. The chosen ids and order are then
    // frozen inside the session snapshot, so a reload never reshuffles.
    const config = takeSessionConfig(userId, quizId, mode);
    const ordered = config?.shuffle === false
      ? [...questions].sort((a, b) => a.id - b.id)
      : config?.shuffle === true ? shuffleQuestions(questions) : questions;
    const selected = config ? ordered.slice(0, Math.min(config.count, ordered.length)) : ordered;
    return { title: quiz.title, questions: selected, quizSetId: quizId, durationSeconds: config?.durationSeconds };
  }, [quizId, mode, userId]);
  return <SessionWorkspace userId={userId} owner={owner} mode={mode} quizSetId={quizId} load={load}
    exitTo={learnRoutes.details(quizId)} resultBackTo={learnRoutes.library} resultBackLabel={t('Return to Library')} restartLabel={t('Retry this {{mode}}', { mode: modeLabel(mode) })} />;
}
