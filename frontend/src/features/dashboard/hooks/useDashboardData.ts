import { useCallback, useEffect, useState } from 'react';
import { useAppSelector } from '@/features/auth/store/hooks';
import { normalizeApiError } from '@/shared/api/apiError';
import { dashboardApi } from '../api/dashboard.api';
import { DUE_REVIEW_EVENT } from '@/features/learn/hooks/useDueReviewCount';
import type { Resource } from '../types/dashboard.types';

export function useDashboardOwner(): string {
  return useAppSelector(state => `${state.auth.user?.id ?? ''}:${state.auth.token ?? ''}`);
}

export function useDashboardResource<T>(owner: string, load: (session: string) => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [record, setRecord] = useState<{ owner: string; resource: Resource<T> }>({ owner, resource: { status: 'loading', data: null, error: null } });
  useEffect(() => {
    let active = true;
    setRecord({ owner, resource: { status: 'loading', data: null, error: null } });
    load(owner).then(data => { if (active) setRecord({ owner, resource: { status: 'success', data, error: null } }); })
      .catch((error: unknown) => { if (active) setRecord({ owner, resource: { status: 'error', data: null, error: normalizeApiError(error).message } }); });
    return () => { active = false; };
  }, [owner, load, attempt]);
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  const resource: Resource<T> = record.owner === owner ? record.resource : { status: 'loading', data: null, error: null };
  return { resource, retry };
}

export function useDashboardData() {
  const owner = useDashboardOwner();
  const srs = useDashboardResource(owner, dashboardApi.srs);
  const mastery = useDashboardResource(owner, dashboardApi.mastery);
  const analytics = useDashboardResource(owner, dashboardApi.analytics);
  const weak = useDashboardResource(owner, dashboardApi.weakConcepts);
  const active = useDashboardResource(owner, dashboardApi.activeDiagnoses);
  const verifying = useDashboardResource(owner, dashboardApi.verifyingDiagnoses);
  const sessions = useDashboardResource(owner, dashboardApi.studySessions);
  // One shared due-count state: a confirmed review or session refresh wakes Home.
  const refreshSrs = srs.retry;
  useEffect(() => {
    const refresh = () => refreshSrs();
    window.addEventListener(DUE_REVIEW_EVENT, refresh);
    return () => window.removeEventListener(DUE_REVIEW_EVENT, refresh);
  }, [refreshSrs]);
  return { srs, mastery, analytics, weak, active, verifying, sessions };
}

export type DashboardData = ReturnType<typeof useDashboardData>;
