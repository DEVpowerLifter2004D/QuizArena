import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocalizedMessage } from '@/i18n/useLocalizedMessage';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import styles from '../styles/Learn.module.css';

export function LearnLoading({ label }: { label?: string }) {
  const { t } = useTranslation();
  return <div className={styles.loading} role="status"><span className={styles.loadingBar} /><p>{label ?? t('Loading your quizzes…')}</p></div>;
}
export function LearnError({ message, retry }: { message: string; retry?: () => void }) {
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
  return <div className={styles.error} role="alert"><WorkspaceIcon name="info" /><div><strong>{t("We couldn't complete that request")}</strong><p>{localize(message)}</p>{retry && <button type="button" className={styles.secondary} onClick={retry}>{t('Try again')}</button>}</div></div>;
}
export function LearnEmpty({ title, children }: { title: string; children: ReactNode }) {
  return <div className={styles.empty}><WorkspaceIcon name="book" size={36} /><h3>{title}</h3><p>{children}</p></div>;
}
