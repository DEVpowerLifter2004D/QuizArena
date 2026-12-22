import type { InputHTMLAttributes, ReactNode } from 'react';
import { useLocalizedMessage } from '@/i18n/useLocalizedMessage';
import { cn } from '@/shared/utils/cn';

interface AuthFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'className'> {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  labelAction?: ReactNode;
  trailing?: ReactNode;
  inputClassName?: string;
  containerClassName?: string;
}

export function AuthField({
  id,
  label,
  error,
  hint,
  labelAction,
  trailing,
  inputClassName,
  containerClassName,
  ...inputProps
}: AuthFieldProps) {
  const localize = useLocalizedMessage();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy =
    [hintId, errorId]
      .filter((value): value is string => Boolean(value))
      .join(' ') || undefined;

  return (
    <div className={cn('auth-field', containerClassName)}>
      <div className="auth-label-row">
        <label className="auth-label" htmlFor={id}>
          {label}
        </label>
        {labelAction}
      </div>

      <div className={cn('auth-control', error && 'has-error')}>
        <input
          {...inputProps}
          id={id}
          className={cn(
            'auth-input',
            trailing ? 'auth-input--trailing' : false,
            inputClassName,
          )}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
        />
        {trailing}
      </div>

      {hint ? (
        <p className="auth-hint" id={hintId}>
          {hint}
        </p>
      ) : null}

      {error ? (
        <p className="auth-error" id={errorId}>
          {localize(error)}
        </p>
      ) : null}
    </div>
  );
}
