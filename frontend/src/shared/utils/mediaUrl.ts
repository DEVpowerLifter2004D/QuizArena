import { API_BASE_URL } from '@/shared/config/env';

/** Resolve a backend asset path (e.g. /uploads/avatars/x.png) against the API.
 *  Rejects data: and other non-HTTP schemes. */
export function mediaUrl(raw: string | null | undefined): string | null {
  if (!raw?.trim()) return null;
  try {
    const url = new URL(raw.trim(), `${API_BASE_URL}/`);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}
