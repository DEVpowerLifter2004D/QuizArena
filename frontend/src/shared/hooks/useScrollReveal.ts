/* ── useScrollReveal ──
   Mirrors the approved source's reveal behaviour: every h2 and .pn panel in
   the landing page receives data-r and gains .in when 12% visible.
────────────────────────────────────────────────────────────── */

import { useEffect } from 'react';

export function useScrollReveal() {
  useEffect(() => {
    const elements = Array.from(
      document.querySelectorAll<HTMLElement>('h2, .pn'),
    );

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 },
    );

    elements.forEach((element) => {
      element.setAttribute('data-r', '1');
      if (!element.classList.contains('in')) {
        observer.observe(element);
      }
    });

    return () => observer.disconnect();
  }, []);
}
