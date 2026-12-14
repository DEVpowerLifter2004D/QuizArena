/* ── FlipCard ──
   Fanned collectible card with 3D flip on hover / tap / Enter.
────────────────────────────────────────────────────────────── */

import { useCallback, useState } from 'react';
import { MASCOT_ASSETS } from '@/features/landing/data';
import type { CardFace } from '@/features/landing/types';

const FAN_ROTATIONS = [-11, -6.5, -2, 2, 6.5, 11];
const FAN_OFFSETS = [44, 16, 0, 0, 16, 44];

interface FlipCardProps {
  card: CardFace;
  index: number;
}

export function FlipCard({ card, index }: FlipCardProps) {
  const [isFlipped, setIsFlipped] = useState(false);

  const rotation = FAN_ROTATIONS[index];
  const yOffset = FAN_OFFSETS[index];
  const color = card.front.color;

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
            aria-label={`${card.back.title}: flip card`}
            type="button"
          >
            <span className="face">
              <span className="art">
                <img
                  src={MASCOT_ASSETS[card.front.mascot]}
                  alt={`${card.front.mascot} mascot`}
                  decoding="async"
                />
              </span>
              <b>{card.front.mascot}</b>
              <i style={{ background: color }}>{card.back.title}</i>
            </span>
            <span className="face b" style={{ background: color }}>
              <b>{card.back.title}</b>
              <p>{card.back.description}</p>
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
