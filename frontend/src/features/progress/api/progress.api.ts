import { httpClient } from '@/shared/api/httpClient';
import type { LearningAnalytics, MasteryRow, ProgressMode, ProgressRange } from '../types/progress.types';

export const progressApi = {
  analytics: async (range: ProgressRange, mode: ProgressMode, signal?: AbortSignal) =>
    (await httpClient.get<LearningAnalytics>('/api/analytics', { params: { range, mode }, signal })).data,
  mastery: async (signal?: AbortSignal) =>
    (await httpClient.get<MasteryRow[]>('/api/Mastery', { signal })).data,
};
