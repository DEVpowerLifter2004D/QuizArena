import type { ReactNode } from 'react';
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
  return (
    <div
      className={cn('auth-feedback', `is-${tone}`, className)}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <span className="auth-feedback-icon" aria-hidden="true">
        {ICONS[tone]}
      </span>
      <div className="auth-feedback-body">{children}</div>
    </div>
  );
}
