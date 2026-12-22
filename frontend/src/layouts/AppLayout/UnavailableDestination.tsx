import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { workspaceDestination, WORKSPACE_ROUTES } from './navigation';
import styles from './AppLayout.module.css';

/** Availability information only. Individual feature pages are deliberately not implemented in Phase 3. */
export function UnavailableDestination() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const item = workspaceDestination(pathname);
  return <section className={styles.unavailablePage} aria-labelledby="workspace-unavailable-title">
    <span className={styles.unavailableIcon}><WorkspaceIcon name={item.icon} size={30} /></span>
    <p className={styles.overline}>{t('NEXT CHAPTER')}</p><h1 id="workspace-unavailable-title">{t('{{label}} is on the way.', { label: t(item.label) })}</h1>
    <p>{t('{{description}} You can view your live learning overview on Home.', { description: t(item.description) })}</p>
    <Link to={WORKSPACE_ROUTES.home} className={styles.homeLink}>{t('Back to Home')} <WorkspaceIcon name="arrow" size={18} /></Link>
  </section>;
}
