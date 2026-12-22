import { useMemo, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAppSelector } from '@/features/auth/store/hooks';
import { TopHeader } from './TopHeader';
import { FloatingBottomDock } from './FloatingBottomDock';
import { QuizSearchDialog } from './QuizSearchDialog';
import { LearningNotificationBridge } from '@/features/learn/realtime/LearningNotificationBridge';
import { WorkspaceContext } from './WorkspaceContext';
import styles from './AppLayout.module.css';

export function AppLayout() {
  const { t } = useTranslation();
  const userId = useAppSelector(state => state.auth.user?.id);
  const [searchOpen, setSearchOpen] = useState(false);
  const actions = useMemo(() => ({ openSearch: () => setSearchOpen(true) }), []);
  return <WorkspaceContext.Provider value={actions}>
    <div className={styles.layout}>
      <LearningNotificationBridge />
      <a href="#workspace-main" className={styles.skipLink}>{t('Skip to content')}</a>
      <TopHeader openSearch={actions.openSearch} />
      <main id="workspace-main" tabIndex={-1} className={styles.main}><Outlet /></main>
      <FloatingBottomDock />
      {searchOpen && <QuizSearchDialog key={userId} onClose={() => setSearchOpen(false)} />}
    </div>
  </WorkspaceContext.Provider>;
}
