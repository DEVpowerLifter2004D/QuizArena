import { useCallback, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLocalizedMessage } from '@/i18n/useLocalizedMessage';
import { Mascot } from '@/shared/components/ui/Mascot';
import { WorkspaceIcon } from '@/shared/components/ui/WorkspaceIcon';
import type { WorkspaceIconName } from '@/shared/components/ui/WorkspaceIcon';
import { useResource } from '@/shared/hooks/useResource';
import { progressApi } from '../api/progress.api';
import { AccuracyChart, ActivityChart } from '../components/ProgressCharts';
import type { ProgressMode, ProgressRange, TopicPerformance } from '../types/progress.types';
import styles from '../styles/Progress.module.css';

// Only modes the analytics service actually accepts.
const MODES: ReadonlyArray<{ value: ProgressMode }> = [
  { value: 'ALL' }, { value: 'LEARN' }, { value: 'TEST' }, { value: 'EXAM' }, { value: 'AI_BATTLE' },
];

const MODE_LABEL: Record<ProgressMode, string> = {
  ALL: 'All activity', LEARN: 'Learn', TEST: 'Test', EXAM: 'Exam', AI_BATTLE: 'AI Battle',
};

function SectionError({ message, retry }: { message: string; retry: () => void }) {
  const { t } = useTranslation();
  const localize = useLocalizedMessage();
  return <div className={styles.errorState} role="alert">
    <div><strong>{t("Couldn't load your progress")}</strong><p>{localize(message)}</p></div>
    <button type="button" onClick={retry}><WorkspaceIcon name="refresh" size={17} />{t('Try again')}</button>
  </div>;
}

function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className={styles.emptyState}><span><WorkspaceIcon name="spark" size={21} /></span><strong>{title}</strong>{children && <p>{children}</p>}</div>;
}

function TopicList({ topics, tone, empty, actions }: { topics: TopicPerformance[]; tone: 'mint' | 'coral'; empty: string; actions: ReactNode }) {
  const { t } = useTranslation();
  return <section className={styles.topicPanel} data-tone={tone} data-empty={topics.length === 0} aria-label={tone === 'mint' ? t('Your strengths') : t('Areas to improve')}>
    <div className={styles.panelHeading}>
      <span className={styles.panelIcon}><WorkspaceIcon name={tone === 'mint' ? 'check' : 'target'} size={20} /></span>
      <div><h2>{tone === 'mint' ? t('Your strengths') : t('Areas to improve')}</h2>
        <p>{tone === 'mint' ? t('Topics where your answers are strongest.') : t('Topics that need a little more practice.')}</p></div>
    </div>
    {topics.length === 0 ? <Empty title={empty} /> : <ul className={styles.topicList}>
      {topics.slice(0, 6).map(topic => <li key={topic.topic} className={styles.topicRow}>
        <span className={styles.topicName}>{topic.topic}</span>
        <span className={styles.topicMeta}>{t('count.answer', { count: topic.questions })}</span>
        {topic.trend !== 0 && <span className={styles.trend} data-direction={topic.trend > 0 ? 'up' : 'down'}>
          {topic.trend > 0 ? '+' : '−'}{Math.abs(topic.trend)} {t('pts')}<span className={styles.srOnly}> {t('compared with the previous period')}</span>
        </span>}
        <strong className={styles.topicAccuracy}>{topic.accuracy}%</strong>
      </li>)}
    </ul>}
    <div className={styles.panelActions}>{actions}</div>
  </section>;
}

export function ProgressPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage === 'vi' ? 'vi-VN' : 'en-US';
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
  const ranges: ReadonlyArray<{ value: ProgressRange; label: string }> = [
    { value: '7d', label: t('7 days') },
    { value: '30d', label: t('30 days') },
    { value: '3m', label: t('3 months') },
  ];
  const rangeLabel = ranges.find(item => item.value === range)?.label ?? '';
  const minutesLabel = (minutes: number): string => {
    if (minutes < 60) return t('{{minutes}} min', { minutes });
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest === 0 ? t('{{hours}}h', { hours }) : t('{{hours}}h {{minutes}}m', { hours, minutes: rest });
  };

  const cards: ReadonlyArray<{ label: string; value: string; description: string; icon: WorkspaceIconName; tone: string }> = [
    {
      label: t('Questions answered'), icon: 'book', tone: 'violet',
      value: overview ? overview.questionsAnswered.toLocaleString(locale) : '—',
      description: t('Graded answers in this period.'),
    },
    {
      label: t('Answer accuracy'), icon: 'target', tone: 'mint',
      value: overview && overview.hasObjectiveAccuracy && overview.objectiveAccuracy !== null ? `${overview.objectiveAccuracy}%` : '—',
      description: overview && overview.hasObjectiveAccuracy ? t('Correct answers out of all graded answers.') : t('No graded answers yet.'),
    },
    {
      label: t('Study time'), icon: 'clock', tone: 'blue',
      value: overview ? minutesLabel(overview.studyMinutes) : '—',
      description: t('Time recorded while you studied.'),
    },
    {
      label: t('Best streak'), icon: 'spark', tone: 'yellow',
      value: overview ? `${overview.bestStreak}` : '—',
      description: overview?.bestStreak === 1 ? t('Day studied in a row.') : t('Days studied in a row.'),
    },
  ];

  return <div className={styles.progress}>
    <section className={styles.intro}>
      <div className={styles.introText}>
        <p className={styles.overline}>{t('YOUR PROGRESS')}</p>
        <h1>{t('Your progress')}</h1>
        <p>{t('See how your answers, study time and topics change over time.')}</p>
      </div>
      <Mascot mascotId="quizzy" className={styles.introMascot} alt="" />
    </section>

    <section className={styles.filters} aria-label={t('Progress filters')}>
      <div className={styles.filterGroup}>
        <span className={styles.filterLabel}>{t('Period')}</span>
        <div className={styles.segmented} role="group" aria-label={t('Choose a period')}>
          {ranges.map(item => <button key={item.value} type="button" aria-pressed={range === item.value} onClick={() => setRange(item.value)}>{item.label}</button>)}
        </div>
      </div>
      <div className={styles.filterGroup}>
        <span className={styles.filterLabel}>{t('Activity')}</span>
        <div className={styles.modeChips} role="group" aria-label={t('Choose an activity type')}>
          {MODES.map(item => <button key={item.value} type="button" aria-pressed={mode === item.value} onClick={() => setMode(item.value)}>{t(MODE_LABEL[item.value])}</button>)}
        </div>
      </div>
    </section>

    {analytics.resource.status === 'error' ? <SectionError message={analytics.resource.error} retry={analytics.retry} /> : <>
      <section className={styles.stats} aria-label={t('Progress overview')}>
        {cards.map(card => <article key={card.label} className={styles.statCard} data-tone={card.tone}>
          <div className={styles.statHeading}><span>{card.label}</span><WorkspaceIcon name={card.icon} size={21} /></div>
          <strong className={styles.statValue}>{analytics.resource.status === 'loading' ? '…' : card.value}</strong>
          <p>{card.description}</p>
        </article>)}
      </section>

      <section className={styles.chartsGrid} aria-label={t('Performance over time')}>
        <div className={styles.panel}>
          <div className={styles.panelHeading}>
            <span className={styles.panelIcon} data-tone="violet"><WorkspaceIcon name="chart" size={20} /></span>
            <div><h2>{t('Accuracy over time')}</h2><p>{t('How your correct answers change across {{range}}.', { range: rangeLabel.toLowerCase() })}</p></div>
          </div>
          {analytics.resource.status === 'loading' ? <div className={styles.chartSkeleton} role="status" aria-label={t('Loading accuracy chart')} /> :
            data && <AccuracyChart points={data.performance} />}
        </div>
        <div className={styles.panel}>
          <div className={styles.panelHeading}>
            <span className={styles.panelIcon} data-tone="blue"><WorkspaceIcon name="book" size={20} /></span>
            <div><h2>{t('Study activity')}</h2><p>{range === '3m' ? t('Questions you answered each week.') : t('Questions you answered each day.')}</p></div>
          </div>
          {analytics.resource.status === 'loading' ? <div className={styles.chartSkeleton} role="status" aria-label={t('Loading activity chart')} /> :
            data && <ActivityChart points={data.performance} />}
        </div>
      </section>

      <section className={styles.topicsGrid} aria-label={t('Topics')}>
        <TopicList topics={data?.strongTopics ?? []} tone="mint" empty={t('Keep learning to discover your strengths.')}
          actions={<Link to="/learn" className={styles.textLink}>{t('Explore quizzes')} <WorkspaceIcon name="arrow" size={17} /></Link>} />
        <TopicList topics={data?.weakTopics ?? []} tone="coral" empty={t('No weak topics found in this period.')}
          actions={<>
            <Link to="/learn/smart-practice" className={styles.textLink}>{t('Start Smart Practice')} <WorkspaceIcon name="arrow" size={17} /></Link>
            <Link to="/learn/misconceptions" className={styles.textLink}>{t('View misconceptions')}</Link>
          </>} />
      </section>
    </>}

    <section className={styles.panel} aria-labelledby="knowledge-title">
      <div className={styles.panelHeading}>
        <span className={styles.panelIcon} data-tone="mint"><WorkspaceIcon name="spark" size={20} /></span>
        <div><h2 id="knowledge-title">{t('Knowledge progress')}</h2>
          <p>{t('Current understanding of studied concepts. This is not limited to the selected period.')}</p></div>
      </div>
      {mastery.resource.status === 'loading' ? <div className={styles.chartSkeleton} role="status" aria-label={t('Loading knowledge progress')} /> :
        mastery.resource.status === 'error' ? <SectionError message={mastery.resource.error} retry={mastery.retry} /> :
        masteryRows.length === 0 ? <Empty title={t('No studied concepts yet.')}>{t('Answer a few questions to build your knowledge map.')}</Empty> :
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
                <div className={styles.barTrack} role="img" aria-label={t('{{name}}: {{percent}}% estimated mastery', { name: row.conceptName, percent })}>
                  <span className={styles.barFill} style={{ width: `${Math.max(2, percent)}%` }} />
                </div>
                <p className={styles.masteryMeta}>{t('count.answer', { count: row.seenCount })} · {t('{{correct}} correct', { correct: row.correctCount })}</p>
              </li>;
            })}
          </ul>
          {masteryRows.length > 10 && <p className={styles.moreNote}>{t('Showing your 10 strongest concepts of {{total}}.', { total: masteryRows.length })}</p>}
          <div className={styles.panelActions}><Link to="/learn/smart-practice" className={styles.textLink}>{t('Practice these concepts')} <WorkspaceIcon name="arrow" size={17} /></Link></div>
        </>}
      <p className={styles.footnote}>{t('Mastery estimates how well you understand a concept. It is not the same as answer accuracy. Bar colours only show how much of the bar is filled.')}</p>
    </section>
  </div>;
}
