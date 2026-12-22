import i18n from '@/i18n';
import { httpClient } from '@/shared/api/httpClient';
import type { FinishPayload, SessionResult, SessionSnapshot } from '../types/learn.types';
import { questionIssue } from '../components/questions/QuestionRenderer';
let currentOwner: string | null = null;
const memory = new Map<string, SessionSnapshot>();
const pending = new Map<string, { promise: Promise<SessionResult>; controller: AbortController }>();
export function setLearningOwner(owner: string | null) {
  if (owner === currentOwner) return;
  currentOwner = owner; memory.clear(); for (const entry of pending.values()) entry.controller.abort(); pending.clear();
}
/** Stable client key for one logical attempt. `crypto.randomUUID` needs a secure
    context, so a random RFC-4122 v4 fallback keeps LAN testing on plain HTTP working. */
export function newClientKey(): string {
  const source = globalThis.crypto;
  if (source && typeof source.randomUUID === 'function') return source.randomUUID();
  const bytes = new Uint8Array(16);
  if (source && typeof source.getRandomValues === 'function') source.getRandomValues(bytes);
  else for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0'));
  return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10, 16).join('')}`;
}
export const sessionStorageKey = (userId: number, quizId: number, mode: string) => `quizarena.learn.v1:${userId}:${quizId}:${mode}`;
export function readSession(key: string, userId: number, quizId: number | null, mode: string): SessionSnapshot | null {
  const cached = memory.get(key); if (cached) return cached;
  try {
    const raw = sessionStorage.getItem(key); if (!raw) return null; const s = JSON.parse(raw) as SessionSnapshot;
    if (s.version !== 1 || s.ownerId !== userId || s.quizSetId !== quizId || s.mode !== mode || !/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(s.clientKey) || !Number.isFinite(Date.parse(s.startedAt)) || !['active', 'round', 'completed'].includes(s.phase)) return null;
    if (!Array.isArray(s.questions) || s.questions.length === 0 || s.questions.length > 1000 || s.questions.some(q => questionIssue(q)) || new Set(s.questions.map(q => q.id)).size !== s.questions.length) return null;
    const ids = new Set(s.questions.map(q => q.id));
    if (!Array.isArray(s.queue) || !s.queue.length || s.queue.some(id => !ids.has(id)) || !Number.isInteger(s.position) || s.position < 0 || s.position >= s.queue.length || !Array.isArray(s.attempts) || !Array.isArray(s.mastered) || !Array.isArray(s.marked) || !Array.isArray(s.answerOrder) || !s.selections || !s.times || s.attempts.length > 1000) return null;
    const counts = new Map<number, number>();
    if (s.attempts.some((a, i) => { const n = (counts.get(a.questionId) ?? 0) + 1; counts.set(a.questionId, n); return !ids.has(a.questionId) || a.attemptNo !== n || a.sequence !== i + 1; })) return null;
    if (s.frozen && (s.phase !== 'completed' || s.frozen.clientKey !== s.clientKey || s.frozen.quizSetId !== quizId || s.frozen.mode !== mode || s.frozen.startedAt !== s.startedAt || JSON.stringify(s.frozen.answers) !== JSON.stringify(s.attempts))) return null;
    if (s.phase === 'completed' && !s.frozen || s.result && (s.result.clientKey !== s.clientKey || s.result.mode !== mode)) return null;
    memory.set(key, s); return s;
  } catch { return null; }
}
export function writeSession(key: string, value: SessionSnapshot): boolean { memory.set(key, value); try { sessionStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } }
export function removeSession(key: string) { memory.delete(key); try { sessionStorage.removeItem(key); } catch { /* The caller still discards its in-memory state. */ } }
export function submitSession(owner: string, payload: FinishPayload): Promise<SessionResult> {
  const key = `${owner}:${payload.clientKey}`; const existing = pending.get(key); if (existing) return existing.promise;
  const controller = new AbortController();
  const promise = httpClient.post<SessionResult>('/api/study-sessions/finish', payload, { signal: controller.signal }).then(r => {
    if (r.data.clientKey !== payload.clientKey || r.data.mode !== payload.mode || !Number.isSafeInteger(r.data.sessionId) || r.data.sessionId <= 0) throw new Error(i18n.t('Unrecognized session receipt'));
    return r.data;
  }).finally(() => { if (pending.get(key)?.promise === promise) pending.delete(key); });
  pending.set(key, { promise, controller }); return promise;
}
export function freezePayload(payload: FinishPayload): FinishPayload {
  const copy: FinishPayload = JSON.parse(JSON.stringify(payload));
  for (const answer of copy.answers) { if (answer.chosenOptionKeys) Object.freeze(answer.chosenOptionKeys); Object.freeze(answer); }
  Object.freeze(copy.answers); return Object.freeze(copy);
}
