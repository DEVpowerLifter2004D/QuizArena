import { useCallback, useEffect, useRef } from 'react';
import { useResource } from '@/shared/hooks/useResource';
import { battleApi } from '../api/battle.api';

/**
 * Authoritative active Room Battle participation for the signed-in account.
 *
 * - `loading`      → outcome unknown, callers must not assume the user is free.
 * - `success`      → `data.hasActiveRoom` distinguishes waiting room vs live match.
 * - `error`        → outcome unknown; callers keep Create/Join locked and retry.
 *
 * Refreshes on pageshow (bfcache/Back-Forward), tab focus and visibility with a
 * bounded 5s dedupe, so a restored stale page reconciles without polling.
 */
export function useActiveRoom() {
  const load = useCallback((signal: AbortSignal) => battleApi.activeRoom(signal), []);
  const { resource, retry } = useResource('battle-active-room', load);

  const retryRef = useRef(retry);
  retryRef.current = retry;

  useEffect(() => {
    let last = 0;
    const refresh = () => {
      const now = Date.now();
      if (now - last < 5000) return;
      last = now;
      retryRef.current();
    };
    const onVisibility = () => { if (document.visibilityState === 'visible') refresh(); };
    window.addEventListener('pageshow', refresh);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return { resource, refresh: retry };
}
