import { httpClient } from '@/shared/api/httpClient';
import type { Category, CursorPage, Question, QuestionInput, QuizInput, QuizSet, QuizSetDetail } from '../types/learn.types';
export const learnApi = {
  categories: async (signal?: AbortSignal) => (await httpClient.get<Category[]>('/api/Questions/categories', { signal })).data,
  list: async (mine: boolean, cursor: number | null, signal?: AbortSignal) => (await httpClient.get<CursorPage<QuizSet>>(`/api/QuizSets/${mine ? 'my' : 'public'}/cursor`, { params: { cursor: cursor ?? undefined, limit: 20 }, signal })).data,
  my: async (signal?: AbortSignal) => (await httpClient.get<QuizSet[]>('/api/QuizSets/my', { signal })).data,
  detail: async (id: number, signal?: AbortSignal) => (await httpClient.get<QuizSetDetail>(`/api/QuizSets/${id}`, { signal })).data,
  practice: async (id: number, signal?: AbortSignal) => (await httpClient.get<Question[]>(`/api/QuizSets/${id}/practice`, { signal })).data,
  create: async (input: QuizInput) => (await httpClient.post<QuizSet>('/api/QuizSets', { ...input, isAIGenerated: false })).data,
  update: async (id: number, input: QuizInput) => (await httpClient.patch<QuizSet>(`/api/QuizSets/${id}`, input)).data,
  deleteQuiz: async (id: number) => { await httpClient.delete(`/api/QuizSets/${id}`); },
  addQuestion: async (id: number, input: QuestionInput) => (await httpClient.post<Question>(`/api/QuizSets/${id}/questions`, input)).data,
  updateQuestion: async (id: number, input: QuestionInput) => (await httpClient.put<Question>(`/api/Questions/${id}`, input)).data,
  deleteQuestion: async (id: number) => { await httpClient.delete(`/api/Questions/${id}`); },
  // Let the browser set the multipart boundary: a manual Content-Type header
  // without a boundary makes some servers reject the upload. `purpose` selects the
  // server-controlled Cloudinary folder; the client can never choose a destination.
  uploadQuestionImage: async (file: File, purpose: 'question' | 'option' = 'question') => {
    const body = new FormData();
    body.append('file', file);
    body.append('purpose', purpose);
    return (await httpClient.post<{ url: string }>('/api/Questions/images', body)).data.url;
  },
};
