/* ── useMascotHop ──
   Handles the "hop" animation trigger on mascot click,
   matching the original global click behavior.
────────────────────────────────────────────────────────────── */

import { useCallback, useEffect, useRef } from 'react';

export function useMascotHop(onClick?: () => void) {
  const ref = useRef<HTMLImageElement>(null);

  const triggerHop = useCallback(() => {
    if (ref.current) {
      ref.current.classList.remove('hop');
      void ref.current.offsetWidth;
      ref.current.classList.add('hop');
    }
    onClick?.();
  }, [onClick]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (ref.current && ref.current.contains(target)) {
        triggerHop();
      }
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, [triggerHop]);

  return { ref, triggerHop };
}
