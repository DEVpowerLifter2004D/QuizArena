import { motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { DockItem } from './DockItem';
import { WORKSPACE_NAVIGATION } from './navigation';
import { useAutoHideDock } from './useAutoHideDock';
import styles from './AppLayout.module.css';

export function FloatingBottomDock() {
  const { t } = useTranslation();
  const dock = useAutoHideDock();
  const reduced = useReducedMotion();
  const collapsed = dock.phase === 'collapsed';
  const hidden = collapsed || dock.phase === 'closing';
  return <div ref={dock.regionRef} className={styles.dockRegion} data-phase={dock.phase} {...dock.regionEvents}>
    <motion.div id="workspace-dock" className={styles.dock} aria-hidden={!dock.interactive}
      initial={{ y: 'calc(100% + 64px)', opacity: 0 }}
      animate={{ y: hidden ? 'calc(100% + 64px)' : 0, opacity: hidden ? 0 : 1 }}
      transition={{ duration: reduced ? 0 : dock.phase === 'closing' ? 0.4 : 0.35, ease: [0.22, 1, 0.36, 1] }}
      onAnimationComplete={dock.animationComplete} style={{ pointerEvents: dock.interactive ? 'auto' : 'none' }}>
      <nav aria-label={t('Workspace navigation')} className={styles.dockNavigation}>
        {WORKSPACE_NAVIGATION.map((item, index) => <DockItem key={item.key} ref={index === 0 ? dock.firstItemRef : undefined}
          item={item} interactive={dock.interactive} onInteract={dock.interact} />)}
      </nav>
    </motion.div>
    <motion.button ref={dock.triggerRef} type="button" className={styles.dockTrigger} aria-controls="workspace-dock"
      aria-expanded={!hidden} aria-label={t('Open workspace navigation')} aria-hidden={!collapsed} tabIndex={collapsed ? 0 : -1}
      disabled={!collapsed} initial={false} animate={{ y: collapsed ? 0 : 32, opacity: collapsed ? 1 : 0 }}
      transition={{ duration: reduced ? 0 : 0.2 }} style={{ pointerEvents: collapsed ? 'auto' : 'none' }}
      onClick={dock.interact} onKeyDown={event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); dock.openWithKeyboard(); }
      }}><WorkspaceIcon name="chevron" size={25} /></motion.button>
  </div>;
}
