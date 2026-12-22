import i18n from '@/i18n';
import type { BattleQuestion, QuestionType } from '../types/battle.types';
import type { Question } from '@/features/learn/types/learn.types';

export function normalizeRoomCode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export function initials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts.slice(0, 2).map(part => part[0]).join('').toUpperCase();
}

export function localeCode(): string {
  return i18n.resolvedLanguage?.startsWith('vi') ? 'vi-VN' : 'en-US';
}

export function clockLabel(remainingMs: number): string {
  const total = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export function accuracyLabel(rate: number): string {
  if (!Number.isFinite(rate)) return '—';
  return `${Math.round(Math.max(0, Math.min(1, rate)) * 100)}%`;
}

export function placementLabel(rank: number, total: number): string {
  if (!rank) return '—';
  if (total === 1) return i18n.t('Solo finish');
  const suffix = rank === 1 ? 'st' : rank === 2 ? 'nd' : rank === 3 ? 'rd' : 'th';
  return i18n.t('battle.placement', { placement: `${rank}${suffix}`, rank, total });
}

export function timeLabel(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString(localeCode(), { hour: 'numeric', minute: '2-digit' });
}

export function chatTime(value: string): string {
  return timeLabel(value);
}

export function approvedCount(detail: { questions: Array<{ isApproved: boolean }> } | null): number {
  return detail ? detail.questions.filter(question => question.isApproved).length : 0;
}

/** Consistent quiz label for lobby, browser, play, results and review.
 *  An id without a loaded title is still a real quiz, never "unavailable". */
export function quizLabel(quizSetId: number | null | undefined, quizSetTitle: string | null | undefined): string {
  if (quizSetTitle?.trim()) return quizSetTitle;
  if (quizSetId && quizSetId > 0) return i18n.t('battle.quizNumber', { id: quizSetId });
  return i18n.t('Quiz unavailable');
}

export function roomStatusLabel(status: string): string {
  if (status === 'Waiting') return i18n.t('Waiting');
  if (status === 'Playing') return i18n.t('Playing');
  if (status === 'Finished') return i18n.t('Finished');
  if (status === 'Aborted') return i18n.t('Interrupted');
  return status;
}

export function connectionStatusLabel(status: string): string {
  if (status === 'Online') return i18n.t('Online');
  if (status === 'Reconnecting') return i18n.t('Reconnecting');
  if (status === 'Offline') return i18n.t('Offline');
  return status;
}

export function answerStatusLabel(status: string): string {
  if (status === 'Answered') return i18n.t('Answered');
  if (status === 'Unanswered') return i18n.t('Unanswered');
  if (status === 'Timeout') return i18n.t('Timed out');
  return status;
}

/** Adapt an authoritative battle question to the shared renderer contract. */
export function toLearnQuestion(question: BattleQuestion, correctKeys: readonly string[] | null, hiddenKeys: readonly string[] = []): Question {
  const hidden = new Set(hiddenKeys);
  return {
    id: question.id,
    userId: 0,
    quizSetId: null,
    categoryId: null,
    questionText: question.questionText,
    imageUrl: question.imageUrl,
    explanationText: null,
    questionType: question.questionType as QuestionType,
    difficulty: question.difficulty,
    isApproved: true,
    options: question.options
      .filter(option => !hidden.has(option.key))
      .map(option => ({
        id: option.id,
        questionId: question.id,
        key: option.key,
        text: option.text,
        imageUrl: option.imageUrl ?? null,
        isCorrect: correctKeys ? correctKeys.includes(option.key) : false,
        displayOrder: option.displayOrder,
      })),
  };
}

export function sameKeys(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const left = [...a].map(key => key.toUpperCase()).sort();
  const right = [...b].map(key => key.toUpperCase()).sort();
  return left.every((key, index) => key === right[index]);
}
