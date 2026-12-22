/* ── LearningTypesSection ──
   Orb selector with mascot-based learning types.
────────────────────────────────────────────────────────────── */

import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LEARNING_TYPES, MASCOT_ASSETS } from '@/features/landing/data';

export function LearningTypesSection() {
  const { t } = useTranslation();
  const [selectedIndex, setSelectedIndex] = useState(0);

  const selected = LEARNING_TYPES[selectedIndex];

  const pick = useCallback((index: number) => {
    setSelectedIndex(index);
  }, []);

  const orbItems = LEARNING_TYPES.map((type, i) => {
    const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const left = 50 + 40 * Math.cos(angle);
    const top = 50 + 40 * Math.sin(angle);
    return (
      <button
        key={type.key}
        className="nd"
        data-i={i}
        style={{ left: `${left}%`, top: `${top}%`, background: type.color }}
        aria-label={t(type.name)}
        aria-pressed={selectedIndex === i}
        onMouseEnter={() => pick(i)}
        onFocus={() => pick(i)}
        onClick={() => pick(i)}
      >
        <img src={MASCOT_ASSETS[type.key]} alt="" decoding="async" />
      </button>
    );
  });

  return (
    <section id="types" style={{ background: 'var(--art)' }}>
      <div className="w">
        <div className="g2">
          <div className="orb" id="orb">
            <div className="oc">
              <img id="oi" src={MASCOT_ASSETS[selected.key]} alt="" />
            </div>
            {orbItems}
          </div>
          <div>
            <h2>{t('Discover your way to learn')}</h2>
            <div className="pn">
              <span className="chip" id="ot">
                {t('landing.learningType', { number: selectedIndex + 1 })}
              </span>
              <h3 id="oh" style={{ margin: '10px 0' }}>
                {t(selected.name)}
              </h3>
              <p id="op" className="lead">
                {t(selected.description)}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
