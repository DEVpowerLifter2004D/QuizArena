/* ── InsightsSection ──
   Learning insight preview cards.
────────────────────────────────────────────────────────────── */

import { useTranslation } from 'react-i18next';
import { INSIGHTS } from '@/features/landing/data';

export function InsightsSection() {
  const { t } = useTranslation();
  return (
    <section id="insights">
      <div className="w">
        <h2>{t('Learning insights')}</h2>

        <div className="g3" id="in" style={{ marginTop: 32 }}>
          {INSIGHTS.map((insight) => (
            <div
              key={insight.title}
              className="pn fc"
              style={{ borderTop: `18px solid var(${insight.color})` }}
            >
              <span className="chip" style={{ alignSelf: 'flex-start' }}>
                {t('Preview')}
              </span>
              <h3>{t(insight.title)}</h3>
              <p>{t(insight.description)}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
