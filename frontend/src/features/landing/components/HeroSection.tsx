/* ── HeroSection ──
   Hero with typewriter say bubble, swaying mascot and decorative sparkles.
────────────────────────────────────────────────────────────── */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Mascot } from '@/shared/components/ui/Mascot';
import { Button } from '@/shared/components/ui/Button';
import { useTypewriter } from '@/shared/hooks/useTypewriter';
import { FloatingObject } from '@/shared/components/motion/FloatingObject';
import { SAY_LINES, HERO_TITLE, HERO_TAGLINE } from '@/features/landing/data';

interface HeroSectionProps {
  onGetStarted: () => void;
}

interface SegmentResult {
  segment: string;
}

interface SegmenterLike {
  segment(input: string): Iterable<SegmentResult>;
}

type SegmenterConstructor = new (
  locales?: string | string[],
  options?: { granularity: 'grapheme' },
) => SegmenterLike;

function splitGraphemes(text: string): string[] {
  const segmenter = (Intl as unknown as { Segmenter?: SegmenterConstructor })
    .Segmenter;

  if (segmenter) {
    return [
      ...new segmenter(undefined, { granularity: 'grapheme' }).segment(text),
    ].map((part) => part.segment);
  }

  return [...text];
}

export function HeroSection({ onGetStarted }: HeroSectionProps) {
  const { t, i18n } = useTranslation();
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const lines = useMemo(
    () => SAY_LINES.map((line) => t(line)),
    // Re-run the typewriter when the language changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, i18n.resolvedLanguage],
  );
  const { typed, cursor } = useTypewriter(lines);
  const [isIntersecting, setIsIntersecting] = useState(true);

  useEffect(() => {
    const el = h1Ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) =>
      setIsIntersecting(entry.isIntersecting),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const graphemes = splitGraphemes(HERO_TITLE);

  const colors = ['var(--co)', 'var(--mi)', 'var(--ye)'];

  return (
    <section className="hero" id="top">
      <div className="w">
        <h1
          ref={h1Ref}
          className={`d rs${isIntersecting ? '' : ' off'}`}
          id="h1"
          style={{ '--s': 0 }}
          aria-label="QuizArena"
        >
          <span aria-hidden="true">
            {graphemes.map((c, i) => (
              <span key={i} className="ch" style={{ '--i': i, '--a': colors[i % 3] }}>
                {c}
              </span>
            ))}
          </span>
        </h1>

        <div className="hg">
          <div>
            <p className="m rs" style={{ '--s': 1 }}>
              {t(HERO_TAGLINE)}
            </p>

            <div className="say" id="say" aria-live="polite">
              <span id="sv">{typed}</span>
              <i id="sh">{cursor}</i>
            </div>

            <div
              className="rs"
              style={{ '--s': 4, display: 'flex', gap: 14, flexWrap: 'wrap' }}
            >
              <Button onClick={onGetStarted}>{t('Start playing')}</Button>
              <a className="btn s" href="#fieldbook">
                {t('Meet the crew')}
              </a>
            </div>
          </div>

          <div className="hq">
            <FloatingObject top="4%" left="10%" delay={0} />
            <FloatingObject top="16%" right="4%" color="var(--ye)" delay={0.5} />
            <FloatingObject top="48%" left="0" color="var(--or)" delay={1} />
            <FloatingObject
              bottom="22%"
              right="2%"
              delay={1.4}
              fontSize="26px"
            />
            <FloatingObject
              top="0"
              right="30%"
              color="var(--ye)"
              delay={1.8}
              fontSize="22px"
            />
            <div id="hqm" className="wv">
              <Mascot
                mascotId="quizzy"
                alt={t('landing.mascotAlt', { mascot: 'Quizzy' })}
                width="100%"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
