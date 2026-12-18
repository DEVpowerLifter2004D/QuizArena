import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Mascot } from '@/shared/components/ui/Mascot';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { hubApi } from '../api/hub.api';
import { useLearnResource } from '../hooks/useLearnResource';
import { HubTabs } from '../components/hub/HubTabs';
import { LearnEmpty, LearnError, LearnLoading } from '../components/LearnStates';
import type { SrsRating } from '../types/hub.types';
import { learnRoutes } from '../utils/learnRoutes';
import { dueLabel, difficultyLabel, formatDateTime, ratingLabel } from '../utils/hubFormat';
import styles from '../styles/Learn.module.css';

const PAGE_SIZE = 20;
const RATINGS: readonly SrsRating[] = ['AGAIN', 'HARD', 'GOOD', 'EASY'];

function Pager({ page, totalPages, onChange, label }: { page: number; totalPages: number; onChange: (page: number) => void; label: string }) {
  if (totalPages <= 1) return null;
  return <div className={styles.pager}>
    <button type="button" className={styles.secondary} disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
    <span className={styles.small}>Page {page} of {totalPages} · {label}</span>
    <button type="button" className={styles.secondary} disabled={page >= totalPages} onClick={() => onChange(page + 1)}>Next</button>
  </div>;
}

export function DailyReviewPage() {
  const [params, setParams] = useSearchParams();
  const view = params.get('tab') === 'history' ? 'history' : 'queue';
  const [queuePage, setQueuePage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const [rating, setRating] = useState<SrsRating | null>(null);
  const statistics = useLearnResource(useCallback((signal: AbortSignal) => hubApi.srsStatistics(signal), []));
  const queue = useLearnResource(useCallback((signal: AbortSignal) => hubApi.srsDue(queuePage, PAGE_SIZE, signal), [queuePage]));
  const history = useLearnResource(useCallback((signal: AbortSignal) => hubApi.srsHistory(historyPage, PAGE_SIZE, rating, signal), [historyPage, rating]));
  const stats = statistics.data;
  return <div className={styles.learn}>
    <HubTabs />
    <section className={`${styles.hubBanner} ${styles.reviewBanner}`}>
      <div>
        <p className={styles.eyebrow}>DAILY REVIEW</p>
        <h1>Make knowledge stick.</h1>
        <p>Review what you’ve learned before it fades away.</p>
      </div>
      <Mascot mascotId="memo" className={styles.bannerMascot} />
    </section>

    <section className={styles.statRow} aria-label="Review statistics">
      {[
        { key: 'due', label: 'Due now', value: stats?.totalDue, tone: 'mint', icon: 'review' as const },
        { key: 'overdue', label: 'Overdue', value: stats?.totalOverdue, tone: 'coral', icon: 'clock' as const },
        { key: 'today', label: 'Reviewed today', value: stats?.totalReviewsToday, tone: 'violet', icon: 'check' as const },
        { key: 'tracked', label: 'Tracked questions', value: stats?.totalTrackedQuestions, tone: 'blue', icon: 'book' as const },
      ].map(card => <div key={card.key} className={styles.statCard} data-tone={card.tone}>
        <span className={styles.statIcon}><WorkspaceIcon name={card.icon} size={20} /></span>
        <span className={styles.statLabel}>{card.label}</span>
        <strong>{statistics.loading ? '…' : statistics.error ? '—' : card.value ?? 0}</strong>
      </div>)}
    </section>
    {statistics.error && <LearnError message={`Review statistics could not be loaded. ${statistics.error.message}`} retry={statistics.retry} />}

    <div className={styles.segmented} role="group" aria-label="Daily Review views">
      <button type="button" aria-pressed={view === 'queue'} onClick={() => setParams({})}>Due queue</button>
      <button type="button" aria-pressed={view === 'history'} onClick={() => setParams({ tab: 'history' })}>Review history</button>
      <Link className={styles.primary} to={learnRoutes.reviewSession} aria-disabled={stats ? stats.totalDue === 0 : undefined}
        onClick={event => { if (stats && stats.totalDue === 0) event.preventDefault(); }}>Start Daily Review</Link>
    </div>
    {stats && stats.totalDue === 0 && <div className={styles.allCaughtUp} role="status">
      <strong>You're all caught up!</strong>
      <span>New reviews appear when your questions are due.</span>
    </div>}

    {view === 'queue' ? <section className={styles.panel} aria-labelledby="review-queue-title">
      <div className={styles.pageToolbar}><div><h2 id="review-queue-title">Ready for review</h2><p className={styles.muted}>{queue.data ? queue.data.totalCount === 0 ? 'Nothing is due right now.' : `${queue.data.totalCount} question${queue.data.totalCount === 1 ? '' : 's'} ready to review.` : 'Checking your review queue…'}</p></div></div>
      {queue.loading && <LearnLoading label="Loading your due questions…" />}
      {queue.error && <LearnError message={queue.error.message} retry={queue.retry} />}
      {!queue.loading && !queue.error && queue.data && queue.data.items.length === 0 && <LearnEmpty title="You're all caught up!">
        Nothing is due right now. <Link to={learnRoutes.library}>Explore quizzes</Link> to add fresh knowledge.
      </LearnEmpty>}
      {!queue.loading && !queue.error && queue.data && queue.data.items.length > 0 && <ul className={styles.queueList}>
        {queue.data.items.map(item => <li key={item.questionId} className={styles.queueItem}>
          <div><p className={styles.queueText}>{item.questionText}</p>
            <div className={styles.chips}>
              {item.categoryName && <span>{item.categoryName}</span>}
              <span>{difficultyLabel(item.difficulty)} difficulty</span>
              <span>{item.isOverdue ? 'Overdue' : 'Due now'}</span>
              <span>Interval {item.interval} day{item.interval === 1 ? '' : 's'}</span>
            </div>
            <p className={styles.small}>{dueLabel(item.nextReviewAt, item.isOverdue)}</p>
          </div>
        </li>)}
      </ul>}
      {queue.data && <Pager page={queue.data.page} totalPages={queue.data.totalPages} onChange={setQueuePage} label="due questions" />}
    </section> : <section className={styles.panel} aria-labelledby="review-history-title">
      <div className={styles.pageToolbar}><div><h2 id="review-history-title">Review history</h2><p className={styles.muted}>{history.data ? `${history.data.totalCount} recorded reviews.` : 'Loading recorded reviews…'}</p></div>
        <div className={styles.chips} role="group" aria-label="Filter by rating">
          <button type="button" className={styles.chipButton} aria-pressed={rating === null} onClick={() => { setRating(null); setHistoryPage(1); }}>All</button>
          {RATINGS.map(value => <button key={value} type="button" className={styles.chipButton} aria-pressed={rating === value} onClick={() => { setRating(value); setHistoryPage(1); }}>{ratingLabel(value)}</button>)}
        </div>
      </div>
      {history.loading && <LearnLoading label="Loading review history…" />}
      {history.error && <LearnError message={history.error.message} retry={history.retry} />}
      {!history.loading && !history.error && history.data && history.data.items.length === 0 && <LearnEmpty title="No reviews recorded yet.">Each saved rating appears here.</LearnEmpty>}
      {!history.loading && !history.error && history.data && history.data.items.length > 0 && <ul className={styles.dataList}>
        {history.data.items.map((item, index) => <li key={`${item.questionId}:${item.reviewedAt}:${index}`} className={styles.dataRow}>
          <div><strong>{item.questionText || 'Question'}</strong>
            <p className={styles.small}>Reviewed {formatDateTime(item.reviewedAt)}</p></div>
          <div className={styles.dataMeta}>
            <span className={styles.ratingChip} data-rating={item.rating}>{ratingLabel(item.rating)}</span>
            {item.nextReviewAt && <span className={styles.small}>Next review {formatDateTime(item.nextReviewAt)}</span>}
          </div>
        </li>)}
      </ul>}
      {history.data && <Pager page={history.data.page} totalPages={history.data.totalPages} onChange={setHistoryPage} label="review events" />}
    </section>}
  </div>;
}
