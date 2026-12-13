import axios from 'axios';
import axiosClient from './axiosClient';

export type Rating = 'AGAIN' | 'HARD' | 'GOOD' | 'EASY';
export interface Page<T> { items: T[]; page: number; pageSize: number; totalCount: number; totalPages: number }
export interface DueReview { questionId: number; questionText: string; nextReviewAt: string; interval: number; easeFactor: number; lapseCount: number }
export interface ReviewData { questionId: number; rating: Rating; nextReviewAt: string; interval: number; schedulingApplied: boolean; schedulingOutcome: string }
export interface ReviewHistory { questionId: number; questionText: string; rating: Rating | null; isCorrect: boolean | null; reviewedAt: string; schedulingOutcome: string | null }
export interface SrsStatistics { totalDue: number; totalReviewed: number; totalReviewsToday: number; objectiveAccuracy: number | null; totalMastered: null; masteryCriterion: 'NOT_DEFINED' }
export interface Mastery { conceptId: number; conceptName: string; masteryScore: number | null; seenCount: number; correctCount: number; wrongCount: number; lastSeenAt: string | null; lastCorrectAt: string | null; lastWrongAt: string | null }
export type DiagnosisStatus = 'PENDING' | 'ACTIVE' | 'VERIFYING' | 'RESOLVED';
export interface Diagnosis { id: number; conceptId: number; conceptName: string; status: DiagnosisStatus; updatedAt: string }
export interface DiagnosisDetail extends Diagnosis { currentCycle: { cycleNumber: number; status: string; endedAt: string | null } | null;
  evidenceSummary: { distinctSupportingQuestions: number; distinctRecoveryQuestions: number; supportingCount: number; recoveryCount: number } }
export interface Evidence { id: number; questionId: number; questionText: string; type: 'SUPPORTING' | 'RECOVERY'; reason: string; cycleNumber: number; detectedAt: string }
export interface Transition { id: number; fromState: DiagnosisStatus; toState: DiagnosisStatus; reason: string; cycleNumber: number; createdAt: string }

export function learningError(error: unknown): string {
  if (!axios.isAxiosError(error)) return 'Không thể hoàn tất yêu cầu.';
  const status = error.response?.status;
  if (!status) return 'Lỗi kết nối. Bạn có thể thử lại với yêu cầu đã giữ nguyên.';
  if (status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  if (status === 403) return 'Bạn không có quyền thực hiện thao tác này.';
  if (status === 404) return 'Dữ liệu không còn khả dụng.';
  if (status === 409) return 'Dữ liệu đã thay đổi hoặc mã yêu cầu đã được dùng với nội dung khác. Hãy tải lại để kiểm tra.';
  if (status === 400 || status === 422) return 'Nội dung gửi chưa hợp lệ. Vui lòng kiểm tra lại.';
  return 'Không thể lưu dữ liệu lúc này. Vui lòng thử lại.';
}

export const learningApi = {
  due: async (page = 1) => (await axiosClient.get<Page<DueReview>>('/api/srs/due', { params: { page, pageSize: 20 } })).data,
  statistics: async () => (await axiosClient.get<SrsStatistics>('/api/srs/statistics')).data,
  history: async (page = 1) => (await axiosClient.get<Page<ReviewHistory>>('/api/srs/history', { params: { page, pageSize: 20 } })).data,
  review: async (questionId: number, rating: Rating, key: string) =>
    (await axiosClient.post<{ success: boolean; data: ReviewData }>('/api/srs/review', { questionId, rating }, { headers: { 'Idempotency-Key': key } })).data.data,
  mastery: async () => (await axiosClient.get<Mastery[]>('/api/Mastery')).data,
  diagnoses: async (page = 1, status?: DiagnosisStatus) => (await axiosClient.get<Page<Diagnosis>>('/api/misconceptions', { params: { page, pageSize: 20, status } })).data,
  diagnosis: async (id: number) => (await axiosClient.get<DiagnosisDetail>(`/api/misconceptions/${id}`)).data,
  evidence: async (id: number, page = 1) => (await axiosClient.get<Page<Evidence>>(`/api/misconceptions/${id}/evidence`, { params: { page, pageSize: 20 } })).data,
  transitions: async (id: number, page = 1) => (await axiosClient.get<Page<Transition>>(`/api/misconceptions/${id}/transitions`, { params: { page, pageSize: 20 } })).data,
};
