import { httpClient } from '@/shared/api/httpClient';
import type { Question } from '../types/learn.types';
import type {
  Misconception, MisconceptionDetail, MisconceptionEvidence, MisconceptionTransition,
  Paged, RecommendedQuestion, SrsDueReview, SrsHistoryItem, SrsRating, SrsReviewResponse, SrsStatistics, WeakConcept,
} from '../types/hub.types';

/** Only endpoints that exist in the current backend. No derived or invented paths. */
export const hubApi = {
  srsStatistics: async (signal?: AbortSignal) =>
    (await httpClient.get<SrsStatistics>('/api/srs/statistics', { signal })).data,
  srsDue: async (page: number, pageSize: number, signal?: AbortSignal) =>
    (await httpClient.get<Paged<SrsDueReview>>('/api/srs/due', { params: { page, pageSize }, signal })).data,
  srsHistory: async (page: number, pageSize: number, rating: SrsRating | null, signal?: AbortSignal) =>
    (await httpClient.get<Paged<SrsHistoryItem>>('/api/srs/history', { params: { page, pageSize, rating: rating ?? undefined }, signal })).data,
  /** Owner-scoped, approved-only full question content for answer reveal. */
  srsQuestion: async (questionId: number, signal?: AbortSignal) =>
    (await httpClient.get<Question>(`/api/srs/due/${questionId}/question`, { signal })).data,
  srsReview: async (questionId: number, rating: SrsRating, idempotencyKey: string, signal?: AbortSignal) =>
    (await httpClient.post<SrsReviewResponse>('/api/srs/review', { questionId, rating }, {
      headers: { 'Idempotency-Key': idempotencyKey }, signal,
    })).data,
  weakConcepts: async (signal?: AbortSignal) =>
    (await httpClient.get<WeakConcept[]>('/api/Recommendations/weak-concepts', { signal })).data,
  recommendedQuestions: async (count: number, quizSetId: number | null, signal?: AbortSignal) =>
    (await httpClient.get<RecommendedQuestion[]>('/api/Recommendations/questions', {
      params: { count, ...(quizSetId === null ? {} : { quizSetId }) }, signal,
    })).data,
  misconceptions: async (status: string | null, page: number, pageSize: number, signal?: AbortSignal) =>
    (await httpClient.get<Paged<Misconception>>('/api/misconceptions', {
      params: { page, pageSize, ...(status === null ? {} : { status }) }, signal,
    })).data,
  misconception: async (id: number, signal?: AbortSignal) =>
    (await httpClient.get<MisconceptionDetail>(`/api/misconceptions/${id}`, { signal })).data,
  misconceptionEvidence: async (id: number, page: number, pageSize: number, signal?: AbortSignal) =>
    (await httpClient.get<Paged<MisconceptionEvidence>>(`/api/misconceptions/${id}/evidence`, {
      params: { page, pageSize }, signal,
    })).data,
  misconceptionTransitions: async (id: number, page: number, pageSize: number, signal?: AbortSignal) =>
    (await httpClient.get<Paged<MisconceptionTransition>>(`/api/misconceptions/${id}/transitions`, {
      params: { page, pageSize }, signal,
    })).data,
};
