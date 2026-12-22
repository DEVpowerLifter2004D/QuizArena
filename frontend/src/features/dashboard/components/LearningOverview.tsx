import { useTranslation } from 'react-i18next';
import type { DashboardData } from '../hooks/useDashboardData';
import { OverviewStatCard } from './OverviewStatCard';
import styles from '../styles/Dashboard.module.css';

export function LearningOverview({ data }: { data: DashboardData }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage === 'vi' ? 'vi-VN' : 'en-US';
  const srs = data.srs.resource;
  const mastery = data.mastery.resource;
  const analytics = data.analytics.resource;
  const sessions = data.sessions.resource;
  const topicsStudied = mastery.status === 'success' ? mastery.data.filter(concept => concept.seenCount > 0).length : null;
  const hasObjective = analytics.status === 'success' && analytics.data.overview.questionsAnswered > 0 && (analytics.data.overview.hasObjectiveAccuracy ?? true);
  const accuracy = analytics.status === 'success' && hasObjective ? (analytics.data.overview.objectiveAccuracy ?? analytics.data.overview.accuracy) : null;
  return <section className={styles.overview} aria-label={t('Your learning overview')}>
    <OverviewStatCard index={0} title={t('Due reviews')} icon="review" tone="mint" state={srs.status === 'success' ? srs.data.totalDue === 0 ? 'empty' : 'loaded' : srs.status}
      value={srs.status === 'success' ? srs.data.totalDue : null} description={srs.status === 'success' && srs.data.totalDue === 0 ? t('All caught up!') : t('Ready for review')} error={srs.error ?? undefined} retry={data.srs.retry} />
    <OverviewStatCard index={1} title={t('Topics studied')} icon="spark" tone="violet" state={mastery.status === 'success' ? topicsStudied === 0 ? 'empty' : 'loaded' : mastery.status}
      value={topicsStudied} description={topicsStudied === 0 ? t('Start with a quiz') : t("Topics you've explored")} error={mastery.error ?? undefined} retry={data.mastery.retry} />
    <OverviewStatCard index={2} title={t('Study sessions')} icon="clock" tone="blue" state={sessions.status === 'success' ? sessions.data.totalSessions === 0 ? 'empty' : 'loaded' : sessions.status}
      value={sessions.status === 'success' ? sessions.data.totalSessions : null}
      description={sessions.status === 'success' ? sessions.data.totalSessions === 0 ? t('Finish a quiz to start') : t('{{minutes}} min studied', { minutes: sessions.data.totalMinutes.toLocaleString(locale) }) : t('Your sessions load here')} error={sessions.error ?? undefined} retry={data.sessions.retry} />
    <OverviewStatCard index={3} title={t('Answer accuracy')} icon="target" tone="yellow" state={analytics.status === 'success' ? hasObjective ? 'loaded' : 'empty' : analytics.status}
      value={accuracy} suffix="%" description={hasObjective ? t('Last 7 days') : t('No graded answers this week')} error={analytics.error ?? undefined} retry={data.analytics.retry} />
  </section>;
}
