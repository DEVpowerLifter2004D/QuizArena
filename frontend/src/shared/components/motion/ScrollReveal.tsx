/* ── ScrollReveal ──
   Legacy wrapper kept for compatibility. The landing page now uses the
   useScrollReveal hook, which applies the approved source's data-r behaviour.
────────────────────────────────────────────────────────────── */

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

interface ScrollRevealProps {
  children: ReactNode;
  threshold?: number;
  className?: string;
}

export function ScrollReveal({
  children,
  threshold = 0.12,
  className,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(element);
        }
      },
      { threshold },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [threshold]);

  return (
    <div
      ref={ref}
      className={`${isVisible ? 'in' : ''} ${className ?? ''}`.trim()}
      data-r="1"
    >
      {children}
    </div>
  );
}
