import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PerformancePoint } from '../types/dashboard.types';
import { DashboardEmptyState } from './DashboardStates';
import styles from '../styles/Dashboard.module.css';

export function LearningJourneyChart({ points }: { points: PerformancePoint[] }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage === 'vi' ? 'vi-VN' : 'en-US';
  const [hovered, setHovered] = useState<number | null>(null);
  const titleId = useId(); const descriptionId = useId(); const tooltipId = useId();
  const total = points.reduce((sum, point) => sum + point.questions, 0);
  if (points.length === 0 || total === 0) return <DashboardEmptyState title={t('A fresh page for this week.')} description={t('No graded answers in the last seven days. Answer a few questions and your chart starts here.')} />;
  const max = Math.max(...points.map(point => point.questions));
  const ceiling = Math.max(4, Math.ceil(max / 4) * 4);
  const peak = points.findIndex(point => point.questions === max);
  const left = 34, right = 350, top = 20, bottom = 152;
  const step = (right - left) / points.length;
  const selected = hovered === null ? null : points[hovered];
  return <figure className={styles.journeyFigure}>
    <svg viewBox="0 0 360 190" role="img" aria-labelledby={`${titleId} ${descriptionId}`} className={styles.journeySvg}>
      <title id={titleId}>{t('Graded answers over the last seven days')}</title>
      <desc id={descriptionId}>{t('{{total}} graded answers in this period. Coral marks your best day. Exact daily values are in the table below.', { total })}</desc>
      {[0, 1, 2, 3, 4].map(tick => { const y = bottom - tick * (bottom - top) / 4; return <g key={tick} className={styles.chartGrid}>
        <line x1={left} x2={right} y1={y} y2={y} /><text x={left - 9} y={y + 4} textAnchor="end">{new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(Math.round(ceiling * tick / 4))}</text>
      </g>; })}
      {points.map((point, index) => {
        const height = point.questions / ceiling * (bottom - top);
        const x = left + step * index + step / 2;
        const day = new Date(`${point.date}T12:00:00Z`).toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' });
        const label = t('{{date}}: {{answers}} graded answers', { date: point.date, answers: point.questions });
        return <g key={point.date} tabIndex={0} role="img" aria-label={label}
          aria-describedby={hovered === index ? tooltipId : undefined} className={styles.chartColumn}
          onFocus={() => setHovered(index)} onBlur={() => setHovered(null)} onMouseEnter={() => setHovered(index)} onMouseLeave={() => setHovered(null)} onPointerDown={() => setHovered(index)}>
          <title>{label}</title>
          <rect x={x - step * .4} y={top} width={step * .8} height={bottom - top} fill="transparent" />
          <rect x={x - 11} y={bottom - height} width={22} height={height} rx={height > 4 ? 4 : 0} fill={index === peak ? 'var(--co)' : 'var(--vi)'} />
          <text x={x} y={174} textAnchor="middle">{day}</text>
        </g>;
      })}
    </svg>
    {selected && <div id={tooltipId} role="tooltip" className={styles.chartTooltip}>{selected.date} · {t('{{answers}} graded answers', { answers: selected.questions.toLocaleString(locale) })}</div>}
    <figcaption className={styles.chartCaption}><span><i aria-hidden="true" />{t('Daily answers')}</span><span><i aria-hidden="true" />{t('Peak day')}</span></figcaption>
    <table className={styles.srOnly}><caption>{t('Daily graded answers, last 7 days')}</caption><thead><tr><th scope="col">{t('Date')}</th><th scope="col">{t('Graded answers')}</th></tr></thead>
      <tbody>{points.map(point => <tr key={point.date}><th scope="row">{point.date}</th><td>{point.questions}</td></tr>)}</tbody></table>
  </figure>;
}
