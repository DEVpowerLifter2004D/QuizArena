import { getSafeRedirect } from '@/shared/auth/safeRedirect';

export const POST_AUTH_REDIRECT = '/home';
const OAUTH_RETURN_KEY = 'quizarena.auth.return-path';

export function rememberOAuthDestination(value: unknown): void {
  try { sessionStorage.setItem(OAUTH_RETURN_KEY, getSafeRedirect(value, POST_AUTH_REDIRECT)); } catch { /* Default Home remains available. */ }
}
export function readOAuthDestination(): string {
  try { return getSafeRedirect(sessionStorage.getItem(OAUTH_RETURN_KEY), POST_AUTH_REDIRECT); } catch { return POST_AUTH_REDIRECT; }
}
export function clearOAuthDestination(): void {
  try { sessionStorage.removeItem(OAUTH_RETURN_KEY); } catch { /* Storage may be unavailable. */ }
}
