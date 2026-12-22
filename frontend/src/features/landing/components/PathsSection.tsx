/* ── PathsSection ──
   Three learning paths with mascots.
────────────────────────────────────────────────────────────── */

import { useTranslation } from 'react-i18next';
import { Mascot } from '@/shared/components/ui/Mascot';
import { PATHS } from '@/features/landing/data';

export function PathsSection() {
  const { t } = useTranslation();
  return (
    <section id="paths">
      <div className="w">
        <h2>{t('Every learner has a different path')}</h2>
        <p className="lead" style={{ marginBottom: 40 }}>
          {t('Learn something new, keep it fresh, or test it against someone. Pick the path that fits today.')}
        </p>
        <div className="g3" id="gp">
          {PATHS.map((p, i) => (
            <div key={p.title} className="pn path">
              <Mascot mascotId={p.mascot} alt={t('landing.mascotAlt', { mascot: t(`MascotNames.${p.mascot}`) })} delay={i * 0.7} />
              <h3>{t(p.title)}</h3>
              <p>{t(p.description)}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
