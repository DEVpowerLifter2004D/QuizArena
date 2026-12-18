import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeApiError } from '@/shared/api/apiError';
import { submitSession } from '../utils/sessionPersistence';
import { notifyDueReviewChanged } from './useDueReviewCount';
import type { FinishPayload, SessionResult } from '../types/learn.types';
export function useSessionFinalization(owner: string, payload: FinishPayload | null, result: SessionResult | null, accept: (result: SessionResult) => void) {
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>(result ? 'saved' : 'idle'); const [error, setError] = useState(''); const alive = useRef(false); const busy = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const save = useCallback(async () => {
    if (!payload || result || busy.current) return; busy.current = true; setStatus('saving'); setError('');
    try { const receipt = await submitSession(owner, payload); if (alive.current) { accept(receipt); setStatus('saved'); notifyDueReviewChanged(); } }
    catch (e: unknown) { if (alive.current) { setError(normalizeApiError(e).message); setStatus('error'); } }
    finally { busy.current = false; }
  }, [owner, payload, result, accept]);
  useEffect(() => { if (payload && !result) void save(); }, [payload, result, save]);
  return { status: result ? 'saved' as const : status, error, retry: save };
}
