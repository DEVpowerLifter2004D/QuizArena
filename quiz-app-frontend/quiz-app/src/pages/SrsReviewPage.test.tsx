import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { learningApi } from '../api/learningApi';
import SrsReviewPage from './SrsReviewPage';

vi.mock('../components/layout/AppLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('../api/learningApi', () => ({ learningError: () => 'Lỗi kết nối', learningApi: { due: vi.fn(), statistics: vi.fn(), history: vi.fn(), review: vi.fn() } }));

beforeEach(() => {
  vi.clearAllMocks(); vi.stubGlobal('crypto', { randomUUID: () => 'fixed-review-key' });
  vi.mocked(learningApi.due).mockResolvedValue({ items: [{ questionId: 1, questionText: 'Câu ôn thật', nextReviewAt: '2026-12-13T00:00:00Z', interval: 1, easeFactor: 2.5, lapseCount: 0 }], page: 1, pageSize: 20, totalCount: 1, totalPages: 1 });
  vi.mocked(learningApi.statistics).mockResolvedValue({ totalDue: 1, totalReviewed: 0, totalReviewsToday: 0, objectiveAccuracy: null, totalMastered: null, masteryCriterion: 'NOT_DEFINED' });
  vi.mocked(learningApi.history).mockResolvedValue({ items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 });
});

it('reuses its failed request key/rating and displays the backend early-review result', async () => {
  vi.mocked(learningApi.review).mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({ questionId: 1, rating: 'GOOD', interval: 1, nextReviewAt: '2026-12-14T00:00:00Z', schedulingApplied: false, schedulingOutcome: 'EARLY_SUCCESS' });
  render(<SrsReviewPage />);
  fireEvent.click(await screen.findByRole('button', { name: /Câu ôn thật/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Nhớ được' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Gửi lại cùng lượt ôn' }));
  await waitFor(() => expect(learningApi.review).toHaveBeenCalledTimes(2));
  expect(vi.mocked(learningApi.review).mock.calls[0]).toEqual(vi.mocked(learningApi.review).mock.calls[1]);
  expect(await screen.findByText(/lịch chưa tăng/)).toBeInTheDocument();
});
