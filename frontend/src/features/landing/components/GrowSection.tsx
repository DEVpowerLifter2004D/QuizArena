/* ── GrowSection ──
   Knowledge growth journey with mascots.
────────────────────────────────────────────────────────────── */

import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Mascot } from '@/shared/components/ui/Mascot';
import { GROW_STEPS } from '@/features/landing/data';

export function GrowSection() {
  const { t } = useTranslation();
  return (
    <section id="grow">
      <div className="w">
        <h2>{t('Watch your knowledge grow')}</h2>
        <p className="lead" style={{ marginBottom: 32 }}>
          {t('From a first question to a concept you can explain. An illustration of the journey, not a character evolution.')}
        </p>
        <div className="stg">
          {GROW_STEPS.map((step, i) => (
            <Fragment key={step.label}>
              <div style={{ width: step.width }}>
                <Mascot
                  mascotId={step.mascot}
                  alt={t('landing.mascotAlt', { mascot: t(`MascotNames.${step.mascot}`) })}
                  delay={step.delay}
                />
                {t(step.label)}
              </div>
              {i < GROW_STEPS.length - 1 && (
                <span className="m" style={{ fontSize: 40 }}>
                  →
                </span>
              )}
            </Fragment>
          ))}
        </div>
      </div>
    </section>
  );
}
