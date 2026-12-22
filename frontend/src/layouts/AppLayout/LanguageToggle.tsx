import { useTranslation } from 'react-i18next';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import styles from './AppLayout.module.css';

/** One-button language switch between English and Vietnamese. */
export function LanguageToggle() {
  const { i18n, t } = useTranslation();
  const current = i18n.resolvedLanguage === 'vi' ? 'vi' : 'en';
  const next = current === 'en' ? 'vi' : 'en';
  const label = current === 'en' ? t('Switch to Vietnamese') : t('Switch to English');
  return <button type="button" className={styles.languageButton} onClick={() => void i18n.changeLanguage(next)}
    aria-label={label} title={label} data-language={current}>
    <WorkspaceIcon name="globe" size={18} />
    <span lang={current}>{current.toUpperCase()}</span>
  </button>;
}
