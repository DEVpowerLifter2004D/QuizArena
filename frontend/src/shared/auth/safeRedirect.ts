/* ── Safe redirects ──
   Only same-origin, absolute-path destinations are accepted. This prevents
   open redirects through router state or query parameters.
──────────────────────────────────────────────────────────────── */

const BLOCKED_PREFIXES = [
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/auth-callback',
  '/auth/callback',
  '/logout',
];

export function getSafeRedirect(value: unknown, fallback = '/'): string {
  if (typeof value !== 'string') return fallback;

  const target = value.trim();
  if (!target.startsWith('/')) return fallback;
  if (target.startsWith('//') || /[\\\u0000-\u0020\u007f]/.test(target)) return fallback;

  let url: URL;
  try { url = new URL(target, window.location.origin); } catch { return fallback; }
  if (url.origin !== window.location.origin) return fallback;

  let decodedPath: string;
  try { decodedPath = decodeURIComponent(url.pathname); } catch { return fallback; }
  if (decodedPath.startsWith('//') || /[\\\u0000-\u0020\u007f]/.test(decodedPath)) return fallback;
  const normalized = new URL(decodedPath, window.location.origin).pathname.toLowerCase();
  const isBlocked = BLOCKED_PREFIXES.some(
    (prefix) =>
      normalized === prefix ||
      normalized.startsWith(`${prefix}/`) ||
      normalized.startsWith(`${prefix}?`) ||
      normalized.startsWith(`${prefix}#`),
  );
  if (isBlocked) return fallback;

  return `${url.pathname}${url.search}${url.hash}`;
}

export function getRedirectFromState(state: unknown): string | undefined {
  if (typeof state !== 'object' || state === null) return undefined;
  const from = (state as Record<string, unknown>).from;
  return typeof from === 'string' ? from : undefined;
}
