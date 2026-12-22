/* ── AboutSection ──
   Brand panel with three mascots and the welcome copy.
────────────────────────────────────────────────────────────── */

import { useTranslation } from 'react-i18next';
import { Mascot } from '@/shared/components/ui/Mascot';
import { Button } from '@/shared/components/ui/Button';
import {
  ABOUT_DESCRIPTION,
  ABOUT_MASCOTS,
  LOGO_ICON,
} from '@/features/landing/data';

interface AboutSectionProps {
  onGetStarted: () => void;
}

export function AboutSection({ onGetStarted }: AboutSectionProps) {
  const { t } = useTranslation();
  return (
    <section id="about">
      <div className="w">
        <div className="g2">
          <div className="pn" style={{ textAlign: 'center', background: 'var(--art)' }}>
            <img
              src={LOGO_ICON}
              alt={t('QuizArena icon')}
              style={{ width: '50%', margin: 'auto' }}
            />
            <div className="stg" id="ab" style={{ gap: 0 }}>
              {ABOUT_MASCOTS.map((mascot, i) => (
                <div key={mascot} style={{ width: '33%' }}>
                  <Mascot
                    mascotId={mascot}
                    alt={t('landing.mascotAlt', { mascot: t(`MascotNames.${mascot}`) })}
                    delay={i * 0.6}
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2>{t('Welcome to QuizArena')}</h2>
            <p className="lead">{t(ABOUT_DESCRIPTION)}</p>
            <p style={{ marginTop: 20 }}>
              <Button onClick={onGetStarted}>{t('Join the adventure')}</Button>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
