import type { SrsRating } from '../types/hub.types';

/** One logical SRS review whose response was never acknowledged. The key and
 *  payload are frozen: a retry must reuse them so the backend replay stays
 *  idempotent, even when the review was already committed. */
export interface PendingReview {
  questionId: number;
  rating: SrsRating;
  key: string;
  createdAt: string;
  lastError: string;
}

const memory = new Map<string, PendingReview[]>();
const storageKey = (owner: string) => `quizarena.learn.review.pending.v1:${owner}`;
const RATINGS: readonly string[] = ['AGAIN', 'HARD', 'GOOD', 'EASY'];

function isPending(value: unknown): value is PendingReview {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as PendingReview;
  return Number.isSafeInteger(entry.questionId) && entry.questionId > 0
    && typeof entry.rating === 'string' && RATINGS.includes(entry.rating)
    && typeof entry.key === 'string' && entry.key.length > 0 && entry.key.length <= 200
    && typeof entry.createdAt === 'string';
}

function write(owner: string, list: PendingReview[]) {
  const bounded = list.slice(-100);
  memory.set(owner, bounded);
  try { sessionStorage.setItem(storageKey(owner), JSON.stringify(bounded)); } catch { /* memory copy is enough for this tab. */ }
}

export function readPendingReviews(owner: string): PendingReview[] {
  const cached = memory.get(owner);
  if (cached) return cached;
  try {
    const raw = sessionStorage.getItem(storageKey(owner));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<number>();
    const list = parsed.filter(isPending).filter(entry => { if (seen.has(entry.questionId)) return false; seen.add(entry.questionId); return true; });
    memory.set(owner, list);
    return list;
  } catch { return []; }
}

export function upsertPendingReview(owner: string, entry: PendingReview) {
  write(owner, [...readPendingReviews(owner).filter(item => item.questionId !== entry.questionId), entry]);
}

export function removePendingReview(owner: string, questionId: number) {
  write(owner, readPendingReviews(owner).filter(item => item.questionId !== questionId));
}
