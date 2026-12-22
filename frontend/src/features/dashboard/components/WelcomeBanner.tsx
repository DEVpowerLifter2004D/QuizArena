import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { motion, useReducedMotion } from 'framer-motion';
import { Button } from '@/shared/components/ui/Button';
import { Mascot } from '@/shared/components/ui/Mascot';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { useWorkspace } from '@/layouts/AppLayout/WorkspaceContext';
import { learnRoutes } from '@/features/learn/utils/learnRoutes';
import styles from '../styles/Dashboard.module.css';

export function WelcomeBanner({ username, dueCount }: { username: string; dueCount: number | null }) {
  const { t } = useTranslation();
  const { openSearch } = useWorkspace();
  const reduced = useReducedMotion();
  const due = dueCount ?? 0;
  return <motion.section className={styles.welcome} aria-labelledby="dashboard-welcome-title"
    initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
    <div className={styles.welcomeContent}>
      <p className={styles.greeting}><Trans i18nKey="Welcome back, <strong>{{name}}</strong>!" values={{ name: username }} components={{ strong: <strong /> }} /></p>
      <h1 id="dashboard-welcome-title">{t('Ready to level up?')}</h1>
      <p className={styles.welcomeDescription}>{due > 0
        ? t('dash.welcomeDue', { count: due })
        : t('Build your knowledge one question at a time.')}</p>
      <div className={styles.welcomeActions}>
        <Button className={styles.welcomeAction} onClick={openSearch}>{t('Explore quizzes')}<WorkspaceIcon name="arrow" size={22} /></Button>
        {due > 0 && <Link className={styles.welcomeReview} to={learnRoutes.reviewSession}>{t('Review now')}</Link>}
      </div>
    </div>
    <div className={styles.welcomeArtwork}>
      <motion.div className={styles.speech} initial={reduced ? false : { opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: reduced ? 0 : .25, duration: .25 }}>
        <span className={styles.speechName}>Quizzy</span><p>{t("Let's make today count!")}</p>
      </motion.div>
      <Mascot mascotId="quizzy" className={styles.welcomeMascot} alt={t('Quizzy, the crowned QuizArena flashcard mascot, waving hello')} />
      <span className={styles.mascotShadow} aria-hidden="true" />
    </div>
  </motion.section>;
}
