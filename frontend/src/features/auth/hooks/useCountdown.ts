/* ── useCountdown ──
   Deadline-based countdown used for OTP / reset resend throttling.
   Cleans up its interval on unmount or when the deadline is cleared.
──────────────────────────────────────────────────────────────── */

import { useCallback, useEffect, useRef, useState } from 'react';

export function useCountdown() {
  const [deadline, setDeadline] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(0);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (deadline === null) {
      setRemaining(0);
      return;
    }

    const tick = () => {
      const secondsLeft = Math.max(
        0,
        Math.ceil((deadline - Date.now()) / 1000),
      );
      setRemaining(secondsLeft);
      if (secondsLeft === 0) {
        setDeadline(null);
      }
    };

    tick();
    intervalRef.current = window.setInterval(tick, 1000);

    return () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [deadline]);

  const start = useCallback((seconds: number) => {
    setDeadline(Date.now() + seconds * 1000);
  }, []);

  const stop = useCallback(() => {
    setDeadline(null);
  }, []);

  return { remaining, start, stop };
}

export function formatCountdown(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${rest.toString().padStart(2, '0')}`;
}
