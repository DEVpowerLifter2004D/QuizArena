import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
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
export const statusLabel = (status: string) => i18n.t(STATUS_LABEL[status] ?? 'Being monitored');

export function MisconceptionsPage() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<MisconceptionStatus | null>(null);
  const [page, setPage] = useState(1);
  const list = useLearnResource(useCallback((signal: AbortSignal) => hubApi.misconceptions(status, page, PAGE_SIZE, signal), [status, page]));
  return <div className={styles.learn}>
    <HubTabs />
    <section className={`${styles.hubBanner} ${styles.mistakeBanner}`}>
      <div>
        <p className={styles.eyebrow}>{t('MISCONCEPTIONS')}</p>
        <h1>{t('Understand your mistakes.')}</h1>
        <p>{t("See topics you've struggled with and track your improvement.")}</p>
      </div>
      <Mascot mascotId="scout" className={styles.bannerMascot} />
    </section>

    <div className={styles.chips} role="group" aria-label={t('Filter by topic status')}>
      <button type="button" className={styles.chipButton} aria-pressed={status === null} onClick={() => { setStatus(null); setPage(1); }}>{t('All topics')}</button>
      {STATUSES.map(value => <button key={value} type="button" className={styles.chipButton} data-status={value} aria-pressed={status === value}
        onClick={() => { setStatus(value); setPage(1); }}>{statusLabel(value)}</button>)}
    </div>

    <section className={styles.panel} aria-labelledby="diagnosis-list-title">
      <div className={styles.pageToolbar}><div><h2 id="diagnosis-list-title">{t('Your topics')}</h2>
        <p className={styles.muted}>{list.data ? `${t('count.topic', { count: list.data.totalCount })}${status ? ` · ${statusLabel(status).toLowerCase()}` : ''}.` : t('Loading your topics…')}</p></div></div>
      {list.loading && <LearnLoading label={t('Loading your topics…')} />}
      {list.error && <LearnError message={list.error.message} retry={list.retry} />}
      {!list.loading && !list.error && list.data && list.data.items.length === 0 && <LearnEmpty title={t('Nothing here yet.')}>
        {t('Topics appear when your answers show a repeated misunderstanding.')} <Link to={learnRoutes.smartPractice}>{t('Open Smart Practice')}</Link>
      </LearnEmpty>}
      {!list.loading && !list.error && list.data && list.data.items.length > 0 && <ul className={styles.diagnosisList}>
        {list.data.items.map(item => <li key={item.id} className={styles.diagnosisCard}>
          <div>
            <div className={styles.diagnosisHead}><strong>{item.conceptName}</strong><span className={styles.statusPill} data-status={item.status}>{statusLabel(item.status)}</span></div>
            <p className={styles.small}>{t('First noticed {{date}}', { date: formatDay(item.firstDetectedAt) })} · {t('Updated {{date}}', { date: formatDay(item.updatedAt) })}{item.resolvedAt ? ` · ${t('Resolved {{date}}', { date: formatDay(item.resolvedAt) })}` : ''}</p>
          </div>
          <Link className={styles.secondary} to={learnRoutes.misconception(item.id)}>{t('View details')}</Link>
        </li>)}
      </ul>}
      {list.data && list.data.totalPages > 1 && <div className={styles.pager}>
        <button type="button" className={styles.secondary} disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('Previous')}</button>
        <span className={styles.small}>{t('Page {{page}} of {{total}}', { page: list.data.page, total: list.data.totalPages })}</span>
        <button type="button" className={styles.secondary} disabled={page >= list.data.totalPages} onClick={() => setPage(page + 1)}>{t('Next')}</button>
      </div>}
    </section>
  </div>;
}
