import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import styles from '../../styles/Learn.module.css';

/** Shared count so nested dialogs keep the page state consistent. */
let openDialogs = 0;

/** Blocking dialog with a fixed header and optional fixed footer. Focus moves
 *  inside, background scroll stays locked and Escape/cancel is ignored while a
 *  save is in flight. The workspace Dock is hidden while any dialog is open. */
export function LearnDialog({ title, children, footer, onClose, busy = false, wide = false }: { title: string; children: ReactNode; footer?: ReactNode; onClose: () => void; busy?: boolean; wide?: boolean }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const previous = document.activeElement;
    const node = ref.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    openDialogs += 1;
    document.documentElement.dataset.modalOpen = 'true';
    node?.showModal();
    return () => {
      node?.close();
      document.body.style.overflow = overflow;
      openDialogs = Math.max(0, openDialogs - 1);
      if (openDialogs === 0) delete document.documentElement.dataset.modalOpen;
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);
  return <dialog ref={ref} className={`${styles.dialog} ${wide ? styles.wideDialog : ''}`} aria-label={title} aria-busy={busy} onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}>
    <div className={styles.dialogHeading}><h2>{title}</h2><button type="button" className={styles.iconButton} disabled={busy} onClick={onClose} aria-label={t('Close dialog')}><WorkspaceIcon name="close" /></button></div>
    <div className={styles.dialogBody}>{children}</div>
    {footer && <div className={styles.dialogFooter}>{footer}</div>}
  </dialog>;
}
