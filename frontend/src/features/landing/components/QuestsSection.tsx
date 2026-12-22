/* ── QuestsSection ──
   Choose-your-challenge grid.
────────────────────────────────────────────────────────────── */

import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/components/ui/Button';
import { Mascot } from '@/shared/components/ui/Mascot';
import { CHALLENGES } from '@/features/landing/data';

interface QuestsSectionProps {
  onPlay: (title: string) => void;
}

export function QuestsSection({ onPlay }: QuestsSectionProps) {
  const { t } = useTranslation();
  return (
    <section id="quests">
      <div className="w">
        <h2>{t('Choose your challenge')}</h2>

        <div className="g3" id="qs" style={{ marginTop: 32 }}>
          {CHALLENGES.map((challenge, i) => (
            <div key={challenge.title} className="pn fc" style={{ padding: 0, overflow: 'hidden' }}>
              <div
                style={{
                  background: `var(${challenge.color})`,
                  borderBottom: '4px solid var(--ink)',
                  padding: '12px 24px 0',
                }}
              >
                <Mascot
                  mascotId={challenge.mascot}
                  alt={t('landing.mascotAlt', { mascot: t(`MascotNames.${challenge.mascot}`) })}
                  delay={i * 0.5}
                />
              </div>
              <div className="fc" style={{ padding: '20px 24px 28px' }}>
                <h3>{t(challenge.title)}</h3>
                <p>{t(challenge.description)}</p>
                <ul style={{ marginLeft: 20 }}>
                  {challenge.features.map((feature) => (
                    <li key={feature}>{t(feature)}</li>
                  ))}
                </ul>
                <div>
                  <Button onClick={() => onPlay(t(challenge.title))}>{t('Play')}</Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
