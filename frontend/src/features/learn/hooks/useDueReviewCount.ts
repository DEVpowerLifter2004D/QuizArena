import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppSelector } from '@/features/auth/store/hooks';
import { hubApi } from '../api/hub.api';
import { isLearningRealtimeConnected, onDueReviewPushed } from '../realtime/learningNotifications';

/** Bounded, account-scoped due-review state shared by the bell, Home and Learn.
 *  Server pushes are the primary source. Polling stays as a slow fallback only
 *  while the realtime connection is unavailable. A ring fires only when the
 *  authoritative count strictly increases after a known value. */
export const DUE_REVIEW_EVENT = 'quizarena:due-review-changed';
const FALLBACK_POLL_MS = 60_000;

const lastKnown = new Map<number, number>();
const ringSubscribers = new Set<(sequence: number) => void>();
let ringSequence = 0;

interface Snapshot { userId: number | null; count: number | null; status: DueCountStatus }
export type DueCountStatus = 'loading' | 'ready' | 'error';

let snapshot: Snapshot = { userId: null, count: null, status: 'loading' };
const storeSubscribers = new Set<() => void>();
const lastRevision = new Map<number, number>();
const lastPushAt = new Map<number, number>();

function emit() { storeSubscribers.forEach(listener => listener()); }

function ring() {
  ringSequence += 1;
  ringSubscribers.forEach(subscriber => subscriber(ringSequence));
}

export function notifyDueReviewChanged() {
  window.dispatchEvent(new Event(DUE_REVIEW_EVENT));
}

/** Applies a server-pushed count. Older revisions are ignored. */
export function applyPushedDueCount(userId: number, payload: { count: number; revision: number }) {
  if (snapshot.userId !== userId) return;
  const seen = lastRevision.get(userId) ?? 0;
  if (payload.revision < seen) return;
  lastRevision.set(userId, payload.revision);
  lastPushAt.set(userId, Date.now());
  applyCount(userId, payload.count, true);
}

/** Applies a confirmed count. Rings only on a real increase after a known value. */
export function applyCount(userId: number, next: number, allowRing: boolean) {
  if (snapshot.userId !== userId) return;
  const previous = lastKnown.get(userId);
  if (allowRing && previous !== undefined && next > previous) ring();
  lastKnown.set(userId, next);
  if (snapshot.count === next && snapshot.status === 'ready') return;
  snapshot = { userId, count: next, status: 'ready' };
  emit();
}

function setSnapshot(next: Snapshot) {
  snapshot = next;
  emit();
}

export function subscribeDueCountStore(listener: () => void): () => void {
  storeSubscribers.add(listener);
  return () => { storeSubscribers.delete(listener); };
}

export function dueCountSnapshot(): Snapshot { return snapshot; }

function setOwner(userId: number) {
  if (snapshot.userId === userId) return;
  setSnapshot({ userId, count: null, status: 'loading' });
}

export function useDueReviewCount() {
  const userId = useAppSelector(state => state.auth.user?.id);
  const [state, setState] = useState<Snapshot>(snapshot);
  const [ringKey, setRingKey] = useState(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    const unsubscribe = subscribeDueCountStore(() => { if (mounted.current) setState(snapshot); });
    return () => { mounted.current = false; unsubscribe(); };
  }, []);

  useEffect(() => {
    const subscriber = (sequence: number) => setRingKey(sequence);
    ringSubscribers.add(subscriber);
    return () => { ringSubscribers.delete(subscriber); };
  }, []);

  const refresh = useCallback(() => {
    if (!userId) { setSnapshot({ userId: null, count: null, status: 'loading' }); return; }
    setOwner(userId);
    const requestedAt = Date.now();
    hubApi.srsStatistics().then(stats => {
      // A server push that arrived after this request started is newer; never let
      // a slower HTTP response overwrite it.
      if ((lastPushAt.get(userId) ?? 0) > requestedAt) return;
      // Without a live connection, a polled increase is the genuine signal.
      applyCount(userId, stats.totalDue, !isLearningRealtimeConnected());
    }).catch(() => {
      if (snapshot.userId === userId && snapshot.count === null) {
        setSnapshot({ userId, count: null, status: 'error' });
      }
    });
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    refresh();

    // Pushed counts are authoritative and immediate.
    const offPush = onDueReviewPushed(payload => applyPushedDueCount(userId, payload));
    // Slow fallback polling: skipped while the realtime connection works.
    const interval = window.setInterval(() => { if (!isLearningRealtimeConnected()) refresh(); }, FALLBACK_POLL_MS);
    const onWake = () => {
      if (document.visibilityState !== 'visible') return;
      if (!isLearningRealtimeConnected()) refresh();
    };
    window.addEventListener('focus', onWake);
    window.addEventListener(DUE_REVIEW_EVENT, refresh);
    document.addEventListener('visibilitychange', onWake);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onWake);
      window.removeEventListener(DUE_REVIEW_EVENT, refresh);
      document.removeEventListener('visibilitychange', onWake);
      offPush();
    };
  }, [userId, refresh]);

  const count = state.userId === userId ? state.count : null;
  return { count, status: state.userId === userId ? state.status : 'loading' as DueCountStatus, ringKey, refresh };
}
