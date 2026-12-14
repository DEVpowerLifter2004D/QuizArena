/* ── useTypewriter ──
   Typewriter effect for the hero say bubble, matching the approved source:
   type one character every 34ms, pause 3800ms, then advance to the next line.
   With reduced motion the whole line is shown for 5000ms.
────────────────────────────────────────────────────────────── */

import { useEffect, useRef, useState } from 'react';

export function useTypewriter(
  lines: string[],
  options?: {
    intervalMs?: number;
    pauseMs?: number;
    reducedMotionPauseMs?: number;
  },
) {
  const [lineIndex, setLineIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [cursor, setCursor] = useState('');

  const intervalRef = useRef<number | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const { intervalMs = 34, pauseMs = 3800, reducedMotionPauseMs = 5000 } =
    options ?? {};

  useEffect(() => {
    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const line = lines[lineIndex % lines.length];

    const clearTimers = () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };

    if (reduceMotion) {
      setTyped(line);
      setCursor('');
      timeoutRef.current = window.setTimeout(
        () => setLineIndex((i) => i + 1),
        reducedMotionPauseMs,
      );
      return clearTimers;
    }

    let n = 0;
    setTyped('');
    setCursor(line);

    intervalRef.current = window.setInterval(() => {
      n += 1;
      setTyped(line.slice(0, n));
      setCursor(line.slice(n));
      if (n >= line.length) {
        clearTimers();
        timeoutRef.current = window.setTimeout(
          () => setLineIndex((i) => i + 1),
          pauseMs,
        );
      }
    }, intervalMs);

    return clearTimers;
  }, [lineIndex, lines, intervalMs, pauseMs, reducedMotionPauseMs]);

  return { typed, cursor };
}
