import { useMemo } from 'react';
import { useTypewriter } from '@/shared/hooks/useTypewriter';

interface MascotDialogueProps {
  message: string;
  mascotName: string;
  accent: string;
}

export function MascotDialogue({
  message,
  mascotName,
  accent,
}: MascotDialogueProps) {
  const lines = useMemo(() => [message], [message]);
  const { typed } = useTypewriter(lines, {
    pauseMs: 3_600_000,
    reducedMotionPauseMs: 3_600_000,
  });

  return (
    <div
      className="auth-dialogue"
      style={{ '--auth-accent': accent }}
    >
      <span className="auth-dialogue-name">{mascotName}</span>
      <p className="auth-sr-only">{message}</p>
      <p className="auth-dialogue-text" aria-hidden="true">
        <span>{typed}</span>
        <span className="auth-caret" />
      </p>
    </div>
  );
}
