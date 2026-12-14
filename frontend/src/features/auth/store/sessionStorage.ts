/* ── Persistent session ──
   Keeps the verified legacy strategy: JWT + user snapshot in localStorage.
   Passwords are never stored. Tokens are dropped when their `exp` has passed.
──────────────────────────────────────────────────────────────── */

import { isTokenExpired } from '@/shared/auth/jwt';
import type { AuthUser } from '../types/auth.types';

const TOKEN_KEY = 'quizarena.auth.token';
const USER_KEY = 'quizarena.auth.user';

export interface SessionSnapshot {
  token: string;
  user: AuthUser;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isAuthUser(value: unknown): value is AuthUser {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'number' &&
    typeof value.username === 'string' &&
    typeof value.email === 'string'
  );
}

export function readPersistedSession(): SessionSnapshot | null {
  try {
    const token = window.localStorage.getItem(TOKEN_KEY);
    const rawUser = window.localStorage.getItem(USER_KEY);

    if (!token || !rawUser) {
      if (token || rawUser) clearPersistedSession();
      return null;
    }

    if (isTokenExpired(token)) {
      clearPersistedSession();
      return null;
    }

    const parsed: unknown = JSON.parse(rawUser);
    if (!isAuthUser(parsed)) {
      clearPersistedSession();
      return null;
    }

    return { token, user: parsed };
  } catch {
    clearPersistedSession();
    return null;
  }
}

export function writePersistedSession(token: string, user: AuthUser): void {
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
    window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // Storage can be unavailable (private mode / quota). The in-memory
    // session still works for this tab; it simply will not survive a reload.
  }
}

export function clearPersistedSession(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
  } catch {
    // Nothing else to do if storage is unavailable.
  }
}
