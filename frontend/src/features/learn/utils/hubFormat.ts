/** Shared, defensive formatting for Learning Hub metadata. */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/** Established question-editor mapping: 1 Easy · 2 Medium · 3 Hard. */
const DIFFICULTY_LABELS: Record<number, string> = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };

export function difficultyLabel(value: number | string | null | undefined): string {
  const numeric = typeof value === 'string' ? Number(value) : value;
  if (typeof numeric !== 'number' || !Number.isFinite(numeric)) return 'Unspecified';
  return DIFFICULTY_LABELS[numeric] ?? 'Unspecified';
}

export function formatDay(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
}

/** Server-provided due information, never a client-side schedule guess. */
export function dueLabel(nextReviewAt: string, isOverdue: boolean): string {
  if (!nextReviewAt) return 'Review time unavailable';
  const date = new Date(nextReviewAt);
  if (Number.isNaN(date.getTime())) return 'Review time unavailable';
  if (!isOverdue) return `Due ${formatDateTime(nextReviewAt)}`;
  const elapsedDays = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  return elapsedDays >= 1
    ? `Overdue by ${elapsedDays} day${elapsedDays === 1 ? '' : 's'} (due ${formatDateTime(nextReviewAt)})`
    : `Overdue now (was due ${formatDateTime(nextReviewAt)})`;
}

export function ratingLabel(rating: string | null | undefined): string {
  if (!rating) return 'Not rated';
  return rating.charAt(0) + rating.slice(1).toLowerCase();
}

export function percent(value: number | null | undefined): string {
  return typeof value === 'number' && Number.isFinite(value) ? `${Math.round(value * 100)}%` : '—';
}

export function durationLabel(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  return minutes > 0 ? `${minutes}m ${total % 60}s` : `${total}s`;
}
