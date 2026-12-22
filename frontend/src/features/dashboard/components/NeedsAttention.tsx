import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { learnRoutes } from '@/features/learn/utils/learnRoutes';
import type { DashboardData } from '../hooks/useDashboardData';
import { DashboardEmptyState, DashboardError, DashboardSkeleton } from './DashboardStates';
import styles from '../styles/Dashboard.module.css';

export function NeedsAttention({ data }: { data: DashboardData }) {
  const { t } = useTranslation();
  const weak = data.weak.resource, active = data.active.resource, verifying = data.verifying.resource, srs = data.srs.resource;
  const allClear = weak.status === 'success' && active.status === 'success' && verifying.status === 'success' && srs.status === 'success' &&
    weak.data.length === 0 && active.data.totalCount === 0 && verifying.data.totalCount === 0 && srs.data.totalDue === 0;
  return <section className={styles.attentionPanel} aria-labelledby="dashboard-attention-title">
    <div className={styles.panelHeading}><span className={styles.attentionIcon}><WorkspaceIcon name="target" size={19} /></span><h3 id="dashboard-attention-title">{t('Needs attention')}</h3></div>
    {allClear ? <DashboardEmptyState title={t('Nothing to worry about.')} description={t('No due reviews or practice suggestions right now. Keep exploring at your own pace.')} /> : <div className={styles.attentionContent}>
      {srs.status === 'success' && srs.data.totalDue > 0 && <Link to={learnRoutes.review} className={styles.dueNote}><WorkspaceIcon name="review" size={17} /><span><strong>{t('{{due}} due', { due: srs.data.totalDue })}</strong><small>{t('Open Daily Review')}</small></span><WorkspaceIcon name="arrow" size={15} /></Link>}
      {srs.status === 'error' && <DashboardError message={t('Your review queue could not be checked.')} retry={data.srs.retry} />}
      {weak.status === 'loading' && <DashboardSkeleton label={t('Loading practice suggestions')} lines={2} />}
      {weak.status === 'error' && <DashboardError message={t('Practice suggestions could not be loaded.')} retry={data.weak.retry} />}
      {weak.status === 'success' && weak.data.length > 0 && <div className={styles.attentionGroup}>
        <p className={styles.attentionGroupLabel}>{t('dash.topicsNeedPractice', { count: weak.data.length })}</p>
        <ul>{weak.data.slice(0, 3).map(concept => <li key={concept.conceptId}><span>{concept.conceptName}</span><span className={styles.evidenceScore}>{(concept.masteryScore * 100).toFixed(0)}%<small>{t('progress')}</small></span></li>)}</ul>
        <Link to={learnRoutes.smartPractice} className={styles.quietLink}>{t('Practise now')} <WorkspaceIcon name="arrow" size={14} /></Link>
      </div>}
      {([['ACTIVE', active, data.active.retry], ['VERIFYING', verifying, data.verifying.retry]] as const).map(([status, resource, retry]) => <div className={styles.attentionGroup} key={status}>
        {resource.status === 'loading' && <DashboardSkeleton label={status === 'ACTIVE' ? t('Loading active topics') : t('Loading improving topics')} lines={1} />}
        {resource.status === 'error' && <DashboardError message={status === 'ACTIVE' ? t('Recent mistakes could not be loaded.') : t('Improving topics could not be loaded.')} retry={retry} />}
        {resource.status === 'success' && resource.data.totalCount > 0 && <>
          <p className={styles.diagnosisHeading}><span data-status={status}>{status === 'ACTIVE' ? t('Needs work') : t('Improving')}</span>{t('count.topic', { count: resource.data.totalCount })}</p>
          <ul className={styles.diagnosisList}>{resource.data.items.map(item => <li key={item.id}><Link to={learnRoutes.misconception(item.id)}>{item.conceptName}</Link></li>)}</ul>
          <Link to={learnRoutes.misconceptions} className={styles.quietLink}>{t('View all topics')} <WorkspaceIcon name="arrow" size={14} /></Link>
          {resource.data.totalCount > resource.data.items.length && <p className={styles.moreEvidence}>{t('Showing {{shown}} of {{total}}.', { shown: resource.data.items.length, total: resource.data.totalCount })}</p>}
        </>}
      </div>)}
    </div>}
  </section>;
}
