import { useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import { useAppSelector } from '@/features/auth/store/hooks';
import { LearnEmpty } from '../components/LearnStates';
import { SessionWorkspace } from '../components/session/SessionWorkspace';
import type { SessionLoader } from '../hooks/useLearningSession';
import { useLearnOwner } from '../hooks/useLearnResource';
import { learnRoutes } from '../utils/learnRoutes';
import { peekSmartPracticeDraft, smartPracticeReason } from '../utils/smartPracticeStore';
import styles from '../styles/Learn.module.css';

export function SmartPracticeSessionPage() {
  const { t } = useTranslation();
  const owner = useLearnOwner();
  const userId = useAppSelector(state => state.auth.user?.id);
  const draft = useMemo(() => peekSmartPracticeDraft(owner), [owner]);
  const load = useCallback<SessionLoader>(async () => {
    const current = peekSmartPracticeDraft(owner);
    if (!current) throw new Error(i18n.t('Start Smart Practice from the setup screen to choose your questions.'));
    return { title: i18n.t('Smart Practice'), questions: current.questions, quizSetId: current.quizSetId };
  }, [owner]);
  if (!userId) return <div className={styles.learn}><LearnEmpty title={t('Sign in to practise.')}>{t('Smart Practice uses your own quiz history.')}</LearnEmpty><Link to={learnRoutes.smartPractice}>{t('Back to Smart Practice')}</Link></div>;
  return <SessionWorkspace key={`${owner}:${draft?.createdAt ?? 'none'}`} userId={userId} owner={owner} mode="SMART_PRACTICE"
    quizSetId={draft?.quizSetId ?? null} load={load} exitTo={learnRoutes.smartPractice}
    resultBackTo={learnRoutes.smartPractice} resultBackLabel={t('Back to Smart Practice')} restartLabel={t('Prepare another practice')}
    reasonFor={questionId => smartPracticeReason(draft, questionId)} />;
}
