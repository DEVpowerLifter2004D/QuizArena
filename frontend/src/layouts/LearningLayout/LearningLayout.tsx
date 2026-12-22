import { useTranslation } from 'react-i18next';
import { clock } from '@/features/learn/utils/learnRoutes';
import { BrandLogo } from '@/shared/components/brand/BrandLogo';
import type { ReactNode } from 'react';
import styles from '@/features/learn/styles/Learn.module.css';

/** Focused session shell: no workspace header, no dock. */
export function LearningLayout({ title, label, progress, timer, onExit, children }: { title: string; label: string; progress?: string; timer: number | null; onExit: () => void; children: ReactNode }) {
  const { t } = useTranslation();
  return <div className={`${styles.learn} ${styles.focusLayout}`}>
    <header className={styles.sessionHeader}>
      <button type="button" className={styles.secondary} onClick={onExit}>← {t('Exit')}</button>
      <div className={styles.sessionIdentity}><BrandLogo size={32} /><div><strong>{title}</strong><span>{progress ? `${label} · ${progress}` : label}</span></div></div>
      {timer !== null && <span className={styles.timer} data-warning={timer <= 60} role="timer" aria-label={t('{{time}} remaining', { time: clock(timer) })}>{clock(timer)}</span>}
    </header>
    <div className={styles.sessionContent}>{children}</div>
  </div>;
}
