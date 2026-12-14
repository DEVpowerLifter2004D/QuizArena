import { Link } from 'react-router-dom';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import { WORKSPACE_ROUTES } from '@/layouts/AppLayout/navigation';
import type { DashboardData } from '../hooks/useDashboardData';
import { DashboardEmptyState, DashboardError, DashboardSkeleton } from './DashboardStates';
import styles from '../styles/Dashboard.module.css';

export function NeedsAttention({ data }: { data: DashboardData }) {
  const weak = data.weak.resource, active = data.active.resource, verifying = data.verifying.resource, srs = data.srs.resource;
  const allClear = weak.status === 'success' && active.status === 'success' && verifying.status === 'success' && srs.status === 'success' &&
    weak.data.length === 0 && active.data.totalCount === 0 && verifying.data.totalCount === 0 && srs.data.totalDue === 0;
  return <section className={styles.attentionPanel} aria-labelledby="dashboard-attention-title">
    <div className={styles.panelHeading}><span className={styles.attentionIcon}><WorkspaceIcon name="target" size={19} /></span><h3 id="dashboard-attention-title">Needs Attention</h3></div>
    {allClear ? <DashboardEmptyState title="A little breathing room." description="No due reviews or current practice suggestions. Keep exploring at your own pace." /> : <div className={styles.attentionContent}>
      {srs.status === 'success' && srs.data.totalDue > 0 && <Link to={WORKSPACE_ROUTES.review} className={styles.dueNote}><WorkspaceIcon name="review" size={17} /><span><strong>{srs.data.totalDue} questions due</strong><small>Review workspace coming next</small></span><WorkspaceIcon name="arrow" size={15} /></Link>}
      {srs.status === 'error' && <DashboardError message="Your review queue could not be checked." retry={data.srs.retry} />}
      {weak.status === 'loading' && <DashboardSkeleton label="Loading practice suggestions" lines={2} />}
      {weak.status === 'error' && <DashboardError message="Practice suggestions could not be loaded." retry={data.weak.retry} />}
      {weak.status === 'success' && weak.data.length > 0 && <div className={styles.attentionGroup}>
        <p className={styles.attentionGroupLabel}>{weak.data.length} concepts suggested for practice</p>
        <ul>{weak.data.slice(0, 3).map(concept => <li key={concept.conceptId}><span>{concept.conceptName}</span><span className={styles.evidenceScore}>{(concept.masteryScore * 100).toFixed(0)}%<small>evidence score</small></span></li>)}</ul>
        <Link to={WORKSPACE_ROUTES.progress} className={styles.quietLink}>Progress view coming next <WorkspaceIcon name="arrow" size={14} /></Link>
      </div>}
      {([['ACTIVE', active, data.active.retry], ['VERIFYING', verifying, data.verifying.retry]] as const).map(([status, resource, retry]) => <div className={styles.attentionGroup} key={status}>
        {resource.status === 'loading' && <DashboardSkeleton label={`Loading ${status.toLowerCase()} diagnoses`} lines={1} />}
        {resource.status === 'error' && <DashboardError message={`${status === 'ACTIVE' ? 'Active diagnoses' : 'Recovery verification'} could not be loaded.`} retry={retry} />}
        {resource.status === 'success' && resource.data.totalCount > 0 && <>
          <p className={styles.diagnosisHeading}><span data-status={status}>{status === 'ACTIVE' ? 'Active' : 'Verifying'}</span>{resource.data.totalCount} {resource.data.totalCount === 1 ? 'diagnosis' : 'diagnoses'}</p>
          <ul className={styles.diagnosisList}>{resource.data.items.map(item => <li key={item.id}>{item.conceptName}</li>)}</ul>
          {resource.data.totalCount > resource.data.items.length && <p className={styles.moreEvidence}>Showing {resource.data.items.length} of {resource.data.totalCount}; detail view coming later.</p>}
        </>}
      </div>)}
    </div>}
    <p className={styles.attentionFootnote}>Based on your learning evidence. A diagnosis is not a permanent measure of mastery.</p>
  </section>;
}
