import { useTranslation } from 'react-i18next';
import { useLocalizedMessage } from '@/i18n/useLocalizedMessage';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import styles from '../styles/Dashboard.module.css';

export function DashboardSkeleton({ label, lines = 3 }: { label: string; lines?: number }) {
  return <div className={styles.skeleton} role="status" aria-label={label}>
    {Array.from({ length: lines }, (_, index) => <span key={index} aria-hidden="true" />)}
  </div>;
}

export function DashboardError({ message, retry }: { message: string; retry: () => void }) {
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
  return <div className={styles.errorState} role="alert"><span className={styles.errorIcon}><WorkspaceIcon name="info" size={21} /></span>
    <div><strong>{t('Could not load this')}</strong><p>{localize(message)}</p><button type="button" onClick={retry}><WorkspaceIcon name="refresh" size={17} />{t('Try again')}</button></div>
  </div>;
}

export function DashboardEmptyState({ title, description }: { title: string; description: string }) {
  return <div className={styles.emptyState}><span className={styles.emptyIcon}><WorkspaceIcon name="spark" size={22} /></span>
    <strong>{title}</strong><p>{description}</p></div>;
}
