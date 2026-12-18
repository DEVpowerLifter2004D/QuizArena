import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { hubApi } from '../api/hub.api';
import { useLearnResource } from '../hooks/useLearnResource';
import { LearnEmpty, LearnError, LearnLoading } from '../components/LearnStates';
import { HubTabs } from '../components/hub/HubTabs';
import { statusLabel } from './MisconceptionsPage';
import { learnRoutes, parsePositiveId } from '../utils/learnRoutes';
import { formatDay } from '../utils/hubFormat';
import styles from '../styles/Learn.module.css';

const PAGE_SIZE = 10;

const STATUS_HELP: Record<string, string> = {
  PENDING: "We're watching this topic for a pattern.",
  ACTIVE: "You've made repeated mistakes in this topic.",
  VERIFYING: 'Your recent answers show improvement.',
  RESOLVED: "You've shown improvement in this topic.",
};

const TRANSITION_LABEL: Record<string, string> = {
  PENDING: 'Monitoring started', ACTIVE: 'Difficulty detected', VERIFYING: 'Making progress', RESOLVED: 'Resolved',
};

/** Machine-generated reasons become short, neutral sentences. Unknown text never invents a story. */
function friendlyReason(reason: string): string {
  const value = reason.toLowerCase();
  if (value.includes('recover') || value.includes('correct')) return 'A correct answer is helping this topic improve.';
  if (value.includes('support') || value.includes('incorrect') || value.includes('wrong')) return 'A wrong answer added this topic to your practice.';
  if (value.includes('threshold')) return 'Your recent answers changed this topic\'s status.';
  return 'Your recent answers changed this topic\'s status.';
}

export function MisconceptionDetailPage() {
  const params = useParams();
  const id = parsePositiveId(params.id);
  const detail = useLearnResource(useCallback((signal: AbortSignal) => id ? hubApi.misconception(id, signal) : Promise.reject(new Error('Invalid diagnosis address.')), [id]));
  const [evidencePage, setEvidencePage] = useState(1);
  const [transitionPage, setTransitionPage] = useState(1);
  const evidence = useLearnResource(useCallback((signal: AbortSignal) => id ? hubApi.misconceptionEvidence(id, evidencePage, PAGE_SIZE, signal) : Promise.reject(new Error('Invalid diagnosis address.')), [id, evidencePage]));
  const transitions = useLearnResource(useCallback((signal: AbortSignal) => id ? hubApi.misconceptionTransitions(id, transitionPage, PAGE_SIZE, signal) : Promise.reject(new Error('Invalid diagnosis address.')), [id, transitionPage]));

  if (!id) return <div className={styles.learn}><LearnEmpty title="That topic address is invalid.">Return to the list and choose a topic.</LearnEmpty><Link to={learnRoutes.misconceptions}>Back to Misconceptions</Link></div>;
  const data = detail.data;
  const mistakes = evidence.data?.items.filter(item => item.type === 'SUPPORTING') ?? [];
  const recovery = evidence.data?.items.filter(item => item.type !== 'SUPPORTING') ?? [];
  return <div className={styles.learn}>
    <HubTabs />
    <Link className={styles.backLink} to={learnRoutes.misconceptions}>← Back to Misconceptions</Link>
    {detail.loading && <LearnLoading label="Opening this topic…" />}
    {detail.error && <><LearnError message={detail.error.message} retry={detail.retry} /><Link to={learnRoutes.misconceptions}>Back to Misconceptions</Link></>}
    {data && <>
      <section className={`${styles.hubBanner} ${styles.mistakeBanner}`}>
        <div>
          <div className={styles.diagnosisHead}><p className={styles.eyebrow}>TOPIC REVIEW</p><span className={styles.statusPill} data-status={data.status}>{statusLabel(data.status)}</span></div>
          <h1>{data.conceptName}</h1>
          <p>{STATUS_HELP[data.status] ?? 'Your recent answers decide how this topic is shown.'}</p>
          <p className={styles.small}>First noticed {formatDay(data.firstDetectedAt)}{data.resolvedAt ? ` · Resolved ${formatDay(data.resolvedAt)}` : ` · Updated ${formatDay(data.updatedAt)}`}</p>
        </div>
      </section>

      <section className={styles.statRow} aria-label="Your results in this topic">
        <div className={styles.statCard} data-tone="coral"><span className={styles.statLabel}>Previous mistakes</span><strong>{data.evidenceSummary.distinctSupportingQuestions}</strong><span className={styles.small}>distinct question{data.evidenceSummary.distinctSupportingQuestions === 1 ? '' : 's'}</span></div>
        <div className={styles.statCard} data-tone="mint"><span className={styles.statLabel}>Recovery answers</span><strong>{data.evidenceSummary.distinctRecoveryQuestions}</strong><span className={styles.small}>distinct question{data.evidenceSummary.distinctRecoveryQuestions === 1 ? '' : 's'}</span></div>
        <div className={styles.statCard} data-tone="violet"><span className={styles.statLabel}>Recorded answers</span><strong>{data.evidenceSummary.supportingCount + data.evidenceSummary.recoveryCount}</strong><span className={styles.small}>all recorded answers</span></div>
      </section>

      <section className={styles.panel} aria-labelledby="improvement-title">
        <div><h2 id="improvement-title">Your improvement</h2><p className={styles.muted}>How this topic changed over time.</p></div>
        {transitions.loading && <LearnLoading label="Loading your progress…" />}
        {transitions.error && <LearnError message={transitions.error.message} retry={transitions.retry} />}
        {!transitions.loading && !transitions.error && transitions.data && transitions.data.items.length === 0 && <p className={styles.muted}>No changes recorded yet.</p>}
        {transitions.data && transitions.data.items.length > 0 && <ol className={styles.timeline}>
          {transitions.data.items.map(item => <li key={item.id}>
            <div className={styles.timelineHead}>
              <span className={styles.statusPill} data-status={item.toState}>{TRANSITION_LABEL[item.toState] ?? 'Status changed'}</span>
              <span className={styles.small}>{formatDay(item.createdAt)}</span>
            </div>
            <p className={styles.small}>{friendlyReason(item.reason)}</p>
          </li>)}
        </ol>}
        {transitions.data && transitions.data.totalPages > 1 && <div className={styles.pager}>
          <button type="button" className={styles.secondary} disabled={transitionPage <= 1} onClick={() => setTransitionPage(transitionPage - 1)}>Previous</button>
          <span className={styles.small}>Page {transitions.data.page} of {transitions.data.totalPages}</span>
          <button type="button" className={styles.secondary} disabled={transitionPage >= transitions.data.totalPages} onClick={() => setTransitionPage(transitionPage + 1)}>Next</button>
        </div>}
      </section>

      <section className={styles.panel} aria-labelledby="wrong-questions-title">
        <div><h2 id="wrong-questions-title">Questions you got wrong</h2><p className={styles.muted}>The questions that first showed this misunderstanding.</p></div>
        {evidence.loading && <LearnLoading label="Loading your questions…" />}
        {evidence.error && <LearnError message={evidence.error.message} retry={evidence.retry} />}
        {!evidence.loading && !evidence.error && evidence.data && mistakes.length === 0 && <p className={styles.muted}>No wrong-answer questions on this page.</p>}
        {mistakes.length > 0 && <ul className={styles.evidenceList}>
          {mistakes.map(item => <li key={item.id} className={styles.evidenceItem} data-tone="coral">
            <div className={styles.diagnosisHead}><WorkspaceIcon name="target" size={18} /><span className={styles.small}>Noticed {formatDay(item.detectedAt)}</span></div>
            <p className={styles.evidenceQuestion}>{item.questionText}</p>
          </li>)}
        </ul>}
      </section>

      <section className={styles.panel} aria-labelledby="recovery-title">
        <div><h2 id="recovery-title">Questions showing improvement</h2><p className={styles.muted}>Correct answers in this topic.</p></div>
        {evidence.data && recovery.length === 0 && <p className={styles.muted}>No recovery answers on this page.</p>}
        {recovery.length > 0 && <ul className={styles.evidenceList}>
          {recovery.map(item => <li key={item.id} className={styles.evidenceItem} data-tone="mint">
            <div className={styles.diagnosisHead}><WorkspaceIcon name="check" size={18} /><span className={styles.small}>Answered correctly {formatDay(item.detectedAt)}</span></div>
            <p className={styles.evidenceQuestion}>{item.questionText}</p>
          </li>)}
        </ul>}
        {evidence.data && evidence.data.totalPages > 1 && <div className={styles.pager}>
          <button type="button" className={styles.secondary} disabled={evidencePage <= 1} onClick={() => setEvidencePage(evidencePage - 1)}>Previous</button>
          <span className={styles.small}>Page {evidence.data.page} of {evidence.data.totalPages}</span>
          <button type="button" className={styles.secondary} disabled={evidencePage >= evidence.data.totalPages} onClick={() => setEvidencePage(evidencePage + 1)}>Next</button>
        </div>}
      </section>

      <section className={styles.startPanel}>
        <div><h2>Keep practising</h2><p className={styles.muted}>Practice more questions to keep improving this topic.</p></div>
        <div className={styles.actions}>
          <Link className={styles.primary} to={learnRoutes.smartPractice}>Continue Smart Practice</Link>
          <Link className={styles.secondary} to={learnRoutes.library}>Explore quizzes</Link>
        </div>
      </section>
    </>}
  </div>;
}
