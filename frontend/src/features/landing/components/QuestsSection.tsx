/* ── QuestsSection ──
   Choose-your-challenge grid.
────────────────────────────────────────────────────────────── */

import { Button } from '@/shared/components/ui/Button';
import { Mascot } from '@/shared/components/ui/Mascot';
import { CHALLENGES } from '@/features/landing/data';

interface QuestsSectionProps {
  onPlay: (title: string) => void;
}

export function QuestsSection({ onPlay }: QuestsSectionProps) {
  return (
    <section id="quests">
      <div className="w">
        <h2>Choose your challenge</h2>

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
                  alt={`${challenge.mascot} mascot`}
                  delay={i * 0.5}
                />
              </div>
              <div className="fc" style={{ padding: '20px 24px 28px' }}>
                <h3>{challenge.title}</h3>
                <p>{challenge.description}</p>
                <ul style={{ marginLeft: 20 }}>
                  {challenge.features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
                <div>
                  <Button onClick={() => onPlay(challenge.title)}>Play</Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
