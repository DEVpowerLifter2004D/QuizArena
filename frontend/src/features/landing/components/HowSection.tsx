/* ── HowSection ──
   Four steps with a walking Scout mascot and automatic advance.
────────────────────────────────────────────────────────────── */

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Mascot } from '@/shared/components/ui/Mascot';
import { HOW_STEPS } from '@/features/landing/data';

const STEPS = HOW_STEPS.map((step) => {
  const [title, description] = step.split('|');
  return { title, description };
});

export function HowSection() {
  const { t } = useTranslation();
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveStep((current) => (current + 1) % STEPS.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section id="how" style={{ background: 'var(--art)' }}>
      <div className="w">
        <h2>{t('How QuizArena works')}</h2>

        <div className="tr" id="tr">
          <Mascot
            id="walk"
            mascotId="scout"
            alt=""
            style={{ left: `${12.5 + activeStep * 25}%` }}
          />
          {STEPS.map((step, i) => (
            <button
              key={step.title}
              type="button"
              className={`stp${i <= activeStep ? ' a' : ''}`}
              data-i={i}
              onClick={() => setActiveStep(i)}
            >
              <b>{t(step.title)}</b>
              {t(step.description)}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
