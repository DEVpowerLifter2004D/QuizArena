import { Link, useLocation } from 'react-router-dom';
import { BrandLogo } from '@/shared/components/brand/BrandLogo';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { AccountMenu } from './AccountMenu';
import { workspaceDestination, WORKSPACE_ROUTES } from './navigation';
import styles from './AppLayout.module.css';

export function TopHeader({ openSearch }: { openSearch: () => void }) {
  const { pathname } = useLocation();
  return <header className={styles.header}>
    <div className={styles.headerInner}>
      <div className={styles.headerIdentity}><Link to={WORKSPACE_ROUTES.home} className={styles.brand} aria-label="QuizArena Home"><BrandLogo size={38} /><span>QuizArena</span></Link>
        <span className={styles.breadcrumb} aria-current="page"><span aria-hidden="true">/</span>{workspaceDestination(pathname).label}</span></div>
      <div className={styles.headerActions}>
        <button type="button" className={styles.searchButton} onClick={openSearch} aria-label="Search public quizzes" aria-haspopup="dialog"><WorkspaceIcon name="search" size={19} /><span>Search quizzes</span></button>
        <AccountMenu />
      </div>
    </div>
  </header>;
}
