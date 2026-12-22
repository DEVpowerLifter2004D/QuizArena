/* ── GoalsSection ──
   Milestone / goal cards on the yellow band.
────────────────────────────────────────────────────────────── */

import { useTranslation } from 'react-i18next';
import { MILESTONES } from '@/features/landing/data';

export function GoalsSection() {
  const { t } = useTranslation();
  return (
    <section className="ye" id="goals">
      <div className="w">
        <h2>{t('Milestones that matter')}</h2>
        <p className="lead" style={{ color: 'var(--ink)', marginBottom: 36 }}>
          {t('Goals you can aim for. These are examples, not earned badges.')}
        </p>

        <div className="g3" id="bd">
          {MILESTONES.map((milestone) => (
            <div key={milestone.label} className="bd">
              <s style={{ '--c': `var(${milestone.color})` }}>{milestone.icon}</s>
              <h3 style={{ fontSize: 26 }}>{t(milestone.label)}</h3>
              <span className="chip" style={{ background: 'var(--pp)' }}>
                {t('Goal')}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
