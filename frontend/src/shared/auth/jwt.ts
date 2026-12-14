/* ── JWT helpers ──
   Used only to read the expiry timestamp and the role claim for session
   restoration. The token signature is always verified by the backend.
──────────────────────────────────────────────────────────────── */

interface DecodedJwt {
  exp: number | null;
  role: string | null;
}

const ROLE_CLAIM = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function decodeJwt(token: string): DecodedJwt | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const binary = window.atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const payload: unknown = JSON.parse(new TextDecoder().decode(bytes));

    if (!isRecord(payload)) return null;

    const exp = typeof payload.exp === 'number' ? payload.exp : null;
    const role =
      typeof payload.role === 'string'
        ? payload.role
        : typeof payload[ROLE_CLAIM] === 'string'
          ? (payload[ROLE_CLAIM] as string)
          : null;

    return { exp, role };
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string, skewSeconds = 15): boolean {
  const decoded = decodeJwt(token);
  if (!decoded || decoded.exp === null) return true;
  return decoded.exp * 1000 <= Date.now() + skewSeconds * 1000;
}
