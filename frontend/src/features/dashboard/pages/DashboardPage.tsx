import { useAppSelector } from '@/features/auth/store/hooks';
import { motion, useReducedMotion } from 'framer-motion';
import { useDashboardData } from '../hooks/useDashboardData';
import { WelcomeBanner } from '../components/WelcomeBanner';
import { LearningOverview } from '../components/LearningOverview';
import { NextMoveSection } from '../components/NextMoveSection';
import { LearningJourneyChart } from '../components/LearningJourneyChart';
import { NeedsAttention } from '../components/NeedsAttention';
import { DashboardError, DashboardSkeleton } from '../components/DashboardStates';
import styles from '../styles/Dashboard.module.css';

export function DashboardPage() {
  const username = useAppSelector(state => state.auth.user?.username ?? 'player');
  const data = useDashboardData();
  const reduced = useReducedMotion();
  const srs = data.srs.resource, analytics = data.analytics.resource, mastery = data.mastery.resource;
  const quietOverview = srs.status === 'success' && analytics.status === 'success' && mastery.status === 'success' &&
    srs.data.totalTrackedQuestions === 0 && analytics.data.overview.questionsAnswered === 0 && mastery.data.every(concept => concept.seenCount === 0);
  return <div className={styles.dashboard}>
    <WelcomeBanner username={username} quietOverview={quietOverview} dueCount={srs.status === 'success' ? srs.data.totalDue : null} />
    <LearningOverview data={data} />
    <motion.div className={styles.workspaceGrid} initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .35, delay: reduced ? 0 : .15 }}>
      <NextMoveSection data={data} />
      <section className={styles.progressFocus} aria-labelledby="dashboard-progress-focus">
        <div className={styles.sectionHeading}><h2 id="dashboard-progress-focus">Progress &amp; Focus</h2><p>Your history, and a little direction.</p></div>
        <div className={styles.focusPanels}>
          <section className={styles.journeyPanel} aria-labelledby="dashboard-journey-title">
            <div className={styles.journeyHeading}><h3 id="dashboard-journey-title">Learning Journey</h3><span>7 DAYS</span></div>
            <p className={styles.panelDescription}>Graded answers · all modes · UTC</p>
            {analytics.status === 'loading' ? <DashboardSkeleton label="Loading your learning activity" lines={5} /> : analytics.status === 'error' ?
              <DashboardError message="Your learning activity could not be loaded right now." retry={data.analytics.retry} /> : <LearningJourneyChart points={analytics.data.performance} />}
            <p className={styles.journeyFootnote}>First attempts for quizzes; recorded graded answers for supported battle modes. Self-ratings do not count as correct answers.</p>
          </section>
          <NeedsAttention data={data} />
        </div>
      </section>
    </motion.div>
  </div>;
}
