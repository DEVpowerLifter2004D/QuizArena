import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { persistStudySession } from '../api/studySessionApi';
import { useLearningSession } from './useLearningSession';

vi.mock('react-redux', () => ({ useSelector: () => 1 }));
vi.mock('../api/studySessionApi', () => ({ persistStudySession: vi.fn(), newStudyClientKey: () => crypto.randomUUID() }));

describe('learning persistence source contracts', () => {
  beforeEach(() => {
    vi.clearAllMocks(); sessionStorage.clear();
    let n = 0;
    vi.stubGlobal('crypto', { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` });
  });

  it('freezes the full sequence/selection and shares an in-flight submission', async () => {
    let release!: () => void;
    vi.mocked(persistStudySession).mockReturnValueOnce(new Promise<void>(resolve => { release = resolve; }));
    const { result } = renderHook(() => useLearningSession('LEARN', 12));
    const keys = ['A', 'C'];
    act(() => {
      result.current.record({ questionId: 4, chosenOptionKey: 'A', chosenOptionKeys: keys, timeSpentSeconds: null });
      result.current.record({ questionId: 2, chosenOptionKey: 'B', chosenOptionKeys: ['B'], timeSpentSeconds: null });
      result.current.record({ questionId: 4, chosenOptionKey: 'A', chosenOptionKeys: ['A'], timeSpentSeconds: null });
    });
    let first!: Promise<boolean>; let second!: Promise<boolean>;
    act(() => { first = result.current.finish(); second = result.current.finish(); });
    keys.push('D');
    expect(first).toBe(second); expect(persistStudySession).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('saving');
    const payload = vi.mocked(persistStudySession).mock.calls[0][0];
    expect(payload.answers.map(a => [a.questionId, a.attemptNo, a.sequence])).toEqual([[4,1,1],[2,1,2],[4,2,3]]);
    expect(payload.answers[0].chosenOptionKeys).toEqual(['A','C']);
    await act(async () => { release(); await first; });
    expect(result.current.status).toBe('saved');
  });

  it('retains the payload/key on failure and does not navigate or invent saved state', async () => {
    vi.mocked(persistStudySession).mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(undefined);
    const { result } = renderHook(() => useLearningSession('SMART_PRACTICE', 12));
    act(() => result.current.record({ questionId: 1, chosenOptionKey: 'B', timeSpentSeconds: null }));
    const navigate = vi.fn();
    await act(async () => { await result.current.leave(navigate); });
    expect(navigate).not.toHaveBeenCalled(); expect(result.current.status).toBe('error');
    const original = vi.mocked(persistStudySession).mock.calls[0][0];
    await act(async () => { await result.current.leave(navigate); });
    expect(vi.mocked(persistStudySession).mock.calls[1][0]).toEqual(original);
    expect(navigate).toHaveBeenCalledTimes(1); expect(result.current.status).toBe('saved');
  });

  it('recovers an unconfirmed finalized session after remount and then allows a new logical session', async () => {
    vi.mocked(persistStudySession).mockRejectedValueOnce(new Error('network')).mockResolvedValue(undefined);
    const first = renderHook(() => useLearningSession('FLASHCARD', 12));
    act(() => first.result.current.record({ questionId: 1, chosenOptionKey: null, timeSpentSeconds: null, outcome: 'SELF_NOT_MASTERED' }));
    await act(async () => { await first.result.current.finish(); });
    const original = vi.mocked(persistStudySession).mock.calls[0][0]; first.unmount();
    const second = renderHook(() => useLearningSession('FLASHCARD', 12));
    expect(second.result.current.status).toBe('error'); expect(second.result.current.isFinalized).toBe(true);
    await act(async () => { await second.result.current.finish(); });
    expect(vi.mocked(persistStudySession).mock.calls[1][0]).toEqual(original);
    expect(second.result.current.isFinalized).toBe(false);
    act(() => second.result.current.record({ questionId: 1, chosenOptionKey: null, timeSpentSeconds: null, outcome: 'SELF_MASTERED' }));
    expect(second.result.current.status).toBe('idle');
    await act(async () => { await second.result.current.finish(); });
    expect(vi.mocked(persistStudySession).mock.calls[2][0].clientKey).not.toBe(original.clientKey);
  });
});
