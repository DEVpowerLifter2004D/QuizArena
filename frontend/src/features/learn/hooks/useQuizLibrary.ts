import { useCallback, useEffect, useRef, useState } from 'react';
import i18n from '@/i18n';
import { normalizeApiError } from '@/shared/api/apiError';
import { learnApi } from '../api/learn.api';
import type { QuizSet } from '../types/learn.types';
import { useLearnOwner } from './useLearnResource';
export function useQuizLibrary(mine: boolean) {
  const owner = useLearnOwner(); const key = `${owner}:${mine}`; const [generation, setGeneration] = useState(0);
  const [state, setState] = useState({ key, items: [] as QuizSet[], loading: true, error: '', hasMore: false });
  const next = useRef<(() => void) | null>(null);
  useEffect(() => {
    const controller = new AbortController(); let active = true; let busy = false; let cursor: number | null = null; let items: QuizSet[] = [];
    const page = async () => {
      if (busy || !active) return; busy = true;
      setState({ key, items, loading: true, error: '', hasMore: cursor !== null });
      try {
        const result = await learnApi.list(mine, cursor, controller.signal);
        if (!active) return;
        if (result.hasMore && (result.nextCursor === null || result.nextCursor === cursor)) throw new Error(i18n.t('The quiz list could not load further. Please retry.'));
        const ids = new Set(items.map(q => q.id)); items = [...items, ...result.items.filter(q => !ids.has(q.id))]; cursor = result.nextCursor;
        setState({ key, items, loading: false, error: '', hasMore: result.hasMore });
        next.current = result.hasMore ? () => { void page(); } : null;
      } catch (error: unknown) { if (active) { setState({ key, items, loading: false, error: normalizeApiError(error).message, hasMore: true }); next.current = () => { void page(); }; } }
      finally { busy = false; }
    };
    void page(); return () => { active = false; next.current = null; controller.abort(); };
  }, [key, mine, generation]);
  return { ...(state.key === key ? state : { key, items: [], loading: true, error: '', hasMore: false }),
    loadMore: useCallback(() => next.current?.(), []), refresh: useCallback(() => setGeneration(n => n + 1), []) };
}
