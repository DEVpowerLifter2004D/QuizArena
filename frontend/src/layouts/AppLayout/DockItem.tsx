import { forwardRef } from 'react';
import { NavLink } from 'react-router-dom';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import type { WorkspaceDestination } from './navigation';
import styles from './AppLayout.module.css';

export const DockItem = forwardRef<HTMLAnchorElement, { item: WorkspaceDestination; interactive: boolean; onInteract: () => void }>(
  function DockItem({ item, interactive, onInteract }, ref) {
    return <NavLink ref={ref} to={item.path} end={item.key === 'home'} tabIndex={interactive ? 0 : -1}
      className={({ isActive }) => `${styles.dockItem} ${isActive ? styles.dockActive : ''}`}
      onClick={onInteract} title={item.implemented ? item.description : `${item.label} · Coming in a later phase`}>
      <span className={styles.dockIcon}><WorkspaceIcon name={item.icon} size={24} /></span>
      <span>{item.label}</span>
      {!item.implemented && <span className={styles.visuallyHidden}>Coming in a later phase</span>}
    </NavLink>;
  },
);
