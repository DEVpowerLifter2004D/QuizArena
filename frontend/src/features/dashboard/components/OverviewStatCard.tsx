import { useEffect, useRef, useState } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import type { WorkspaceIconName } from '@/shared/components/ui/WorkspaceIcon';
import { DashboardError, DashboardSkeleton } from './DashboardStates';
import styles from '../styles/Dashboard.module.css';

function StatNumber({ value, suffix = '' }: { value: number; suffix?: string }) {
  const { i18n } = useTranslation();
  const locale = i18n.resolvedLanguage === 'vi' ? 'vi-VN' : 'en-US';
  const reduced = useReducedMotion();
  const previous = useRef(0);
  const [display, setDisplay] = useState(reduced ? value : 0);
  useEffect(() => {
    if (reduced) { setDisplay(value); previous.current = value; return; }
    const controller = animate(previous.current, value, { duration: .55, ease: 'easeOut', onUpdate: setDisplay });
    previous.current = value;
    return () => controller.stop();
  }, [value, reduced]);
  return <><span aria-hidden="true">{Math.round(display).toLocaleString(locale)}{suffix}</span>
    <span className={styles.srOnly}>{value.toLocaleString(locale)}{suffix}</span></>;
}

interface Props {
  title: string; icon: WorkspaceIconName; tone: 'mint' | 'violet' | 'blue' | 'yellow';
  state: 'loading' | 'loaded' | 'empty' | 'error' | 'unsupported'; value?: number | null; suffix?: string;
  description: string; error?: string; retry?: () => void; index: number;
}

export function OverviewStatCard({ title, icon, tone, state, value, suffix, description, retry, index }: Props) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  return <motion.article className={styles.statCard} data-tone={tone} data-state={state} aria-label={title}
    initial={reduced ? false : { opacity: 0, y: 9 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3, delay: reduced ? 0 : index * .045 }}>
    <div className={styles.statHeading}><span>{title}</span><WorkspaceIcon name={icon} size={26} /></div>
    <div className={styles.statBody}>
    {state === 'loading' ? <DashboardSkeleton label={t('Loading {{title}}', { title })} lines={2} /> :
      state === 'error' ? <DashboardError message={t('{{title}} could not be loaded right now.', { title })} retry={retry ?? (() => undefined)} /> : <>
        <p className={styles.statValue}>{value !== null && value !== undefined && Number.isFinite(value) ? <StatNumber value={value} suffix={suffix} /> : <span aria-label={state === 'unsupported' ? t('Not available yet') : t('No objective accuracy available')}>—</span>}</p>
        <p className={styles.statDescription}>{description}</p>
      </>}
    </div>
  </motion.article>;
}
