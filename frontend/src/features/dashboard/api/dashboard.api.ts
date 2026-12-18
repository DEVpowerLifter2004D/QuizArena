import { httpClient } from '@/shared/api/httpClient';
import type { ConceptMastery, Diagnosis, LearningAnalytics, Page, PublicQuizSet, SrsStatistics, StudySessionSummary, WeakConcept } from '../types/dashboard.types';

interface PendingRequest { promise: Promise<unknown>; controller: AbortController }
let owner: string | null = null;
const pending = new Map<string, PendingRequest>();

/** Only in-flight requests are shared. No resolved user data is kept in a global cache. */
export function setDashboardOwner(next: string | null): void {
  if (next === owner) return;
  for (const request of pending.values()) request.controller.abort();
  pending.clear(); owner = next;
}

function read<T>(session: string, path: string, params?: Record<string, string | number>): Promise<T> {
  setDashboardOwner(session);
  const key = `${path}:${JSON.stringify(params ?? {})}`;
  const existing = pending.get(key);
  if (existing) return existing.promise as Promise<T>;
  const controller = new AbortController();
  const promise = httpClient.get<T>(path, { params, signal: controller.signal }).then(response => response.data)
    .finally(() => { if (pending.get(key)?.promise === promise) pending.delete(key); });
  pending.set(key, { promise, controller });
  return promise;
}

export const dashboardApi = {
  srs: (session: string) => read<SrsStatistics>(session, '/api/srs/statistics'),
  mastery: (session: string) => read<ConceptMastery[]>(session, '/api/Mastery'),
  analytics: (session: string) => read<LearningAnalytics>(session, '/api/analytics', { range: '7d', mode: 'ALL' }),
  weakConcepts: (session: string) => read<WeakConcept[]>(session, '/api/Recommendations/weak-concepts'),
  activeDiagnoses: (session: string) => read<Page<Diagnosis>>(session, '/api/misconceptions', { status: 'ACTIVE', page: 1, pageSize: 3 }),
  verifyingDiagnoses: (session: string) => read<Page<Diagnosis>>(session, '/api/misconceptions', { status: 'VERIFYING', page: 1, pageSize: 3 }),
  publicQuizzes: (session: string) => read<PublicQuizSet[]>(session, '/api/QuizSets/public'),
  studySessions: (session: string) => read<StudySessionSummary>(session, '/api/study-sessions/summary'),
};
