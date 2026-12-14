/* ── Auth artwork & page metadata ──
   The four approved QuizArena authentication illustrations are copied to
   public/assets/auth. Each page gets the artwork prepared for that state.
──────────────────────────────────────────────────────────────── */

export type AuthPageKey =
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'reset-password'
  | 'oauth'
  | 'logout';

export interface AuthHeaderAction {
  label: string;
  to: string;
  variant: 'primary' | 'secondary';
}

export interface AuthArtworkMeta {
  key: AuthPageKey;
  src: string;
  alt: string;
  mascotName: string;
  dialogue: string;
  accent: string;
  headerAction: AuthHeaderAction | null;
}

export const AUTH_ARTWORK: Record<AuthPageKey, AuthArtworkMeta> = {
  login: {
    key: 'login',
    src: '/assets/auth/login.webp',
    alt: 'Quizzy the crowned quiz card mascot leaping with a question mark',
    mascotName: 'Quizzy',
    dialogue: "Ready for a quick match? Let's jump back in!",
    accent: 'var(--co)',
    headerAction: {
      label: 'Create Account',
      to: '/register',
      variant: 'primary',
    },
  },
  register: {
    key: 'register',
    src: '/assets/auth/register.webp',
    alt: 'Quizzy the QuizArena mascot welcoming you with floating quiz cards',
    mascotName: 'Quizzy',
    dialogue: 'Every great adventure starts with a first question!',
    accent: 'var(--mi)',
    headerAction: {
      label: 'Sign In',
      to: '/login',
      variant: 'secondary',
    },
  },
  'forgot-password': {
    key: 'forgot-password',
    src: '/assets/auth/forgot.webp',
    alt: 'Quizzy wearing a graduation cap and holding a magnifying glass',
    mascotName: 'Quizzy',
    dialogue: 'Lost your key? I brought a magnifying glass and a plan.',
    accent: 'var(--vi)',
    headerAction: {
      label: 'Sign In',
      to: '/login',
      variant: 'secondary',
    },
  },
  'reset-password': {
    key: 'reset-password',
    src: '/assets/auth/resetNverify.webp',
    alt: 'Quizzy wearing a visor and holding an open padlock',
    mascotName: 'Quizzy',
    dialogue: 'Almost there. Pick a strong new password and lock it in.',
    accent: 'var(--or)',
    headerAction: {
      label: 'Sign In',
      to: '/login',
      variant: 'secondary',
    },
  },
  oauth: {
    key: 'oauth',
    src: '/assets/auth/resetNverify.webp',
    alt: 'Quizzy wearing a visor and holding an open padlock',
    mascotName: 'Quizzy',
    dialogue: 'Checking your pass… hold tight for one second.',
    accent: 'var(--mi)',
    headerAction: null,
  },
  logout: {
    key: 'logout',
    src: '/assets/auth/login.webp',
    alt: 'Quizzy the crowned quiz card mascot waving goodbye',
    mascotName: 'Quizzy',
    dialogue: 'Good run today. See you at the next match!',
    accent: 'var(--co)',
    headerAction: null,
  },
};

export function resolveAuthPageKey(pathname: string): AuthPageKey {
  if (pathname.startsWith('/register')) return 'register';
  if (pathname.startsWith('/forgot-password')) return 'forgot-password';
  if (pathname.startsWith('/reset-password')) return 'reset-password';
  if (pathname.startsWith('/auth-callback')) return 'oauth';
  if (pathname.startsWith('/auth/callback')) return 'oauth';
  if (pathname.startsWith('/logout')) return 'logout';
  return 'login';
}
