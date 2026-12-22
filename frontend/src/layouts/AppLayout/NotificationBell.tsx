import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { useDueReviewCount } from '@/features/learn/hooks/useDueReviewCount';
import { learnRoutes } from '@/features/learn/utils/learnRoutes';
import styles from './AppLayout.module.css';

interface NotificationBellProps { open: boolean; onToggle: () => void; onClose: () => void }

function BellIcon() {
  // Explicit inline artwork: the button must never render as an empty square,
  // even if the shared icon map changes.
  return <svg className={styles.bellIcon} viewBox="0 0 24 24" width="23" height="23" fill="none"
    stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M18 8.6a6 6 0 0 0-12 0c0 4.7-1.8 6.1-1.8 6.1h15.6S18 13.3 18 8.6Z" />
    <path d="M9.7 19a2.6 2.6 0 0 0 4.6 0" />
  </svg>;
}

/** The badge is the real number of questions due for review. Opening the panel
 *  never clears it; only a confirmed review changes the server count. */
export function NotificationBell({ open, onToggle, onClose }: NotificationBellProps) {
  const { t } = useTranslation();
  const { count, status, ringKey, refresh } = useDueReviewCount();
  const [ringing, setRinging] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const total = count ?? 0;

  useEffect(() => {
    if (ringKey === 0) return;
    setRinging(true);
    const timer = window.setTimeout(() => setRinging(false), 1500);
    return () => window.clearTimeout(timer);
  }, [ringKey]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => { if (wrapper.current && !wrapper.current.contains(event.target as Node)) onClose(); };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { onClose(); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onPointer); document.removeEventListener('keydown', onKey); };
  }, [open, onClose]);

  const label = status === 'error' && count === null
    ? t('Review status unavailable. Open notifications.')
    : t('notif.ready', { count: total });

  return <div className={styles.notification} ref={wrapper}>
    <button ref={trigger} type="button" className={styles.bellButton} aria-expanded={open} aria-haspopup="dialog" aria-label={label} onClick={onToggle}>
      <span className={ringing ? styles.bellRinging : undefined}><BellIcon /></span>
      {count !== null && count > 0 && <span className={styles.bellBadge} key={count} aria-hidden="true">{count > 99 ? '99+' : count}</span>}
    </button>
    <span className={styles.visuallyHidden} role="status" aria-live="polite">{ringing ? t('notif.ready', { count: total }) : ''}</span>
    {open && <div className={styles.notificationPanel} role="dialog" aria-label={t('Notifications')}>
      <div className={styles.notificationHeader}>
        <h2>{t('Notifications')}</h2>
        <button type="button" className={styles.notificationClose} onClick={onClose} aria-label={t('Close notifications')}><WorkspaceIcon name="close" size={18} /></button>
      </div>
      {status === 'error' && count === null ? <div className={styles.notificationState}>
        <span className={styles.notificationIcon} data-tone="error"><WorkspaceIcon name="info" size={22} /></span>
        <strong>{t('Review status unavailable')}</strong>
        <p>{t('We could not check your review queue. Try again in a moment.')}</p>
        <button type="button" className={styles.notificationSecondary} onClick={refresh}><WorkspaceIcon name="refresh" size={17} />{t('Try again')}</button>
      </div> : status === 'loading' && count === null ? <div className={styles.notificationState} role="status">
        <span className={styles.notificationIcon} data-tone="idle"><WorkspaceIcon name="review" size={22} /></span>
        <strong>{t('Checking your reviews…')}</strong>
        <p>{t('One moment while we look at your queue.')}</p>
      </div> : total > 0 ? <div className={styles.notificationState}>
        <span className={styles.notificationIcon} data-tone="due"><WorkspaceIcon name="review" size={22} /></span>
        <strong>{t('Time for your review!')}</strong>
        <p>{t('notif.due', { count: total })}</p>
        <Link className={styles.notificationAction} to={learnRoutes.review} onClick={onClose}>{t('Review now')}</Link>
      </div> : <div className={styles.notificationState}>
        <span className={styles.notificationIcon} data-tone="clear"><WorkspaceIcon name="check" size={22} /></span>
        <strong>{t("You're all caught up!")}</strong>
        <p>{t('No questions are due right now.')}</p>
        <Link className={styles.notificationSecondary} to={`${learnRoutes.review}?tab=history`} onClick={onClose}>{t('View review history')}</Link>
      </div>}
    </div>}
  </div>;
}
