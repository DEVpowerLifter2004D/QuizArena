import type { DashboardData } from '../hooks/useDashboardData';
import { OverviewStatCard } from './OverviewStatCard';
import styles from '../styles/Dashboard.module.css';

export function LearningOverview({ data }: { data: DashboardData }) {
  const srs = data.srs.resource;
  const mastery = data.mastery.resource;
  const analytics = data.analytics.resource;
  const conceptsStudied = mastery.status === 'success' ? mastery.data.filter(concept => concept.seenCount > 0).length : null;
  const hasObjective = analytics.status === 'success' && analytics.data.overview.questionsAnswered > 0 && (analytics.data.overview.hasObjectiveAccuracy ?? true);
  const accuracy = analytics.status === 'success' && hasObjective ? (analytics.data.overview.objectiveAccuracy ?? analytics.data.overview.accuracy) : null;
  return <section className={styles.overview} aria-label="Your learning overview">
    <OverviewStatCard index={0} title="Due reviews" icon="review" tone="mint" state={srs.status === 'success' ? srs.data.totalDue === 0 ? 'empty' : 'loaded' : srs.status}
      value={srs.status === 'success' ? srs.data.totalDue : null} description={srs.status === 'success' && srs.data.totalDue === 0 ? 'All caught up with your review queue.' : 'Questions ready for review'} error={srs.error ?? undefined} retry={data.srs.retry} />
    <OverviewStatCard index={1} title="Learning progress" icon="spark" tone="violet" state={mastery.status === 'success' ? conceptsStudied === 0 ? 'empty' : 'loaded' : mastery.status}
      value={conceptsStudied} description={conceptsStudied === 0 ? 'No concept evidence yet. Start with a quiz.' : 'Concepts studied · evidence recorded'} error={mastery.error ?? undefined} retry={data.mastery.retry} />
    <OverviewStatCard index={2} title="Study sessions" icon="clock" tone="blue" state="unsupported" value={null}
      description={analytics.status === 'success' ? `Session totals aren't available yet. ${analytics.data.overview.studyMinutes.toLocaleString('en-US')} study min recorded · last 7 days` : "Session totals aren't available yet."} />
    <OverviewStatCard index={3} title="Answer accuracy" icon="target" tone="yellow" state={analytics.status === 'success' ? hasObjective ? 'loaded' : 'empty' : analytics.status}
      value={accuracy} suffix="%" description={hasObjective ? 'Graded answers · all modes · last 7 days' : 'No graded answers in this period.'} error={analytics.error ?? undefined} retry={data.analytics.retry} />
  </section>;
}
