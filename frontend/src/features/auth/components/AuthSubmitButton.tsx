import type { ReactNode } from 'react';
import { Button } from '@/shared/components/ui/Button';

interface AuthSubmitButtonProps {
  isSubmitting: boolean;
  loadingLabel: string;
  children: ReactNode;
  disabled?: boolean;
}

export function AuthSubmitButton({
  isSubmitting,
  loadingLabel,
  children,
  disabled = false,
}: AuthSubmitButtonProps) {
  return (
    <Button
      type="submit"
      className="auth-submit"
      disabled={disabled || isSubmitting}
      aria-busy={isSubmitting}
    >
      {isSubmitting ? (
        <span className="auth-spinner" aria-hidden="true" />
      ) : null}
      <span>{isSubmitting ? loadingLabel : children}</span>
    </Button>
  );
}
