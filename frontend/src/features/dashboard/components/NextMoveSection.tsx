import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import type { WorkspaceIconName } from '@/shared/components/ui/WorkspaceIcon';
import { WORKSPACE_ROUTES } from '@/layouts/AppLayout/navigation';
import { learnRoutes } from '@/features/learn/utils/learnRoutes';
import type { DashboardData } from '../hooks/useDashboardData';
import styles from '../styles/Dashboard.module.css';

interface Action { title: string; icon: WorkspaceIconName; tone: string; description: string; action: () => void; label: string; disabled?: boolean; priority?: boolean }

export function NextMoveSection({ data }: { data: DashboardData }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const srs = data.srs.resource;
  const weak = data.weak.resource;
  const due = srs.status === 'success' ? srs.data.totalDue : null;
  const weakCount = weak.status === 'success' ? weak.data.length : null;
  const practiceDescription = weakCount && weakCount > 0
    ? t('dash.practiceDesc', { count: weakCount })
    : t('Practise your weak topics.');
  const actions: Action[] = [
    { title: t('Daily Review'), icon: 'review', tone: 'mint', description: due === null ? t('Checking your review queue…') : due > 0 ? t('dash.reviewDue', { count: due }) : t('All caught up!'), action: () => navigate(learnRoutes.review), label: due === 0 ? t('All caught up!') : t('Review now'), disabled: due === 0, priority: Boolean(due && due > 0) },
    { title: t('Explore Quizzes'), icon: 'book', tone: 'coral', description: t('Find a public quiz and start learning.'), action: () => navigate(WORKSPACE_ROUTES.learn), label: t('Explore quizzes') },
    { title: t('Smart Practice'), icon: 'spark', tone: 'violet', description: practiceDescription, action: () => navigate(learnRoutes.smartPractice), label: t('Start practice') },
    { title: t('NOVA Battle'), icon: 'swords', tone: 'blue', description: t('A new way to test your knowledge.'), action: () => navigate(WORKSPACE_ROUTES.battle), label: t('Coming soon'), disabled: true },
  ];
  return <section className={styles.nextMove} aria-labelledby="dashboard-next-move">
    <div className={styles.sectionHeading}><h2 id="dashboard-next-move">{t('Your next move')}</h2><p>{t('Pick a place to start today.')}</p></div>
    <div className={styles.actionList}>{actions.map(item => <button key={item.title} type="button" className={styles.actionRow} data-tone={item.tone}
      data-priority={item.priority ? 'true' : undefined} disabled={item.disabled} onClick={item.action}>
      <span className={styles.actionIcon}><WorkspaceIcon name={item.icon} size={25} /></span>
      <span className={styles.actionContent}><strong>{item.title}</strong><span>{item.description}</span><small>{item.label}</small></span>
      <WorkspaceIcon className={styles.actionArrow} name="arrow" size={22} />
    </button>)}</div>
  </section>;
}
