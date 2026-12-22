/* ── CTASection ──
   Final save-point call-to-action band.
────────────────────────────────────────────────────────────── */

import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
  return (
    <section className="cta">
      <div className="w">
        <div className="pn">
          <p className="m">{t(CTA_SAVE_POINT)}</p>
          <h2>{t(CTA_HEADLINE)}</h2>
          <p className="lead" style={{ margin: '0 auto 24px', color: 'var(--cr)' }}>
            {t(CTA_SUBHEAD)}
          </p>
          <Button variant="yellow" onClick={onGetStarted}>
            {t('Get Started')}
          </Button>
          <div className="row" id="cr" style={{ marginTop: 28 }}>
            {FAN_CARDS.map((card, i) => (
              <Mascot
                key={card.front.mascot}
                mascotId={card.front.mascot}
                alt={t('landing.mascotAlt', { mascot: t(`MascotNames.${card.front.mascot}`) })}
                delay={i * 0.35}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
