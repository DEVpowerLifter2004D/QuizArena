import { useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '@/features/auth/store/hooks';
import { LearnEmpty } from '../components/LearnStates';
import { SessionWorkspace } from '../components/session/SessionWorkspace';
import type { SessionLoader } from '../hooks/useLearningSession';
import { useLearnOwner } from '../hooks/useLearnResource';
import { learnRoutes } from '../utils/learnRoutes';
import { peekSmartPracticeDraft, smartPracticeReason } from '../utils/smartPracticeStore';
import styles from '../styles/Learn.module.css';

export function SmartPracticeSessionPage() {
  const owner = useLearnOwner();
  const userId = useAppSelector(state => state.auth.user?.id);
  const draft = useMemo(() => peekSmartPracticeDraft(owner), [owner]);
  const load = useCallback<SessionLoader>(async () => {
    const current = peekSmartPracticeDraft(owner);
    if (!current) throw new Error('Start Smart Practice from the setup screen to choose your questions.');
    return { title: 'Smart Practice', questions: current.questions, quizSetId: current.quizSetId };
  }, [owner]);
  if (!userId) return <div className={styles.learn}><LearnEmpty title="Sign in to practise.">Smart Practice uses your own quiz history.</LearnEmpty><Link to={learnRoutes.smartPractice}>Back to Smart Practice</Link></div>;
  return <SessionWorkspace key={`${owner}:${draft?.createdAt ?? 'none'}`} userId={userId} owner={owner} mode="SMART_PRACTICE"
    quizSetId={draft?.quizSetId ?? null} load={load} exitTo={learnRoutes.smartPractice}
    resultBackTo={learnRoutes.smartPractice} resultBackLabel="Back to Smart Practice" restartLabel="Prepare another practice"
    reasonFor={questionId => smartPracticeReason(draft, questionId)} />;
}
