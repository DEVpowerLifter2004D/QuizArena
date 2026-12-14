/* ── FloatingObject ──
   Decorative hero glyph (the approved source uses ✦ sparkles here, not
   mascot artwork). Position, color, size and animation delay are inline.
────────────────────────────────────────────────────────────── */

import type { CSSProperties } from 'react';

interface FloatingObjectProps {
  char?: string;
  top?: string;
  left?: string;
  right?: string;
  bottom?: string;
  color?: string;
  delay?: number;
  fontSize?: string;
}

export function FloatingObject({
  char = '✦',
  top,
  left,
  right,
  bottom,
  color,
  delay = 0,
  fontSize,
}: FloatingObjectProps) {
  const style: CSSProperties = {
    '--d': `${delay}s`,
    ...(top !== undefined ? { top } : {}),
    ...(left !== undefined ? { left } : {}),
    ...(right !== undefined ? { right } : {}),
    ...(bottom !== undefined ? { bottom } : {}),
    ...(color !== undefined ? { color } : {}),
    ...(fontSize !== undefined ? { fontSize } : {}),
  };

  return (
    <span className="sp" style={style} aria-hidden="true">
      {char}
    </span>
  );
}
