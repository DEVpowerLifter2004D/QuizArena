/* ── Button ──
   QuizArena primary / secondary / yellow button variants.
────────────────────────────────────────────────────────────── */

import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/shared/utils/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'yellow';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

export function Button({
  variant = 'primary',
  type = 'button',
  className,
  ...props
}: ButtonProps) {
  const variantClass =
    variant === 'secondary' ? 's' : variant === 'yellow' ? 'y' : undefined;

  return (
    <button
      type={type}
      className={cn('btn', variantClass, className)}
      {...props}
    />
  );
}
