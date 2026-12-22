import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import type { PerformancePoint } from '../types/progress.types';
import styles from '../styles/Progress.module.css';

function dayLabel(date: string): string {
  const locale = i18n.resolvedLanguage === 'vi' ? 'vi-VN' : 'en-US';
  return new Date(`${date}T12:00:00Z`).toLocaleDateString(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function periodLabel(point: PerformancePoint): string {
  return point.granularity === 'week' ? i18n.t('Week of {{date}}', { date: dayLabel(point.date) }) : dayLabel(point.date);
}

export function AccuracyChart({ points }: { points: PerformancePoint[] }) {
  const { t } = useTranslation();
  const titleId = useId();
  const [active, setActive] = useState<number | null>(null);
  const weekly = points[0]?.granularity === 'week';
  const width = 640, height = 240, left = 46, right = 618, top = 18, bottom = 198;
  const observed = points.map((point, index) => ({ point, index })).filter(entry => entry.point.hasObjectiveAccuracy && entry.point.objectiveAccuracy !== null);
  if (observed.length === 0) return <div className={styles.chartEmpty}><strong>{t('No graded answers yet')}</strong><p>{t('Complete a quiz to start tracking your accuracy.')}</p></div>;

  const x = (index: number) => points.length <= 1 ? (left + right) / 2 : left + index * (right - left) / (points.length - 1);
  const y = (accuracy: number) => bottom - accuracy * (bottom - top) / 100;
  const segments: string[] = [];
  for (let i = 1; i < observed.length; i += 1) {
    if (observed[i].index - observed[i - 1].index === 1) {
      segments.push(`M ${x(observed[i - 1].index)} ${y(observed[i - 1].point.objectiveAccuracy!)} L ${x(observed[i].index)} ${y(observed[i].point.objectiveAccuracy!)}`);
    }
  }
  const every = points.length <= 7 ? 1 : points.length <= 30 ? 5 : 15;
  const selected = active === null ? null : points[active];
  const activePercent = active === null ? null : Math.min(82, Math.max(18, x(active) * 100 / width));

  return <figure className={styles.chartFigure}>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby={titleId} className={styles.chartSvg}>
      <title id={titleId}>{t('Answer accuracy over the selected period')}</title>
      {[0, 25, 50, 75, 100].map(tick => {
        const tickY = y(tick);
        return <g key={tick} className={styles.chartGrid}>
          <line x1={left} x2={right} y1={tickY} y2={tickY} />
          <text x={left - 10} y={tickY + 4} textAnchor="end">{tick}%</text>
        </g>;
      })}
      {segments.map((path, index) => <path key={index} d={path} className={styles.accuracyLine} />)}
      {observed.map(entry => <circle key={entry.point.date} cx={x(entry.index)} cy={y(entry.point.objectiveAccuracy!)}
        r={active === entry.index ? 6 : 4} className={styles.accuracyDot}
        tabIndex={0} role="img"
        aria-label={t('{{period}}: {{accuracy}}% accuracy from {{answers}} answers', { period: periodLabel(entry.point), accuracy: entry.point.objectiveAccuracy, answers: entry.point.questions })}
        onMouseEnter={() => setActive(entry.index)} onMouseLeave={() => setActive(null)}
        onFocus={() => setActive(entry.index)} onBlur={() => setActive(null)} />)}
      {points.map((point, index) => index % every === 0 || index === points.length - 1 ? <text key={point.date} x={x(index)} y={224} textAnchor="middle" className={styles.axisLabel}>{point.label}</text> : null)}
    </svg>
    {selected?.hasObjectiveAccuracy && selected.objectiveAccuracy !== null && <div className={styles.chartTooltip} role="tooltip" style={activePercent === null ? undefined : { left: `${activePercent}%` }}>
      <strong>{periodLabel(selected)}</strong>
      <span>{t('{{accuracy}}% accuracy · {{answers}} answers', { accuracy: selected.objectiveAccuracy, answers: selected.questions })}</span>
    </div>}
    <figcaption className={styles.chartCaption}>{weekly ? t('Weeks without graded answers are left blank, not shown as 0%.') : t('Days without graded answers are left blank, not shown as 0%.')}</figcaption>
    <table className={styles.srOnly}><caption>{weekly ? t('Accuracy by week') : t('Accuracy by day')}</caption><thead><tr><th scope="col">{t('Date')}</th><th scope="col">{t('Accuracy')}</th><th scope="col">{t('Answers')}</th></tr></thead>
      <tbody>{observed.map(entry => <tr key={entry.point.date}><th scope="row">{entry.point.date}</th><td>{entry.point.objectiveAccuracy}%</td><td>{entry.point.questions}</td></tr>)}</tbody></table>
  </figure>;
}

export function ActivityChart({ points }: { points: PerformancePoint[] }) {
  const { t } = useTranslation();
  const locale = i18n.resolvedLanguage === 'vi' ? 'vi-VN' : 'en-US';
  const titleId = useId();
  const [active, setActive] = useState<number | null>(null);
  const weekly = points[0]?.granularity === 'week';
  const width = 640, height = 240, left = 46, right = 618, top = 18, bottom = 198;
  const total = points.reduce((sum, point) => sum + point.questions, 0);
  if (total === 0) return <div className={styles.chartEmpty}><strong>{t('No study activity during this period')}</strong><p>{t('Answer a few questions and your activity appears here.')}</p></div>;

  const max = Math.max(...points.map(point => point.questions));
  const step = (right - left) / Math.max(points.length, 1);
  const barWidth = Math.max(3, Math.min(22, step * 0.62));
  const every = points.length <= 7 ? 1 : points.length <= 30 ? 5 : 15;
  const selected = active === null ? null : points[active];
  const activePercent = active === null ? null : Math.min(82, Math.max(18, (left + step * active + step / 2) * 100 / width));

  return <figure className={styles.chartFigure}>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby={titleId} className={styles.chartSvg}>
      <title id={titleId}>{t('Questions answered each day in the selected period')}</title>
      {[0, .5, 1].map(ratio => {
        const tickY = bottom - ratio * (bottom - top);
        return <g key={ratio} className={styles.chartGrid}>
          <line x1={left} x2={right} y1={tickY} y2={tickY} />
          <text x={left - 10} y={tickY + 4} textAnchor="end">{Math.round(max * ratio).toLocaleString(locale)}</text>
        </g>;
      })}
      {points.map((point, index) => {
        const barHeight = point.questions / max * (bottom - top);
        const barX = left + step * index + step / 2;
        return <g key={point.date} tabIndex={0} role="img"
          aria-label={t('{{period}}: {{answers}} answers', { period: periodLabel(point), answers: point.questions })}
          onMouseEnter={() => setActive(index)} onMouseLeave={() => setActive(null)}
          onFocus={() => setActive(index)} onBlur={() => setActive(null)} className={styles.activityColumn}>
          <rect x={barX - step / 2} y={top} width={step} height={bottom - top} fill="transparent" />
          {point.questions > 0 && <rect x={barX - barWidth / 2} y={bottom - barHeight} width={barWidth} height={barHeight} rx={3} className={styles.activityBar} />}
          {index % every === 0 || index === points.length - 1 ? <text x={barX} y={224} textAnchor="middle" className={styles.axisLabel}>{point.label}</text> : null}
        </g>;
      })}
    </svg>
    {selected && <div className={styles.chartTooltip} role="tooltip" style={activePercent === null ? undefined : { left: `${activePercent}%` }}>
      <strong>{periodLabel(selected)}</strong>
      <span>{t('{{answers}} answers', { answers: selected.questions })}</span>
    </div>}
    <figcaption className={styles.chartCaption}>{weekly ? t('Questions you answered each week.') : t('Questions you answered on each day.')}</figcaption>
    <table className={styles.srOnly}><caption>{weekly ? t('Answers by week') : t('Answers by day')}</caption><thead><tr><th scope="col">{t('Date')}</th><th scope="col">{t('Answers')}</th></tr></thead>
      <tbody>{points.map(point => <tr key={point.date}><th scope="row">{point.date}</th><td>{point.questions}</td></tr>)}</tbody></table>
  </figure>;
}
