import type { Question } from '../types/learn.types';

/** The exact recommended-question snapshot the setup screen received. It is
 *  reused as the session's stable question set, so a reload never re-runs the
 *  recommendation service against a different corpus. */
export interface SmartPracticeDraft {
  questions: Question[];
  quizSetId: number | null;
  requested: number;
  createdAt: string;
  reasons: { questionId: number; reason: string; conceptName: string }[];
}

const memory = new Map<string, SmartPracticeDraft>();
const storageKey = (owner: string) => `quizarena.learn.sp.v1:${owner}`;

function isValid(value: unknown): value is SmartPracticeDraft {
  if (typeof value !== 'object' || value === null) return false;
  const draft = value as SmartPracticeDraft;
  if (!Array.isArray(draft.questions) || draft.questions.length === 0 || draft.questions.length > 1000) return false;
  if (draft.quizSetId !== null && (!Number.isSafeInteger(draft.quizSetId) || draft.quizSetId <= 0)) return false;
  if (!Array.isArray(draft.reasons)) return false;
  return new Set(draft.questions.map(question => question.id)).size === draft.questions.length;
}

export function saveSmartPracticeDraft(owner: string, draft: SmartPracticeDraft) {
  memory.set(owner, draft);
  try { sessionStorage.setItem(storageKey(owner), JSON.stringify(draft)); } catch { /* memory copy still serves this tab. */ }
}

/** Reads without consuming, so a refreshed session keeps the same questions. */
export function peekSmartPracticeDraft(owner: string): SmartPracticeDraft | null {
  const cached = memory.get(owner);
  if (cached) return cached;
  try {
    const raw = sessionStorage.getItem(storageKey(owner));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValid(parsed)) return null;
    memory.set(owner, parsed);
    return parsed;
  } catch { return null; }
}

export function clearSmartPracticeDraft(owner: string) {
  memory.delete(owner);
  try { sessionStorage.removeItem(storageKey(owner)); } catch { /* Nothing else to clear. */ }
}

export function smartPracticeReason(draft: SmartPracticeDraft | null, questionId: number): { reason: string; conceptName: string } | null {
  const entry = draft?.reasons.find(item => item.questionId === questionId);
  return entry ? { reason: entry.reason, conceptName: entry.conceptName } : null;
}
