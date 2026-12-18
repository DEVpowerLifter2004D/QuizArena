import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Button } from '@/shared/components/ui/Button';
import { Mascot } from '@/shared/components/ui/Mascot';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { useWorkspace } from '@/layouts/AppLayout/WorkspaceContext';
import { learnRoutes } from '@/features/learn/utils/learnRoutes';
import styles from '../styles/Dashboard.module.css';

export function WelcomeBanner({ username, dueCount }: { username: string; dueCount: number | null }) {
  const { openSearch } = useWorkspace();
  const reduced = useReducedMotion();
  const due = dueCount ?? 0;
  return <motion.section className={styles.welcome} aria-labelledby="dashboard-welcome-title"
    initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
    <div className={styles.welcomeContent}>
      <p className={styles.greeting}>Welcome back, <strong>{username}</strong>!</p>
      <h1 id="dashboard-welcome-title">Ready to level up?</h1>
      <p className={styles.welcomeDescription}>{due > 0
        ? `${due.toLocaleString('en-US')} question${due === 1 ? '' : 's'} ready for review. Small steps make a difference.`
        : 'Build your knowledge one question at a time.'}</p>
      <div className={styles.welcomeActions}>
        <Button className={styles.welcomeAction} onClick={openSearch}>Explore quizzes<WorkspaceIcon name="arrow" size={22} /></Button>
        {due > 0 && <Link className={styles.welcomeReview} to={learnRoutes.reviewSession}>Review now</Link>}
      </div>
    </div>
    <div className={styles.welcomeArtwork}>
      <motion.div className={styles.speech} initial={reduced ? false : { opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: reduced ? 0 : .25, duration: .25 }}>
        <span className={styles.speechName}>Quizzy</span><p>Let&apos;s make today count!</p>
      </motion.div>
      <Mascot mascotId="quizzy" className={styles.welcomeMascot} alt="Quizzy, the crowned QuizArena flashcard mascot, waving hello" />
      <span className={styles.mascotShadow} aria-hidden="true" />
    </div>
  </motion.section>;
}
