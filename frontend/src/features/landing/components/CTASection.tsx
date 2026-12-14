/* ── CTASection ──
   Final save-point call-to-action band.
────────────────────────────────────────────────────────────── */

import { Button } from '@/shared/components/ui/Button';
import { Mascot } from '@/shared/components/ui/Mascot';
import {
  CTA_HEADLINE,
  CTA_SAVE_POINT,
  CTA_SUBHEAD,
  FAN_CARDS,
} from '@/features/landing/data';

interface CTASectionProps {
  onGetStarted: () => void;
}

export function CTASection({ onGetStarted }: CTASectionProps) {
  return (
    <section className="cta">
      <div className="w">
        <div className="pn">
          <p className="m">{CTA_SAVE_POINT}</p>
          <h2>{CTA_HEADLINE}</h2>
          <p className="lead" style={{ margin: '0 auto 24px', color: 'var(--cr)' }}>
            {CTA_SUBHEAD}
          </p>
          <Button variant="yellow" onClick={onGetStarted}>
            Get Started
          </Button>
          <div className="row" id="cr" style={{ marginTop: 28 }}>
            {FAN_CARDS.map((card, i) => (
              <Mascot
                key={card.front.mascot}
                mascotId={card.front.mascot}
                alt={`${card.front.mascot} mascot`}
                delay={i * 0.35}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
