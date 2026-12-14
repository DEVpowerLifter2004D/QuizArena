/* ── Mascot ──
   Floating mascot with click/tap "hop" interaction.
   `key` is a React-reserved attribute and is never forwarded to components,
   so the artwork id is passed explicitly through `mascotId`.
────────────────────────────────────────────────────────────── */

import { useCallback, useRef } from 'react';
import type { CSSProperties } from 'react';
import { MASCOT_ASSETS } from '@/features/landing/data';
import type { MascotKey } from '@/features/landing/types';

interface MascotProps {
  mascotId: MascotKey;
  delay?: number;
  width?: string | number;
  height?: string | number;
  alt?: string;
  className?: string;
  style?: CSSProperties;
  id?: string;
  onClick?: () => void;
}

export function Mascot({
  mascotId,
  delay = 0,
  width,
  height,
  alt,
  className,
  style,
  id,
  onClick,
}: MascotProps) {
  const src = MASCOT_ASSETS[mascotId];
  const ref = useRef<HTMLImageElement>(null);

  const handleClick = useCallback(() => {
    if (ref.current) {
      ref.current.classList.remove('hop');
      // Trigger reflow so the animation can restart.
      void ref.current.offsetWidth;
      ref.current.classList.add('hop');
    }
    onClick?.();
  }, [onClick]);

  return (
    <img
      ref={ref}
      id={id}
      src={src}
      alt={alt ?? `${mascotId} mascot`}
      className={`mc ${className ?? ''}`.trim()}
      style={{ width, height, '--d': `${delay}s`, ...style }}
      decoding="async"
      onClick={handleClick}
      onAnimationEnd={(event) => {
        if (event.animationName === 'hop' || event.animationName === 'wob') {
          event.currentTarget.classList.remove('hop', 'wob');
        }
      }}
    />
  );
}
