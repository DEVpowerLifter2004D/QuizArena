import { Link, useLocation } from 'react-router-dom';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { workspaceDestination, WORKSPACE_ROUTES } from './navigation';
import styles from './AppLayout.module.css';

/** Availability information only. Individual feature pages are deliberately not implemented in Phase 3. */
export function UnavailableDestination() {
  const { pathname } = useLocation();
  const item = workspaceDestination(pathname);
  return <section className={styles.unavailablePage} aria-labelledby="workspace-unavailable-title">
    <span className={styles.unavailableIcon}><WorkspaceIcon name={item.icon} size={30} /></span>
    <p className={styles.overline}>NEXT CHAPTER</p><h1 id="workspace-unavailable-title">{item.label} is on the way.</h1>
    <p>{item.description} You can view your live learning overview on Home.</p>
    <Link to={WORKSPACE_ROUTES.home} className={styles.homeLink}>Back to Home <WorkspaceIcon name="arrow" size={18} /></Link>
  </section>;
}
