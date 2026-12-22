import type { ReactNode } from 'react';
import { useLocalizedMessage } from '@/i18n/useLocalizedMessage';
import { cn } from '@/shared/utils/cn';

export type AuthFeedbackTone = 'error' | 'success' | 'info';

interface AuthFeedbackProps {
  tone?: AuthFeedbackTone;
  children: ReactNode;
  className?: string;
}

const ICONS: Record<AuthFeedbackTone, string> = {
  error: '!',
  success: '✓',
  info: 'i',
};

export function AuthFeedback({
  tone = 'info',
  children,
  className,
}: AuthFeedbackProps) {
  const localize = useLocalizedMessage();
  return (
    <div
      className={cn('auth-feedback', `is-${tone}`, className)}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <span className="auth-feedback-icon" aria-hidden="true">
        {ICONS[tone]}
      </span>
      <div className="auth-feedback-body">{typeof children === 'string' ? localize(children) : children}</div>
    </div>
  );
}
