import { useNavigate } from 'react-router-dom';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import type { WorkspaceIconName } from '@/shared/components/ui/WorkspaceIcon';
import { WORKSPACE_ROUTES } from '@/layouts/AppLayout/navigation';
import { useWorkspace } from '@/layouts/AppLayout/WorkspaceContext';
import type { DashboardData } from '../hooks/useDashboardData';
import styles from '../styles/Dashboard.module.css';

export function NextMoveSection({ data }: { data: DashboardData }) {
  const navigate = useNavigate();
  const { openSearch } = useWorkspace();
  const srs = data.srs.resource;
  const weak = data.weak.resource;
  const actions: { title: string; icon: WorkspaceIconName; tone: string; description: string; action: () => void; available: boolean; priority?: boolean }[] = [
    { title: 'Daily Review', icon: 'review', tone: 'mint', description: srs.status === 'success' ? srs.data.totalDue > 0 ? `${srs.data.totalDue} questions ready for a fresh look` : 'Your review queue is all caught up' : srs.status === 'loading' ? 'Checking your review queue…' : 'Review count is temporarily unavailable', action: () => navigate(WORKSPACE_ROUTES.review), available: false, priority: srs.status === 'success' && srs.data.totalDue > 0 },
    { title: 'Quiz Learning', icon: 'book', tone: 'coral', description: 'Explore public quizzes. Find a little curiosity.', action: openSearch, available: true },
    { title: 'Smart Practice', icon: 'spark', tone: 'violet', description: weak.status === 'success' && weak.data.length > 0 ? `${weak.data.length} concepts suggested by your learning evidence` : 'Practice suggestions grow with your learning evidence', action: () => navigate(`${WORKSPACE_ROUTES.learn}?mode=smart-practice`), available: false },
    { title: 'NOVA Battle', icon: 'swords', tone: 'blue', description: 'A new way to put your knowledge to the test.', action: () => navigate(WORKSPACE_ROUTES.battle), available: false },
  ];
  return <section className={styles.nextMove} aria-labelledby="dashboard-next-move">
    <div className={styles.sectionHeading}><h2 id="dashboard-next-move">Your Next Move</h2><p>A little direction for your next step.</p></div>
    <div className={styles.actionList}>{actions.map(item => <button key={item.title} type="button" className={styles.actionRow} data-tone={item.tone}
      data-priority={item.priority ? 'true' : undefined} onClick={item.action}>
      <span className={styles.actionIcon}><WorkspaceIcon name={item.icon} size={25} /></span>
      <span className={styles.actionContent}><strong>{item.title}</strong><span>{item.description}</span><small>{item.available ? 'Explore quizzes' : 'Coming in a later phase'}</small></span>
      <WorkspaceIcon className={styles.actionArrow} name="arrow" size={22} />
    </button>)}</div>
    <p className={styles.nextMoveNote}><WorkspaceIcon name="info" size={16} />Your learning overview is live. Individual workspaces are the next chapter.</p>
  </section>;
}
