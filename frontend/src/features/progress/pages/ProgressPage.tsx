import { useCallback, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Mascot } from '@/shared/components/ui/Mascot';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import type { WorkspaceIconName } from '@/shared/components/ui/WorkspaceIcon';
import { useResource } from '@/shared/hooks/useResource';
import { progressApi } from '../api/progress.api';
import { AccuracyChart, ActivityChart } from '../components/ProgressCharts';
import type { ProgressMode, ProgressRange, TopicPerformance } from '../types/progress.types';
import styles from '../styles/Progress.module.css';

const RANGES: ReadonlyArray<{ value: ProgressRange; label: string }> = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '3m', label: '3 months' },
];

// Only modes the analytics service actually accepts.
const MODES: ReadonlyArray<{ value: ProgressMode; label: string }> = [
  { value: 'ALL', label: 'All activity' },
  { value: 'LEARN', label: 'Learn' },
  { value: 'TEST', label: 'Test' },
  { value: 'EXAM', label: 'Exam' },
  { value: 'AI_BATTLE', label: 'AI Battle' },
];

function minutesLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

function SectionError({ message, retry }: { message: string; retry: () => void }) {
  return <div className={styles.errorState} role="alert">
    <div><strong>Couldn't load your progress</strong><p>{message}</p></div>
    <button type="button" onClick={retry}><WorkspaceIcon name="refresh" size={17} />Try again</button>
  </div>;
}

function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className={styles.emptyState}><span><WorkspaceIcon name="spark" size={21} /></span><strong>{title}</strong>{children && <p>{children}</p>}</div>;
}

function TopicList({ topics, tone, empty, actions }: { topics: TopicPerformance[]; tone: 'mint' | 'coral'; empty: string; actions: ReactNode }) {
  return <section className={styles.topicPanel} data-tone={tone} data-empty={topics.length === 0} aria-label={tone === 'mint' ? 'Your strengths' : 'Areas to improve'}>
    <div className={styles.panelHeading}>
      <span className={styles.panelIcon}><WorkspaceIcon name={tone === 'mint' ? 'check' : 'target'} size={20} /></span>
      <div><h2>{tone === 'mint' ? 'Your strengths' : 'Areas to improve'}</h2>
        <p>{tone === 'mint' ? 'Topics where your answers are strongest.' : 'Topics that need a little more practice.'}</p></div>
    </div>
    {topics.length === 0 ? <Empty title={empty} /> : <ul className={styles.topicList}>
      {topics.slice(0, 6).map(topic => <li key={topic.topic} className={styles.topicRow}>
        <span className={styles.topicName}>{topic.topic}</span>
        <span className={styles.topicMeta}>{topic.questions} answer{topic.questions === 1 ? '' : 's'}</span>
        {topic.trend !== 0 && <span className={styles.trend} data-direction={topic.trend > 0 ? 'up' : 'down'}>
          {topic.trend > 0 ? '+' : '−'}{Math.abs(topic.trend)} pts<span className={styles.srOnly}> compared with the previous period</span>
        </span>}
        <strong className={styles.topicAccuracy}>{topic.accuracy}%</strong>
      </li>)}
    </ul>}
    <div className={styles.panelActions}>{actions}</div>
  </section>;
}

export function ProgressPage() {
  const [range, setRange] = useState<ProgressRange>('7d');
  const [mode, setMode] = useState<ProgressMode>('ALL');
  const loadAnalytics = useCallback((signal: AbortSignal) => progressApi.analytics(range, mode, signal), [range, mode]);
  const loadMastery = useCallback((signal: AbortSignal) => progressApi.mastery(signal), []);
  const analytics = useResource(`analytics:${range}:${mode}`, loadAnalytics);
  const mastery = useResource('mastery', loadMastery);
  const data = analytics.resource.data;
  const overview = data?.overview;
  const masteryRows = useMemo(() =>
    (mastery.resource.data ?? []).filter(row => row.masteryScore !== null).sort((a, b) => (b.masteryScore ?? 0) - (a.masteryScore ?? 0)),
  [mastery.resource.data]);
  const rangeLabel = RANGES.find(item => item.value === range)?.label ?? '';

  const cards: ReadonlyArray<{ label: string; value: string; description: string; icon: WorkspaceIconName; tone: string }> = [
    {
      label: 'Questions answered', icon: 'book', tone: 'violet',
      value: overview ? overview.questionsAnswered.toLocaleString('en-US') : '—',
      description: 'Graded answers in this period.',
    },
    {
      label: 'Answer accuracy', icon: 'target', tone: 'mint',
      value: overview && overview.hasObjectiveAccuracy && overview.objectiveAccuracy !== null ? `${overview.objectiveAccuracy}%` : '—',
      description: overview && overview.hasObjectiveAccuracy ? 'Correct answers out of all graded answers.' : 'No graded answers yet.',
    },
    {
      label: 'Study time', icon: 'clock', tone: 'blue',
      value: overview ? minutesLabel(overview.studyMinutes) : '—',
      description: 'Time recorded while you studied.',
    },
    {
      label: 'Best streak', icon: 'spark', tone: 'yellow',
      value: overview ? `${overview.bestStreak}` : '—',
      description: overview?.bestStreak === 1 ? 'Day studied in a row.' : 'Days studied in a row.',
    },
  ];

  return <div className={styles.progress}>
    <section className={styles.intro}>
      <div className={styles.introText}>
        <p className={styles.overline}>YOUR PROGRESS</p>
        <h1>Your progress</h1>
        <p>See how your answers, study time and topics change over time.</p>
      </div>
      <Mascot mascotId="quizzy" className={styles.introMascot} alt="" />
    </section>

    <section className={styles.filters} aria-label="Progress filters">
      <div className={styles.filterGroup}>
        <span className={styles.filterLabel}>Period</span>
        <div className={styles.segmented} role="group" aria-label="Choose a period">
          {RANGES.map(item => <button key={item.value} type="button" aria-pressed={range === item.value} onClick={() => setRange(item.value)}>{item.label}</button>)}
        </div>
      </div>
      <div className={styles.filterGroup}>
        <span className={styles.filterLabel}>Activity</span>
        <div className={styles.modeChips} role="group" aria-label="Choose an activity type">
          {MODES.map(item => <button key={item.value} type="button" aria-pressed={mode === item.value} onClick={() => setMode(item.value)}>{item.label}</button>)}
        </div>
      </div>
    </section>

    {analytics.resource.status === 'error' ? <SectionError message={analytics.resource.error} retry={analytics.retry} /> : <>
      <section className={styles.stats} aria-label="Progress overview">
        {cards.map(card => <article key={card.label} className={styles.statCard} data-tone={card.tone}>
          <div className={styles.statHeading}><span>{card.label}</span><WorkspaceIcon name={card.icon} size={21} /></div>
          <strong className={styles.statValue}>{analytics.resource.status === 'loading' ? '…' : card.value}</strong>
          <p>{card.description}</p>
        </article>)}
      </section>

      <section className={styles.chartsGrid} aria-label="Performance over time">
        <div className={styles.panel}>
          <div className={styles.panelHeading}>
            <span className={styles.panelIcon} data-tone="violet"><WorkspaceIcon name="chart" size={20} /></span>
            <div><h2>Accuracy over time</h2><p>How your correct answers change across {rangeLabel.toLowerCase()}.</p></div>
          </div>
          {analytics.resource.status === 'loading' ? <div className={styles.chartSkeleton} role="status" aria-label="Loading accuracy chart" /> :
            data && <AccuracyChart points={data.performance} />}
        </div>
        <div className={styles.panel}>
          <div className={styles.panelHeading}>
            <span className={styles.panelIcon} data-tone="blue"><WorkspaceIcon name="book" size={20} /></span>
            <div><h2>Study activity</h2><p>Questions you answered each {range === '3m' ? 'week' : 'day'}.</p></div>
          </div>
          {analytics.resource.status === 'loading' ? <div className={styles.chartSkeleton} role="status" aria-label="Loading activity chart" /> :
            data && <ActivityChart points={data.performance} />}
        </div>
      </section>

      <section className={styles.topicsGrid} aria-label="Topics">
        <TopicList topics={data?.strongTopics ?? []} tone="mint" empty="Keep learning to discover your strengths."
          actions={<Link to="/learn" className={styles.textLink}>Explore quizzes <WorkspaceIcon name="arrow" size={17} /></Link>} />
        <TopicList topics={data?.weakTopics ?? []} tone="coral" empty="No weak topics found in this period."
          actions={<>
            <Link to="/learn/smart-practice" className={styles.textLink}>Start Smart Practice <WorkspaceIcon name="arrow" size={17} /></Link>
            <Link to="/learn/misconceptions" className={styles.textLink}>View misconceptions</Link>
          </>} />
      </section>
    </>}

    <section className={styles.panel} aria-labelledby="knowledge-title">
      <div className={styles.panelHeading}>
        <span className={styles.panelIcon} data-tone="mint"><WorkspaceIcon name="spark" size={20} /></span>
        <div><h2 id="knowledge-title">Knowledge progress</h2>
          <p>Current understanding of studied concepts. This is not limited to the selected period.</p></div>
      </div>
      {mastery.resource.status === 'loading' ? <div className={styles.chartSkeleton} role="status" aria-label="Loading knowledge progress" /> :
        mastery.resource.status === 'error' ? <SectionError message={mastery.resource.error} retry={mastery.retry} /> :
        masteryRows.length === 0 ? <Empty title="No studied concepts yet.">Answer a few questions to build your knowledge map.</Empty> :
        <>
          <ul className={styles.masteryGrid}>
            {masteryRows.slice(0, 10).map(row => {
              const percent = Math.round((row.masteryScore ?? 0) * 100);
              const band = percent < 50 ? 'low' : percent < 75 ? 'mid' : 'high';
              return <li key={row.conceptId} className={styles.masteryCard} data-band={band}>
                <div className={styles.masteryTop}>
                  <strong>{row.conceptName}</strong>
                  <span className={styles.masteryValue}>{percent}%</span>
                </div>
                <div className={styles.barTrack} role="img" aria-label={`${row.conceptName}: ${percent}% estimated mastery`}>
                  <span className={styles.barFill} style={{ width: `${Math.max(2, percent)}%` }} />
                </div>
                <p className={styles.masteryMeta}>{row.seenCount} answer{row.seenCount === 1 ? '' : 's'} · {row.correctCount} correct</p>
              </li>;
            })}
          </ul>
          {masteryRows.length > 10 && <p className={styles.moreNote}>Showing your 10 strongest concepts of {masteryRows.length}.</p>}
          <div className={styles.panelActions}><Link to="/learn/smart-practice" className={styles.textLink}>Practice these concepts <WorkspaceIcon name="arrow" size={17} /></Link></div>
        </>}
      <p className={styles.footnote}>Mastery estimates how well you understand a concept. It is not the same as answer accuracy. Bar colours only show how much of the bar is filled.</p>
    </section>
  </div>;
}
