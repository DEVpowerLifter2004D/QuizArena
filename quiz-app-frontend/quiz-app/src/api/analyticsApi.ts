import axiosClient from './axiosClient';
import type { AnalyticsData, AnalyticsRange, PerformanceMode } from '../pages/analyticsData';

const inflight = new Map<string, Promise<AnalyticsData>>();

/**
 * GET /api/analytics?range=7d&mode=ALL
 *
 * Single-flight per (range, mode): concurrent callers (e.g. React StrictMode
 * double-invoked effects) share one HTTP request instead of firing duplicates.
 * Read-only — safe to share. Entries are dropped when settled.
 */
export async function fetchAnalyticsApi(
  range: AnalyticsRange,
  mode: PerformanceMode,
): Promise<AnalyticsData> {
  const key = `${range}|${mode}`;
  const pending = inflight.get(key);
  if (pending) return pending;

  const request = axiosClient
    .get<AnalyticsData>('/api/analytics', { params: { range, mode } })
    .then((response) => response.data)
    .finally(() => {
      if (inflight.get(key) === request) inflight.delete(key);
    });
  inflight.set(key, request);
  return request;
}
