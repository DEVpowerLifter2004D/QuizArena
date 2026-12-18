import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mascot } from '@/shared/components/ui/Mascot';
import { hubApi } from '../api/hub.api';
import { useLearnResource } from '../hooks/useLearnResource';
import { HubTabs } from '../components/hub/HubTabs';
import { LearnEmpty, LearnError, LearnLoading } from '../components/LearnStates';
import type { MisconceptionStatus } from '../types/hub.types';
import { learnRoutes } from '../utils/learnRoutes';
import { formatDay } from '../utils/hubFormat';
import styles from '../styles/Learn.module.css';

const PAGE_SIZE = 20;
const STATUSES: readonly MisconceptionStatus[] = ['PENDING', 'ACTIVE', 'VERIFYING', 'RESOLVED'];
const STATUS_LABEL: Record<string, string> = {
  PENDING: 'Being monitored', ACTIVE: 'Needs attention', VERIFYING: 'Improving', RESOLVED: 'Resolved',
};
export const statusLabel = (status: string) => STATUS_LABEL[status] ?? 'Being monitored';

export function MisconceptionsPage() {
  const [status, setStatus] = useState<MisconceptionStatus | null>(null);
  const [page, setPage] = useState(1);
  const list = useLearnResource(useCallback((signal: AbortSignal) => hubApi.misconceptions(status, page, PAGE_SIZE, signal), [status, page]));
  return <div className={styles.learn}>
    <HubTabs />
    <section className={`${styles.hubBanner} ${styles.mistakeBanner}`}>
      <div>
        <p className={styles.eyebrow}>MISCONCEPTIONS</p>
        <h1>Understand your mistakes.</h1>
        <p>See topics you've struggled with and track your improvement.</p>
      </div>
      <Mascot mascotId="scout" className={styles.bannerMascot} />
    </section>

    <div className={styles.chips} role="group" aria-label="Filter by topic status">
      <button type="button" className={styles.chipButton} aria-pressed={status === null} onClick={() => { setStatus(null); setPage(1); }}>All topics</button>
      {STATUSES.map(value => <button key={value} type="button" className={styles.chipButton} data-status={value} aria-pressed={status === value}
        onClick={() => { setStatus(value); setPage(1); }}>{statusLabel(value)}</button>)}
    </div>

    <section className={styles.panel} aria-labelledby="diagnosis-list-title">
      <div className={styles.pageToolbar}><div><h2 id="diagnosis-list-title">Your topics</h2>
        <p className={styles.muted}>{list.data ? `${list.data.totalCount} topic${list.data.totalCount === 1 ? '' : 's'}${status ? ` · ${statusLabel(status).toLowerCase()}` : ''}.` : 'Loading your topics…'}</p></div></div>
      {list.loading && <LearnLoading label="Loading your topics…" />}
      {list.error && <LearnError message={list.error.message} retry={list.retry} />}
      {!list.loading && !list.error && list.data && list.data.items.length === 0 && <LearnEmpty title="Nothing here yet.">
        Topics appear when your answers show a repeated misunderstanding. <Link to={learnRoutes.smartPractice}>Open Smart Practice</Link>
      </LearnEmpty>}
      {!list.loading && !list.error && list.data && list.data.items.length > 0 && <ul className={styles.diagnosisList}>
        {list.data.items.map(item => <li key={item.id} className={styles.diagnosisCard}>
          <div>
            <div className={styles.diagnosisHead}><strong>{item.conceptName}</strong><span className={styles.statusPill} data-status={item.status}>{statusLabel(item.status)}</span></div>
            <p className={styles.small}>First noticed {formatDay(item.firstDetectedAt)} · Updated {formatDay(item.updatedAt)}{item.resolvedAt ? ` · Resolved ${formatDay(item.resolvedAt)}` : ''}</p>
          </div>
          <Link className={styles.secondary} to={learnRoutes.misconception(item.id)}>View details</Link>
        </li>)}
      </ul>}
      {list.data && list.data.totalPages > 1 && <div className={styles.pager}>
        <button type="button" className={styles.secondary} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span className={styles.small}>Page {list.data.page} of {list.data.totalPages}</span>
        <button type="button" className={styles.secondary} disabled={page >= list.data.totalPages} onClick={() => setPage(page + 1)}>Next</button>
      </div>}
    </section>
  </div>;
}
