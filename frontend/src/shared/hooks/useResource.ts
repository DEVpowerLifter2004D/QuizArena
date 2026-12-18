import { useCallback, useEffect, useState } from 'react';
import { normalizeApiError } from '@/shared/api/apiError';

export type Resource<T> =
  | { status: 'loading'; data: null; error: null }
  | { status: 'success'; data: T; error: null }
  | { status: 'error'; data: null; error: string };

/** Loads one resource. Changing the key aborts the old request, so a stale
 *  filter response can never replace a newer one. */
export function useResource<T>(key: string, load: (signal: AbortSignal) => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [record, setRecord] = useState<{ key: string; resource: Resource<T> }>({
    key,
    resource: { status: 'loading', data: null, error: null },
  });

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setRecord({ key, resource: { status: 'loading', data: null, error: null } });
    load(controller.signal).then(data => {
      if (active) setRecord({ key, resource: { status: 'success', data, error: null } });
    }).catch((error: unknown) => {
      if (active) setRecord({ key, resource: { status: 'error', data: null, error: normalizeApiError(error).message } });
    });
    return () => { active = false; controller.abort(); };
  }, [key, load, attempt]);

  const retry = useCallback(() => setAttempt(value => value + 1), []);
  const resource: Resource<T> = record.key === key ? record.resource : { status: 'loading', data: null, error: null };
  return { resource, retry };
}
