/* ── FieldbookSection ──
   Fanned flip cards of six mascots.
────────────────────────────────────────────────────────────── */

import { useTranslation } from 'react-i18next';
import { FlipCard } from './FlipCard';
import { FAN_CARDS } from '@/features/landing/data';

export function FieldbookSection() {
  const { t } = useTranslation();
  return (
    <section id="fieldbook" style={{ background: 'var(--art)' }}>
      <div className="w">
        <h2>{t('The Learning Fieldbook')}</h2>
        <p className="lead">
          {t('Six cards, six ways to learn. Hover, tap or press Enter to flip one.')}
        </p>
        <div className="fan" id="fan">
          {FAN_CARDS.map((card, i) => (
            <FlipCard key={card.front.mascot} card={card} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
