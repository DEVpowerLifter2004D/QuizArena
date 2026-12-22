/* ── FlipCard ──
   Fanned collectible card with 3D flip on hover / tap / Enter.
────────────────────────────────────────────────────────────── */

import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MASCOT_ASSETS } from '@/features/landing/data';
import type { CardFace } from '@/features/landing/types';

const FAN_ROTATIONS = [-11, -6.5, -2, 2, 6.5, 11];
const FAN_OFFSETS = [44, 16, 0, 0, 16, 44];

interface FlipCardProps {
  card: CardFace;
  index: number;
}

export function FlipCard({ card, index }: FlipCardProps) {
  const { t } = useTranslation();
  const [isFlipped, setIsFlipped] = useState(false);

  const rotation = FAN_ROTATIONS[index];
  const yOffset = FAN_OFFSETS[index];
  const color = card.front.color;
  const title = t(card.back.title);
  const name = t(`MascotNames.${card.front.mascot}`);

  const toggle = useCallback(() => {
    setIsFlipped((prev) => !prev);
  }, []);

  return (
    <div className="slot" style={{ '--r': `${rotation}deg`, '--y': `${yOffset}px` }}>
      <div className="fw">
        <div className="lift">
          <button
            className={`flip${isFlipped ? ' on' : ''}`}
            onClick={toggle}
            aria-label={t('landing.flipCard', { title })}
            type="button"
          >
            <span className="face">
              <span className="art">
                <img
                  src={MASCOT_ASSETS[card.front.mascot]}
                  alt={t('landing.mascotAlt', { mascot: name })}
                  decoding="async"
                />
              </span>
              <b>{name}</b>
              <i style={{ background: color }}>{title}</i>
            </span>
            <span className="face b" style={{ background: color }}>
              <b>{title}</b>
              <p>{t(card.back.description)}</p>
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
