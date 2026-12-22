/** Shared, defensive formatting for Learning Hub metadata. */
import i18n from '@/i18n';

const locale = () => (i18n.resolvedLanguage === 'vi' ? 'vi-VN' : 'en-US');

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(locale(), { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/** Established question-editor mapping: 1 Easy · 2 Medium · 3 Hard. */
const DIFFICULTY_LABELS: Record<number, string> = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };

export function difficultyLabel(value: number | string | null | undefined): string {
  const numeric = typeof value === 'string' ? Number(value) : value;
  if (typeof numeric !== 'number' || !Number.isFinite(numeric)) return i18n.t('Unspecified');
  return i18n.t(DIFFICULTY_LABELS[numeric] ?? 'Unspecified');
}

export function formatDay(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Server-provided due information, never a client-side schedule guess. */
export function dueLabel(nextReviewAt: string, isOverdue: boolean): string {
  if (!nextReviewAt) return i18n.t('Review time unavailable');
  const date = new Date(nextReviewAt);
  if (Number.isNaN(date.getTime())) return i18n.t('Review time unavailable');
  if (!isOverdue) return i18n.t('Due {{date}}', { date: formatDateTime(nextReviewAt) });
  const elapsedDays = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  return elapsedDays >= 1
    ? i18n.t('learn.overdueDays', { count: elapsedDays, date: formatDateTime(nextReviewAt) })
    : i18n.t('Overdue now (was due {{date}})', { date: formatDateTime(nextReviewAt) });
}

export function ratingLabel(rating: string | null | undefined): string {
  if (!rating) return i18n.t('Not rated');
  const label = rating.charAt(0) + rating.slice(1).toLowerCase();
  return i18n.t(label, { defaultValue: label });
}

export function percent(value: number | null | undefined): string {
  return typeof value === 'number' && Number.isFinite(value) ? `${Math.round(value * 100)}%` : '—';
}

export function durationLabel(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  return minutes > 0
    ? i18n.t('{{minutes}}m {{seconds}}s', { minutes, seconds: total % 60 })
    : i18n.t('{{seconds}}s', { seconds: total });
}
