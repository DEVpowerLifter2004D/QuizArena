import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '@/shared/components/brand/BrandLogo';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { AccountMenu } from './AccountMenu';
import { NotificationBell } from './NotificationBell';
import { LanguageToggle } from './LanguageToggle';
import { workspaceDestination, WORKSPACE_ROUTES } from './navigation';
import styles from './AppLayout.module.css';

type OpenPanel = 'account' | 'notifications' | null;

export function TopHeader({ openSearch }: { openSearch: () => void }) {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  // Only one popup is open at a time, and navigation closes both.
  const [panel, setPanel] = useState<OpenPanel>(null);
  useEffect(() => { setPanel(null); }, [pathname]);
  return <header className={styles.header}>
    <div className={styles.headerInner}>
      <div className={styles.headerIdentity}><Link to={WORKSPACE_ROUTES.home} className={styles.brand} aria-label={t('QuizArena Home')}><BrandLogo size={38} /><span>QuizArena</span></Link>
        <span className={styles.breadcrumb} aria-current="page"><span aria-hidden="true">/</span>{t(workspaceDestination(pathname).label)}</span></div>
      <div className={styles.headerActions}>
        <button type="button" className={styles.searchButton} onClick={() => { setPanel(null); openSearch(); }} aria-label={t('Search public quizzes')} aria-haspopup="dialog"><WorkspaceIcon name="search" size={19} /><span>{t('Search quizzes')}</span></button>
        <LanguageToggle />
        <NotificationBell open={panel === 'notifications'} onToggle={() => setPanel(value => value === 'notifications' ? null : 'notifications')} onClose={() => setPanel(null)} />
        <AccountMenu open={panel === 'account'} onToggle={() => setPanel(value => value === 'account' ? null : 'account')} onClose={() => setPanel(null)} />
      </div>
    </div>
  </header>;
}
