import { motion, useReducedMotion } from 'framer-motion';
import { Button } from '@/shared/components/ui/Button';
import { Mascot } from '@/shared/components/ui/Mascot';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { useWorkspace } from '@/layouts/AppLayout/WorkspaceContext';
import styles from '../styles/Dashboard.module.css';

export function WelcomeBanner({ username, quietOverview, dueCount }: { username: string; quietOverview: boolean; dueCount: number | null }) {
  const { openSearch } = useWorkspace();
  const reduced = useReducedMotion();
  return <motion.section className={styles.welcome} aria-labelledby="dashboard-welcome-title"
    initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
    <div className={styles.welcomeContent}>
      <p className={styles.greeting}><strong>{quietOverview ? 'Your next chapter starts here.' : 'Welcome back!'}</strong><span>Hi, {username}!</span></p>
      <h1 id="dashboard-welcome-title">Ready to level up your knowledge?</h1>
      <p className={styles.welcomeDescription}>{dueCount !== null && dueCount > 0
        ? `${dueCount.toLocaleString('en-US')} questions are ready for review. Small steps make a difference.`
        : quietOverview ? 'Find a quiz. Your next learning chapter starts with a little curiosity.' : 'A little progress today brings you closer to stronger knowledge.'}</p>
      <Button className={styles.welcomeAction} onClick={openSearch}>Explore quizzes<WorkspaceIcon name="arrow" size={22} /></Button>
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
