import { httpClient } from '@/shared/api/httpClient';
import type { GameHistory, SrsSummary, StudySummary, UserProfile } from '../types/profile.types';

/** Verified routes in QuizArena/Controllers/UserController.cs */
export const profileApi = {
  me: async (signal?: AbortSignal) =>
    (await httpClient.get<UserProfile>('/User/me/profile', { signal })).data,
  history: async (page: number, size: number, signal?: AbortSignal) =>
    (await httpClient.get<GameHistory[]>('/User/me/history', { params: { page, size }, signal })).data,
  update: async (username: string) =>
    (await httpClient.patch<UserProfile>('/User/me/profile', { username })).data,
  changePassword: async (payload: { currentPassword: string; newPassword: string; confirmNewPassword: string }) =>
    (await httpClient.post<{ message: string }>('/User/me/change-password', payload)).data,
  uploadAvatar: async (file: File) => {
    const body = new FormData();
    body.append('file', file);
    return (await httpClient.post<UserProfile>('/User/me/avatar', body)).data;
  },
  removeAvatar: async () => (await httpClient.delete<UserProfile>('/User/me/avatar')).data,
  studySummary: async (signal?: AbortSignal) =>
    (await httpClient.get<StudySummary>('/api/study-sessions/summary', { signal })).data,
  srsSummary: async (signal?: AbortSignal) =>
    (await httpClient.get<SrsSummary>('/api/srs/statistics', { signal })).data,
  mastery: async (signal?: AbortSignal) =>
    (await httpClient.get<Array<{ masteryScore: number | null }>>('/api/Mastery', { signal })).data,
};
