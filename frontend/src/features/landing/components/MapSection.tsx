/* ── MapSection ──
   Interactive island map with SVG path and clickable islands.
────────────────────────────────────────────────────────────── */

import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Mascot } from '@/shared/components/ui/Mascot';
import { ISLANDS } from '@/features/landing/data';
import type { Island } from '@/features/landing/types';

interface MapPointProps {
  island: Island;
  index: number;
  isPressed: boolean;
  onPress: (index: number) => void;
}

function MapPoint({ island, index, isPressed, onPress }: MapPointProps) {
  const { t } = useTranslation();
  const left = island.cx / 12; // cx / 1200 * 100
  const top = island.cy / 6.2; // cy / 620 * 100
  const name = t(island.name);

  return (
    <button
      className="isl"
      style={{
        left: `${left}%`,
        top: `${top}%`,
        '--i': index,
      }}
      aria-label={name}
      aria-pressed={isPressed}
      onClick={() => onPress(index)}
      onFocus={() => onPress(index)}
    >
      <Mascot
        mascotId={island.mascot}
        alt=""
        delay={index * 0.4}
        className="island-mascot"
      />
      <span className="tg">{name}</span>
    </button>
  );
}

export function MapSection() {
  const { t } = useTranslation();
  const [pressedIndex, setPressedIndex] = useState(0);

  const handlePress = useCallback((index: number) => {
    setPressedIndex(index);
  }, []);

  const selected = ISLANDS[pressedIndex];

  return (
    <section id="map" style={{ background: 'var(--art)' }}>
      <div className="w">
        <h2>{t('The QuizArena ecosystem')}</h2>
        <p className="lead" style={{ marginBottom: 28 }}>
          {t('Six islands, one learning world. Tap an island to explore it.')}
        </p>

        <div className="pn map" id="mp">
          <svg viewBox="0 0 1200 620" aria-hidden="true">
            <path
              d="M170 170Q320 60 470 120T830 170T1030 400T650 450T260 430"
              fill="none"
              stroke="#fff"
              strokeWidth={8}
              strokeDasharray="4 18"
              strokeLinecap="round"
            />
            <g id="isv">
              {ISLANDS.map((s) => (
                <ellipse
                  key={s.name}
                  cx={s.cx}
                  cy={s.cy + 50}
                  rx={130}
                  ry={62}
                  fill={s.color}
                  stroke="#1E1838"
                  strokeWidth={5}
                />
              ))}
            </g>
            <g fill="#fff" opacity={0.85}>
              <ellipse cx={90} cy={70} rx={60} ry={20} />
              <ellipse cx={1100} cy={90} rx={70} ry={22} />
              <ellipse cx={560} cy={580} rx={80} ry={18} />
            </g>
          </svg>

          {ISLANDS.map((s, i) => (
            <MapPoint
              key={s.name}
              island={s}
              index={i}
              isPressed={pressedIndex === i}
              onPress={handlePress}
            />
          ))}
        </div>

        <div
          className="pn"
          style={{ marginTop: 28, display: 'flex', gap: 20, alignItems: 'center' }}
        >
          <h3 id="mh">{t(selected.name)}</h3>
          <p id="mt" className="lead" style={{ margin: 0 }}>
            {t(selected.description)}
          </p>
        </div>
      </div>
    </section>
  );
}
