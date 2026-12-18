import { useCallback, useEffect, useState } from 'react';
import { useAppSelector } from '@/features/auth/store/hooks';
import { normalizeApiError } from '@/shared/api/apiError';
import type { NormalizedApiError } from '@/shared/api/apiError';
import { setLearningOwner } from '../utils/sessionPersistence';

/** Account-scoped identity. Switching account clears cached local sessions. */
export function useLearnOwner() {
  const owner = useAppSelector(s => `${s.auth.user?.id ?? ''}:${s.auth.token ?? ''}`);
  useEffect(() => { setLearningOwner(owner); }, [owner]);
  return owner;
}
export function useLearnResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  const owner = useLearnOwner();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ owner: string; load: typeof load; data: T | null; error: NormalizedApiError | null; loading: boolean }>({ owner, load, data: null, error: null, loading: true });
  useEffect(() => {
    const controller = new AbortController(); let active = true;
    setState({ owner, load, data: null, error: null, loading: true });
    load(controller.signal).then(data => { if (active) setState({ owner, load, data, error: null, loading: false }); })
      .catch((error: unknown) => { if (active) setState({ owner, load, data: null, error: normalizeApiError(error), loading: false }); });
    return () => { active = false; controller.abort(); };
  }, [owner, load, attempt]);
  const retry = useCallback(() => setAttempt(n => n + 1), []);
  return { ...(state.owner === owner && state.load === load ? state : { data: null, error: null, loading: true }), retry };
}
