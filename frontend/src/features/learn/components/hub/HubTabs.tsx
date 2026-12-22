import { NavLink, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import type { WorkspaceIconName } from '@/shared/components/ui/WorkspaceIcon';
import { learnRoutes } from '../../utils/learnRoutes';
import styles from '../../styles/Learn.module.css';

interface HubTab { key: string; label: string; icon: WorkspaceIconName; to: string; matches: (pathname: string, mine: boolean) => boolean }

const TABS: readonly HubTab[] = [
  { key: 'explore', label: 'Explore Quizzes', icon: 'search', to: learnRoutes.library, matches: (pathname, mine) => pathname === '/learn' && !mine },
  { key: 'mine', label: 'My Quiz Sets', icon: 'book', to: `${learnRoutes.library}?tab=my`, matches: (pathname, mine) => pathname === '/learn' && mine },
  { key: 'review', label: 'Daily Review', icon: 'review', to: learnRoutes.review, matches: pathname => pathname.startsWith(learnRoutes.review) },
  { key: 'practice', label: 'Smart Practice', icon: 'spark', to: learnRoutes.smartPractice, matches: pathname => pathname.startsWith(learnRoutes.smartPractice) },
  { key: 'mistakes', label: 'Misconceptions', icon: 'target', to: learnRoutes.misconceptions, matches: pathname => pathname.startsWith(learnRoutes.misconceptions) },
];

/** The five Learning Hub tabs. Active state always comes from the URL, so a
 *  reload never jumps to a different tab. */
export function HubTabs() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const mine = params.get('tab') === 'my';
  return <nav className={styles.hubTabs} aria-label={t('Learning Hub sections')}>
    {TABS.map(tab => <NavLink key={tab.key} to={tab.to} end={tab.key === 'explore'} aria-current={tab.matches(pathname, mine) ? 'page' : undefined}
      className={`${styles.hubTab} ${tab.matches(pathname, mine) ? styles.hubTabActive : ''}`}>
      <WorkspaceIcon name={tab.icon} size={19} /><span>{t(tab.label)}</span>
    </NavLink>)}
  </nav>;
}
