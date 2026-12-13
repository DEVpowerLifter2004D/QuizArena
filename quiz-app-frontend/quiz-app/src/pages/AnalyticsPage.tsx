import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import styles from './AnalyticsPage.module.css';
import { fetchAnalytics } from './analyticsData';
import { fetchRecommendedQuestions } from '../api/recommendationApi';
import type { QuestionDto } from '../api/quizSetApi';
import type {
  AnalyticsData,
  AnalyticsRange,
  PerformanceMode,
  PerformancePoint,
  StudyActivity,
  TopicPerformance,
} from './analyticsData';

const RANGES: Array<{ key: AnalyticsRange; label: string }> = [
  { key: '7d', label: '7 DAYS' },
  { key: '30d', label: '30 DAYS' },
  { key: '3m', label: '3 MONTHS' },
];

const MODES: Array<{ key: PerformanceMode; label: string }> = [
  { key: 'ALL', label: 'ALL' },
  { key: 'LEARN', label: 'LEARN' },
  { key: 'TEST', label: 'TEST' },
  { key: 'EXAM', label: 'EXAM' },
  { key: 'AI_BATTLE', label: 'AI BATTLE' },
];

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h <= 0) return `${m}m`;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function formatDelta(v: number, suffix = '%'): string {
  return `${v >= 0 ? '+' : ''}${v}${suffix} this week`;
}

/* ── B. Stat card ─────────────────────────────────────── */
interface StatCardProps {
  icon: string;
  label: string;
  value: string;
  delta?: { text: string; direction: 'up' | 'down' | 'flat' };
}

function StatCard({ icon, label, value, delta }: StatCardProps) {
  const deltaClass =
    delta?.direction === 'up' ? styles.deltaUp : delta?.direction === 'down' ? styles.deltaDown : styles.deltaFlat;
  const arrow =
    delta?.direction === 'up' ? 'north_east' : delta?.direction === 'down' ? 'south_east' : 'trending_flat';
  return (
    <div className={styles.statCard}>
      <span className={`${styles.statIcon} material-symbols-outlined`}>{icon}</span>
      <span className={styles.statLabel}>{label}</span>
      <span className={styles.statValue}>{value}</span>
      {delta && (
        <span className={`${styles.statDelta} ${deltaClass}`}>
          <span className="material-symbols-outlined" style={{ fontSize: 14 }}>{arrow}</span>
          {delta.text}
        </span>
      )}
    </div>
  );
}

/* ── C. Performance chart (custom SVG, no lib) ────────── */
const CHART_W = 760;
const CHART_H = 260;
const PAD_L = 42;
const PAD_R = 14;
const PAD_T = 16;
const PAD_B = 30;

interface ChartGeometry {
  xs: number[];
  ys: number[];
  low: number;
  high: number;
}

function buildGeometry(points: PerformancePoint[]): ChartGeometry | null {
  const n = points.length;
  if (n < 2) return null;
  const accs = points.map((p) => p.accuracy);
  const minVal = Math.min(...accs);
  const maxVal = Math.max(...accs);
  const low = Math.max(0, Math.floor((minVal - 5) / 5) * 5);
  const high = Math.min(100, Math.ceil((maxVal + 5) / 5) * 5);
  const plotW = CHART_W - PAD_L - PAD_R;
  const plotH = CHART_H - PAD_T - PAD_B;
  const xs = points.map((_, i) => PAD_L + (plotW * i) / (n - 1));
  const ys = points.map((p) => PAD_T + ((high - p.accuracy) / (high - low)) * plotH);
  return { xs, ys, low, high };
}

function buildLinePath(geo: ChartGeometry): string {
  return geo.xs.map((x, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${geo.ys[i].toFixed(1)}`).join(' ');
}

function buildAreaPath(geo: ChartGeometry): string {
  if (!geo.xs.length) return '';
  const lastX = geo.xs[geo.xs.length - 1].toFixed(1);
  const firstX = geo.xs[0].toFixed(1);
  const bottom = (CHART_H - PAD_B + 6).toFixed(1);
  return `${buildLinePath(geo)} L${lastX},${bottom} L${firstX},${bottom} Z`;
}

interface PerformanceChartProps {
  points: PerformancePoint[];
}

function PerformanceChart({ points }: PerformanceChartProps) {
  const geo = useMemo(() => buildGeometry(points), [points]);
  const [hover, setHover] = useState<number | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const indexFromEvent = useCallback(
    (clientX: number) => {
      const el = wrapRef.current;
      const g = geo;
      if (!el || !g) return null;
      const rect = el.getBoundingClientRect();
      const plotW = CHART_W - PAD_L - PAD_R;
      const xRatio = (clientX - rect.left) / rect.width;
      const xView = xRatio * CHART_W;
      const idx = Math.round(((xView - PAD_L) / plotW) * (points.length - 1));
      return Math.max(0, Math.min(points.length - 1, idx));
    },
    [geo, points.length]
  );

  if (!geo) {
    return <div className={styles.skeleton} style={{ height: 260 }} role="img" aria-label="Not enough data" />;
  }

  const n = points.length;
  const showEvery = n > 14 ? Math.ceil(n / 7) : 1;
  const active = hover !== null ? geo.xs[hover] : null;
  const activeAcc = hover !== null ? geo.ys[hover] : null;
  const tooltip = hover !== null ? points[hover] : null;
  const tooltipLeft =
    hover !== null ? (geo.xs[hover] / CHART_W) * 100 : 0;
  const tooltipTop = hover !== null ? (geo.ys[hover] / CHART_H) * 100 : 0;

  return (
    <div className={styles.chartWrap} ref={wrapRef}>
      <svg
        viewBox={`0 0 ${CHART_W} ${CHART_H}`}
        className={styles.chartSvg}
        role="img"
        aria-label={`Accuracy over time, from ${geo.low}% to ${geo.high}%. Last point ${points[n - 1].accuracy}%.`}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id="an-chart-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FF4D3D" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#FF4D3D" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="an-chart-line" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#FF4D3D" />
            <stop offset="100%" stopColor="#FF8A4D" />
          </linearGradient>
        </defs>

        {[0, 1, 2, 3, 4].map((g) => {
          const val = geo.low + ((geo.high - geo.low) * g) / 4;
          const y = PAD_T + ((geo.high - val) / (geo.high - geo.low)) * (CHART_H - PAD_T - PAD_B);
          return (
            <g key={g}>
              <line x1={PAD_L} x2={CHART_W - PAD_R} y1={y} y2={y} className={styles.gridLine} />
              <text x={PAD_L - 8} y={y + 3} textAnchor="end" className={styles.axisText}>
                {Math.round(val)}%
              </text>
            </g>
          );
        })}

        <path d={buildAreaPath(geo)} fill="url(#an-chart-fill)" />
        <path d={buildLinePath(geo)} fill="none" stroke="url(#an-chart-line)" strokeWidth={2.5} strokeLinecap="round" />

        {active !== null && activeAcc !== null && (
          <line x1={active} x2={active} y1={PAD_T} y2={CHART_H - PAD_B} className={styles.guideLine} />
        )}

        {geo.xs.map((x, i) => (
          <circle
            key={points[i].date}
            cx={x}
            cy={geo.ys[i]}
            r={hover === i ? 5 : 3}
            className={`${styles.dot} ${hover === i ? styles.dotActive : ''}`}
          />
        ))}

        {geo.xs.map((x, i) => (
          <text
            key={`${points[i].date}-x`}
            x={x}
            y={CHART_H - 8}
            textAnchor="middle"
            className={styles.axisText}
            style={{ visibility: i % showEvery === 0 || i === n - 1 ? 'visible' : 'hidden' }}
          >
            {points[i].label}
          </text>
        ))}
      </svg>

      <div
        style={{ position: 'absolute', inset: 0 }}
        tabIndex={0}
        role="slider"
        aria-label="Accuracy trend chart. Use arrow keys to explore points."
        aria-valuemin={geo.low}
        aria-valuemax={geo.high}
        aria-valuenow={tooltip ? tooltip.accuracy : Math.round((geo.low + geo.high) / 2)}
        onMouseMove={(e) => setHover(indexFromEvent(e.clientX))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
            setHover((h) => (h === null ? 0 : Math.min(points.length - 1, h + 1)));
            e.preventDefault();
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
            setHover((h) => (h === null ? points.length - 1 : Math.max(0, h - 1)));
            e.preventDefault();
          }
        }}
      />

      {tooltip && (
        <div
          className={styles.chartTooltip}
          style={{
            left: `${Math.min(96, Math.max(4, tooltipLeft))}%`,
            top: `${Math.max(2, tooltipTop - 2)}%`,
          }}
        >
          <div className={styles.tooltipDate}>{tooltip.date || tooltip.label}</div>
          <div className={styles.tooltipValue}>{tooltip.accuracy}%</div>
          <div className={styles.tooltipMeta}>{tooltip.questions} questions</div>
        </div>
      )}
    </div>
  );
}

/* ── D. Topic row + detail ────────────────────────────── */
interface TopicRowProps {
  topic: TopicPerformance;
  strong: boolean;
  expanded: boolean;
  onToggle: () => void;
  onPractice: () => void;
}

function TopicRow({ topic, strong, expanded, onToggle, onPractice }: TopicRowProps) {
  const [animated, setAnimated] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setAnimated(true), 40);
    return () => clearTimeout(t);
  }, []);
  const pctClass = strong ? styles.pctStrong : styles.pctWeak;
  const fillClass = strong ? styles.fillStrong : styles.fillWeak;
  const ariaExpanded = expanded ? 'true' : 'false';
  return (
    <div>
      <button className={`${styles.rowBtn} ${strong ? '' : styles.rowBtnWeak} ${expanded ? styles.rowBtnOpen : ''}`} onClick={onToggle} aria-expanded={ariaExpanded}>
        <div className={styles.rowMeta}>
          <span className={styles.topicName}>
            <span className="material-symbols-outlined" style={{ fontSize: 16, color: 'var(--accent)' }}>
              {strong ? 'stars' : 'warning'}
            </span>
            {topic.topic}
          </span>
          <span className={`${styles.topicPct} ${pctClass}`}>{topic.accuracy}%</span>
        </div>
        <div className={styles.topicBar}>
          <div className={`${styles.topicBarFill} ${fillClass}`} style={{ width: animated ? `${topic.accuracy}%` : '0%' }} />
        </div>
        {!strong && (
          <div className={styles.actionArrow}>
            Practice
            <span className="material-symbols-outlined" style={{ fontSize: 14 }}>arrow_forward</span>
          </div>
        )}
      </button>

      {expanded && (
        <div className={styles.detailGrid}>
          <div className={styles.detailItem}>
            <div className={styles.detailLabel}>Accuracy</div>
            <div className={styles.detailValue}>{topic.accuracy}%</div>
          </div>
          <div className={styles.detailItem}>
            <div className={styles.detailLabel}>Questions</div>
            <div className={styles.detailValue}>{topic.questions}</div>
            <div className={styles.detailLabel}>
              {topic.correct} correct / {topic.wrong} wrong
            </div>
          </div>
          <div className={styles.detailItem}>
            <div className={styles.detailLabel}>Trend</div>
            <div className={`${styles.detailTrend} ${topic.trend >= 0 ? styles.trendUp : styles.trendDown}`}>
              <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                {topic.trend >= 0 ? 'north_east' : 'south_east'}
              </span>
              {Math.abs(topic.trend)}% this week
            </div>
          </div>
          <div className={styles.topicActions}>
            <button className={`${styles.actionBtn} ${styles.actionBtnPrimary}`} onClick={onPractice}>
              Practice
              <span className="material-symbols-outlined" style={{ fontSize: 14 }}>arrow_forward</span>
            </button>
            <button className={styles.actionBtn} onClick={onPractice}>
              Review Mistakes
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── E. Consistency calendar ──────────────────────────── */
const CAL_WEEKS = 13;
const CEL_ALPHA = ['', '0.22', '0.45', '0.68', '0.9'];

interface CalendarCell {
  date: string;
  monthLabel: string;
  activity?: StudyActivity;
}

function buildCalendar(activities: StudyActivity[]): CalendarCell[][] {
  const byDate = new Map<string, StudyActivity>();
  activities.forEach((a) => byDate.set(a.date, a));

  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const weekday = (today.getDay() + 6) % 7; // Monday-first
  const currentMonday = new Date(today);
  currentMonday.setDate(today.getDate() - weekday);

  const toKey = (d: Date): string => {
    const y = d.getFullYear();
    const m = `${d.getMonth() + 1}`.padStart(2, '0');
    const dd = `${d.getDate()}`.padStart(2, '0');
    return `${y}-${m}-${dd}`;
  };

  const weeks: CalendarCell[][] = [];
  for (let w = CAL_WEEKS - 1; w >= 0; w--) {
    const cells: CalendarCell[] = [];
    for (let day = 0; day < 7; day++) {
      const d = new Date(currentMonday);
      d.setDate(currentMonday.getDate() - w * 7 + day);
      const key = toKey(d);
      const isFirstOfMonth = d.getDate() === 1;
      cells.push({
        date: key,
        monthLabel: isFirstOfMonth ? d.toLocaleDateString('en-US', { month: 'short' }) : '',
        activity: byDate.get(key),
      });
    }
    weeks.push(cells);
  }
  return weeks;
}

function Calendar({ activities }: { activities: StudyActivity[] }) {
  const weeks = useMemo(() => buildCalendar(activities), [activities]);
  const weekdayKey = (i: number) =>
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i];
  return (
    <div className={styles.calendarWrap}>
      <div className={styles.calendarLabels} aria-hidden="true">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <span key={i} className={styles.calDayLabel}>{weekdayKey(i)}</span>
        ))}
      </div>
      <div className={styles.calendarGrid}>
        {weeks.map((week, w) => (
          <div className={styles.calCol} key={w}>
            <div className={styles.calMonth}>{week[0].monthLabel}</div>
            {week.map((cell) => {
              const act = cell.activity;
              const level = act ? act.level : 0;
              const active = level > 0;
              const dateLabel = cell.date
                ? new Date(`${cell.date}T12:00:00`).toLocaleDateString('en-US', {
                    month: 'long',
                    day: 'numeric',
                  })
                : '';
              return (
                <button
                  key={cell.date}
                  tabIndex={0}
                  aria-label={
                    act
                      ? `${dateLabel}: ${act.questions} questions, ${act.questions > 0 ? `${act.accuracy}% accuracy` : 'chưa có chấm điểm khách quan'}, ${act.studyMinutes} minutes`
                      : `${dateLabel}: no activity`
                  }
                  className={styles.calCell}
                  style={
                    active
                      ? { background: `rgba(255, 77, 61, ${CEL_ALPHA[level]})` }
                      : undefined
                  }
                >
                  {active && (
                    <span className={styles.calTooltip}>
                      <div className={styles.calTipDate}>{dateLabel}</div>
                      <div className={styles.calTipRow}>{act!.questions} questions · {act!.questions > 0 ? `${act!.accuracy}%` : 'Chưa có chấm điểm'} · {act!.studyMinutes}m</div>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Loading skeleton ─────────────────────────────────── */
function Skeleton() {
  return (
    <div>
      <div className={styles.skelGrid}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={styles.skelCard} />
        ))}
      </div>
      <div className={styles.skelChart} />
      <div className={styles.skelSplit}>
        <div className={styles.skelPanel} />
        <div className={styles.skelPanel} />
      </div>
    </div>
  );
}

/* ── Page ─────────────────────────────────────────────── */
export default function AnalyticsPage() {
  const navigate = useNavigate();
  const [range, setRange] = useState<AnalyticsRange>('7d');
  const [mode, setMode] = useState<PerformanceMode>('ALL');
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadKey, setLoadKey] = useState(0);
  const [expanded, setExpanded] = useState<{ strong: string | null; weak: string | null }>({
    strong: null,
    weak: null,
  });

  useEffect(() => {
    let alive = true;
    setStatus('loading');
    fetchAnalytics(range, mode)
      .then((d) => {
        if (!alive) return;
        setData(d);
        setStatus('ready');
      })
      .catch(() => {
        if (!alive) return;
        setStatus('error');
      });
    return () => {
      alive = false;
    };
  }, [range, mode, loadKey]);

  const handlePractice = useCallback(() => navigate('/quiz-sets'), [navigate]);

  // Phase 2C: practice weak concepts through SmartPractice. Fetches the user's
  // deterministic recommendations, groups them by quiz set (the finish API
  // requires questions to belong to the session's set), and opens the largest
  // group. Falls back to the previous behavior when empty or on error.
  const [recLoading, setRecLoading] = useState(false);
  const handleRecommendedPractice = useCallback(async () => {
    if (recLoading) return;
    setRecLoading(true);
    try {
      const items = await fetchRecommendedQuestions(10);
      const withSet = items.filter((i) => i.question.quizSetId);
      if (withSet.length === 0) {
        navigate('/quiz-sets');
        return;
      }
      const groups = new Map<number, QuestionDto[]>();
      for (const item of withSet) {
        const setId = item.question.quizSetId as number;
        const list = groups.get(setId) ?? [];
        list.push(item.question);
        groups.set(setId, list);
      }
      const [topSetId, topQuestions] = [...groups.entries()].sort(
        (a, b) => b[1].length - a[1].length || a[0] - b[0],
      )[0];
      navigate(`/smart-practice/${topSetId}`, {
        state: { recommendedQuestions: topQuestions },
      });
    } catch {
      navigate('/quiz-sets');
    } finally {
      setRecLoading(false);
    }
  }, [navigate, recLoading]);

  const isEmpty = data && data.overview.questionsAnswered === 0;

  return (
    <AppLayout>
      <div className={styles.page}>
        {/* A. Header */}
        <header className={`${styles.header} ${styles.enter}`}>
          <div>
            <div className={styles.kicker}>QUIZARENA · PROGRESSION REPORT</div>
            <h1 className={styles.title}>Learning Analytics</h1>
            <p className={styles.subtitle}>Understand your progress. Find your weak spots. Keep improving.</p>
          </div>
          <div className={styles.rangeGroup} role="group" aria-label="Time range">
            {RANGES.map((r) => (
              <button
                key={r.key}
                className={r.key === range ? styles.rangeBtnActive : styles.rangeBtn}
                onClick={() => setRange(r.key)}
                aria-pressed={r.key === range}
              >
                {r.label}
              </button>
            ))}
          </div>
        </header>

        {status === 'loading' && <Skeleton />}

        {status === 'error' && (
          <div className={`${styles.panel} ${styles.stateBox}`}>
            <div className={`${styles.stateIcon} material-symbols-outlined`}>warning</div>
            <h2 className={styles.stateTitle}>Analytics are temporarily unavailable.</h2>
            <p className={styles.stateText}>We couldn't load your progress right now. Try again in a moment.</p>
            <button className={styles.stateBtn} onClick={() => setLoadKey((k) => k + 1)}>
              Try Again
            </button>
          </div>
        )}

        {status === 'ready' && isEmpty && data && (
          <div className={`${styles.panel} ${styles.stateBox}`}>
            <div className={`${styles.stateIcon} material-symbols-outlined`}>rocket_launch</div>
            <h2 className={styles.stateTitle}>Your learning journey starts here.</h2>
            <p className={styles.stateText}>Complete a few quizzes to unlock your analytics.</p>
            <button className={styles.stateBtn} onClick={handlePractice}>
              Start Practicing
              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>arrow_forward</span>
            </button>
          </div>
        )}

        {status === 'ready' && !isEmpty && data && (
          <>
            {/* B. Overview */}
            <section className={styles.statsGrid} aria-label="Overview statistics">
              <div className={`${styles.enter}`} style={{ animationDelay: '0.04s' }}>
                <StatCard
                  icon="quiz"
                  label="Questions Answered"
                  value={`${data.overview.questionsAnswered}`}
                  delta={{
                    text: formatDelta(data.overview.questionsDelta),
                    direction: data.overview.questionsDelta >= 0 ? 'up' : 'down',
                  }}
                />
              </div>
              <div className={`${styles.enter}`} style={{ animationDelay: '0.08s' }}>
                <StatCard
                  icon="target"
                  label="Accuracy"
                   value={data.overview.questionsAnswered > 0 ? `${data.overview.objectiveAccuracy ?? data.overview.accuracy}%` : 'Chưa có chấm điểm'}
                  delta={{
                     text: data.overview.questionsAnswered > 0 ? formatDelta(data.overview.accuracyDelta) : 'Không tính tự đánh giá',
                    direction: data.overview.accuracyDelta >= 0 ? 'up' : 'down',
                  }}
                />
              </div>
              <div className={`${styles.enter}`} style={{ animationDelay: '0.12s' }}>
                <StatCard
                  icon="schedule"
                  label="Study Time"
                  value={formatDuration(data.overview.studyMinutes)}
                  delta={{
                    text: formatDelta(data.overview.studyDelta),
                    direction: data.overview.studyDelta >= 0 ? 'up' : 'down',
                  }}
                />
              </div>
              <div className={`${styles.enter}`} style={{ animationDelay: '0.16s' }}>
                <StatCard
                  icon="local_fire_department"
                  label="Best Streak"
                  value={`${data.overview.bestStreak}`}
                  delta={{ text: `${data.streak}-day run active`, direction: 'flat' }}
                />
              </div>
            </section>

            {/* C. Performance trend */}
            <section className={`${styles.panel} ${styles.perfCard} ${styles.enter}`} style={{ animationDelay: '0.2s' }}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>Performance</h2>
                  <p className={styles.cardSub}>Your accuracy over time</p>
                </div>
                <div className={styles.modeGroup} role="group" aria-label="Learning mode">
                  {MODES.map((m) => (
                    <button
                      key={m.key}
                      className={m.key === mode ? styles.modeBtnActive : styles.modeBtn}
                      onClick={() => setMode(m.key)}
                      aria-pressed={m.key === mode}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
              <PerformanceChart points={data.performance.filter(p => p.questions > 0)} />
            </section>

            {/* D. Strength / Weakness */}
            <section className={styles.topicsGrid}>
              <div className={`${styles.panel} ${styles.enter}`} style={{ animationDelay: '0.24s' }}>
                <h2 className={styles.cardTitle}>Strong Topics</h2>
                <p className={styles.cardSub}>Your sharpest subjects</p>
                <div className={styles.topicList}>
                  {data.strongTopics.map((t) => (
                    <TopicRow
                      key={t.topic}
                      topic={t}
                      strong
                      expanded={expanded.strong === t.topic}
                      onToggle={() =>
                        setExpanded((e) => ({
                          ...e,
                          strong: e.strong === t.topic ? null : t.topic,
                        }))
                      }
                      onPractice={handlePractice}
                    />
                  ))}
                </div>
              </div>
              <div className={`${styles.panel} ${styles.enter}`} style={{ animationDelay: '0.28s' }}>
                <h2 className={styles.cardTitle}>Weak Topics</h2>
                <p className={styles.cardSub}>Focus here to level up</p>
                <div className={styles.topicList}>
                  {data.weakTopics.map((t) => (
                    <TopicRow
                      key={t.topic}
                      topic={t}
                      strong={false}
                      expanded={expanded.weak === t.topic}
                      onToggle={() =>
                        setExpanded((e) => ({
                          ...e,
                          weak: e.weak === t.topic ? null : t.topic,
                        }))
                      }
                      onPractice={handlePractice}
                    />
                  ))}
                </div>
              </div>
            </section>

            {/* E. Consistency */}
            <section className={`${styles.panel} ${styles.enter}`} style={{ animationDelay: '0.32s' }}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>Consistency</h2>
                  <p className={styles.cardSub}>{formatDuration(data.overview.studyMinutes)} studied in this period</p>
                </div>
                <div className={styles.streakLine}>
                  <span className={`${styles.streakIcon} material-symbols-outlined`}>local_fire_department</span>
                  {data.streak} DAY STREAK
                </div>
              </div>
              <Calendar activities={data.activities} />
            </section>

            {/* F. NOVA insights */}
            <section className={`${styles.panel} ${styles.novaCard} ${styles.enter}`} style={{ animationDelay: '0.36s' }}>
              <div className={styles.novaInner}>
                <span className={styles.novaTag}>
                  <span className="material-symbols-outlined" style={{ fontSize: 13 }}>auto_awesome</span>
                  NOVA INSIGHTS
                </span>
                <ul className={styles.novaList}>
                  {data.insights.map((insight) => (
                    <li key={insight.title} className={styles.novaItem}>
                      <span className={`${styles.novaBullet} material-symbols-outlined`}>chevron_right</span>
                      <span className={styles.novaText}>
                        <strong style={{ color: 'var(--text-primary)' }}>{insight.title}:</strong> {insight.description}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className={styles.focusBox}>
                  <span className={styles.focusTag}>Recommended Focus</span>
                  <span className={styles.focusText}>
                    {data.recommendedFocus.topic} → {data.recommendedFocus.subTopic}
                  </span>
                  <span className={styles.focusSub}>
                    This is the highest-impact area to study next.
                  </span>
                  <button className={styles.focusBtn} onClick={handleRecommendedPractice} disabled={recLoading}>
                    Practice Now
                    <span className="material-symbols-outlined" style={{ fontSize: 15 }}>arrow_forward</span>
                  </button>
                </div>
              </div>
            </section>

            {/* G. Next move */}
            <section className={`${styles.panel} ${styles.enter}`} style={{ animationDelay: '0.4s' }}>
              <div className={styles.kicker} style={{ marginBottom: 12 }}>Your Next Move</div>
              <h2 className={styles.cardTitle}>Based on your recent performance</h2>
              <div className={styles.nextGrid}>
                {data.nextActions.map((action) => (
                  <div key={action.topic} className={styles.nextCard}>
                    <span className={styles.nextTopic}>{action.topic}</span>
                    <span className={styles.nextPct}>
                      {action.topic.startsWith('STREAK') ? `${action.accuracy} days` : `${action.accuracy}% accuracy`}
                    </span>
                    <span className={styles.nextMeta}>{action.detail}</span>
                    <button className={styles.nextBtn} onClick={handlePractice}>
                      {action.cta}
                      <span className={`${styles.nextBtnArrow} material-symbols-outlined`} style={{ fontSize: 15 }}>arrow_forward</span>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </AppLayout>
  );
}
