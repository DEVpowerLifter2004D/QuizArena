import i18n from '@/i18n';
import type { LearningMode } from '../types/learn.types';

export const learnRoutes = {
  library: '/learn', create: '/learn/create',
  review: '/learn/review', reviewSession: '/learn/review/session',
  smartPractice: '/learn/smart-practice', smartPracticeSession: '/learn/smart-practice/session',
  misconceptions: '/learn/misconceptions', misconception: (id: number) => `/learn/misconceptions/${id}`,
  details: (id: number) => `/learn/${id}`,
  edit: (id: number) => `/learn/${id}/edit`,
  session: (id: number, mode: LearningMode) => `/learn/${id}/${mode === 'FLASHCARD' ? 'flashcards' : mode === 'TEST' ? 'test' : mode === 'EXAM' ? 'exam' : 'study'}`,
};
/** Focused sessions hide the workspace header and dock. */
export const isFocusedLearningPath = (path: string) =>
  /^\/learn\/(\d+\/(study|flashcards|test|exam)|review\/session|smart-practice\/session)\/?$/.test(path);
const MODE_LABELS: Record<LearningMode, string> = {
  LEARN: 'Learn', FLASHCARD: 'Flashcards', TEST: 'Test', EXAM: 'Exam', SMART_PRACTICE: 'Smart Practice',
};
export function modeLabel(mode: LearningMode): string { return i18n.t(MODE_LABELS[mode]); }
export function parseQuizId(value: string | undefined): number | null { const n = Number(value); return /^\d+$/.test(value ?? '') && Number.isSafeInteger(n) && n > 0 ? n : null; }
export function parsePositiveId(value: string | undefined): number | null { return parseQuizId(value); }
export function modeDuration(mode: LearningMode, count: number): number | null { return mode === 'TEST' ? Math.min(Math.max(count * 60, 300), 1800) : mode === 'EXAM' ? Math.min(Math.max(count * 90, 600), 5400) : null; }
export function clock(seconds: number): string { const s = Math.max(0, Math.floor(seconds)); return `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`; }
