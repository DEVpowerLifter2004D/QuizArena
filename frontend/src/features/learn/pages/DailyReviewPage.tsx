import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLocalizedMessage } from '@/i18n/useLocalizedMessage';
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
  const { t } = useTranslation();
  if (totalPages <= 1) return null;
  return <div className={styles.pager}>
    <button type="button" className={styles.secondary} disabled={page <= 1} onClick={() => onChange(page - 1)}>{t('Previous')}</button>
    <span className={styles.small}>{t('Page {{page}} of {{total}}', { page, total: totalPages })} · {label}</span>
    <button type="button" className={styles.secondary} disabled={page >= totalPages} onClick={() => onChange(page + 1)}>{t('Next')}</button>
  </div>;
}

export function DailyReviewPage() {
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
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
        <p className={styles.eyebrow}>{t('DAILY REVIEW')}</p>
        <h1>{t('Make knowledge stick.')}</h1>
        <p>{t("Review what you've learned before it fades away.")}</p>
      </div>
      <Mascot mascotId="memo" className={styles.bannerMascot} />
    </section>

    <section className={styles.statRow} aria-label={t('Review statistics')}>
      {[
        { key: 'due', label: t('Due now'), value: stats?.totalDue, tone: 'mint', icon: 'review' as const },
        { key: 'overdue', label: t('Overdue'), value: stats?.totalOverdue, tone: 'coral', icon: 'clock' as const },
        { key: 'today', label: t('Reviewed today'), value: stats?.totalReviewsToday, tone: 'violet', icon: 'check' as const },
        { key: 'tracked', label: t('Tracked questions'), value: stats?.totalTrackedQuestions, tone: 'blue', icon: 'book' as const },
      ].map(card => <div key={card.key} className={styles.statCard} data-tone={card.tone}>
        <span className={styles.statIcon}><WorkspaceIcon name={card.icon} size={20} /></span>
        <span className={styles.statLabel}>{card.label}</span>
        <strong>{statistics.loading ? '…' : statistics.error ? '—' : card.value ?? 0}</strong>
      </div>)}
    </section>
    {statistics.error && <LearnError message={t('Review statistics could not be loaded. {{error}}', { error: localize(statistics.error.message) })} retry={statistics.retry} />}

    <div className={styles.segmented} role="group" aria-label={t('Daily Review views')}>
      <button type="button" aria-pressed={view === 'queue'} onClick={() => setParams({})}>{t('Due queue')}</button>
      <button type="button" aria-pressed={view === 'history'} onClick={() => setParams({ tab: 'history' })}>{t('Review history')}</button>
      <Link className={styles.primary} to={learnRoutes.reviewSession} aria-disabled={stats ? stats.totalDue === 0 : undefined}
        onClick={event => { if (stats && stats.totalDue === 0) event.preventDefault(); }}>{t('Start Daily Review')}</Link>
    </div>
    {stats && stats.totalDue === 0 && <div className={styles.allCaughtUp} role="status">
      <strong>{t("You're all caught up!")}</strong>
      <span>{t('New reviews appear when your questions are due.')}</span>
    </div>}

    {view === 'queue' ? <section className={styles.panel} aria-labelledby="review-queue-title">
      <div className={styles.pageToolbar}><div><h2 id="review-queue-title">{t('Ready for review')}</h2><p className={styles.muted}>{queue.data ? queue.data.totalCount === 0 ? t('Nothing is due right now.') : t('learn.readyCount', { count: queue.data.totalCount }) : t('Checking your review queue…')}</p></div></div>
      {queue.loading && <LearnLoading label={t('Loading your due questions…')} />}
      {queue.error && <LearnError message={queue.error.message} retry={queue.retry} />}
      {!queue.loading && !queue.error && queue.data && queue.data.items.length === 0 && <LearnEmpty title={t("You're all caught up!")}>
        {t('Nothing is due right now.')} <Link to={learnRoutes.library}>{t('Explore quizzes')}</Link> {t('to add fresh knowledge.')}
      </LearnEmpty>}
      {!queue.loading && !queue.error && queue.data && queue.data.items.length > 0 && <ul className={styles.queueList}>
        {queue.data.items.map(item => <li key={item.questionId} className={styles.queueItem}>
          <div><p className={styles.queueText}>{item.questionText}</p>
            <div className={styles.chips}>
              {item.categoryName && <span>{item.categoryName}</span>}
              <span>{t('{{level}} difficulty', { level: difficultyLabel(item.difficulty) })}</span>
              <span>{item.isOverdue ? t('Overdue') : t('Due now')}</span>
              <span>{t('learn.interval', { count: item.interval })}</span>
            </div>
            <p className={styles.small}>{dueLabel(item.nextReviewAt, item.isOverdue)}</p>
          </div>
        </li>)}
      </ul>}
      {queue.data && <Pager page={queue.data.page} totalPages={queue.data.totalPages} onChange={setQueuePage} label={t('due questions')} />}
    </section> : <section className={styles.panel} aria-labelledby="review-history-title">
      <div className={styles.pageToolbar}><div><h2 id="review-history-title">{t('Review history')}</h2><p className={styles.muted}>{history.data ? t('learn.recordedReviews', { count: history.data.totalCount }) : t('Loading recorded reviews…')}</p></div>
        <div className={styles.chips} role="group" aria-label={t('Filter by rating')}>
          <button type="button" className={styles.chipButton} aria-pressed={rating === null} onClick={() => { setRating(null); setHistoryPage(1); }}>{t('All')}</button>
          {RATINGS.map(value => <button key={value} type="button" className={styles.chipButton} aria-pressed={rating === value} onClick={() => { setRating(value); setHistoryPage(1); }}>{ratingLabel(value)}</button>)}
        </div>
      </div>
      {history.loading && <LearnLoading label={t('Loading review history…')} />}
      {history.error && <LearnError message={history.error.message} retry={history.retry} />}
      {!history.loading && !history.error && history.data && history.data.items.length === 0 && <LearnEmpty title={t('No reviews recorded yet.')}>{t('Each saved rating appears here.')}</LearnEmpty>}
      {!history.loading && !history.error && history.data && history.data.items.length > 0 && <ul className={styles.dataList}>
        {history.data.items.map((item, index) => <li key={`${item.questionId}:${item.reviewedAt}:${index}`} className={styles.dataRow}>
          <div><strong>{item.questionText || t('Question')}</strong>
            <p className={styles.small}>{t('Reviewed {{date}}', { date: formatDateTime(item.reviewedAt) })}</p></div>
          <div className={styles.dataMeta}>
            <span className={styles.ratingChip} data-rating={item.rating}>{ratingLabel(item.rating)}</span>
            {item.nextReviewAt && <span className={styles.small}>{t('Next review {{date}}', { date: formatDateTime(item.nextReviewAt) })}</span>}
          </div>
        </li>)}
      </ul>}
      {history.data && <Pager page={history.data.page} totalPages={history.data.totalPages} onChange={setHistoryPage} label={t('review events')} />}
    </section>}
  </div>;
}
