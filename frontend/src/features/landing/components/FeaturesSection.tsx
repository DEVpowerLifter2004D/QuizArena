/* ── FeaturesSection ──
   Feature grid plus the tabbed "See it in action" product preview.
────────────────────────────────────────────────────────────── */

import { Fragment, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FEATURES, PRODUCT_TABS } from '@/features/landing/data';
import type { ProductTab } from '@/features/landing/types';

const SRS_ACTIONS: ReadonlyArray<readonly [string, string, string]> = [
  ['Again', '1d', '--co'],
  ['Hard', '3d', '--or'],
  ['Good', '6d', '--mi'],
  ['Easy', '12d', '--bl'],
];

const MASTERY_ROWS: ReadonlyArray<readonly [string, number]> = [
  ['Cell biology', 82],
  ['Energy transfer', 64],
  ['Genetics', 38],
];

function ProductPreview({ tab }: { tab: ProductTab }) {
  const { t } = useTranslation();
  const label = PRODUCT_TABS.find((item) => item.key === tab)?.label ?? '';

  let body: ReactNode;

  if (tab === 'quiz') {
    body = (
      <>
        <b>{t('QuizDemo.progress', { current: 3, total: 10 })}</b>
        <div className="bar">
          <i style={{ width: '30%' }} />
        </div>
        <b style={{ fontSize: 22 }}>{t('What does a mitochondrion produce?')}</b>
        <div className="opt">{t('Protein')}</div>
        <div className="opt ok">{t('ATP energy')}</div>
        <div className="opt">{t('Chlorophyll')}</div>
      </>
    );
  } else if (tab === 'srs') {
    body = (
      <>
        <div
          className="pn"
          style={{ textAlign: 'center', fontSize: 30, fontWeight: 800, padding: 40 }}
        >
          {t('Photosynthesis?')}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {SRS_ACTIONS.map(([actionLabel, interval, color]) => (
            <span
              key={actionLabel}
              className="btn"
              style={{ background: `var(${color})`, color: 'var(--ink)', fontSize: 15 }}
            >
              {t(actionLabel)} · {interval}
            </span>
          ))}
        </div>
      </>
    );
  } else if (tab === 'prog') {
    body = (
      <>
        {MASTERY_ROWS.map(([name, value]) => (
          <Fragment key={name}>
            <b>
              {t(name)} · {value}%
            </b>
            <div className="bar">
              <i style={{ width: `${value}%` }} />
            </div>
          </Fragment>
        ))}
        <p className="m">{t('Sample mastery values.')}</p>
      </>
    );
  } else {
    body = (
      <>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontWeight: 800,
            fontSize: 24,
          }}
        >
          <span>{t('features.youScore', { score: 120 })}</span>
          <span className="chip">0:12</span>
          <span>{t('features.novaScore', { score: 90 })}</span>
        </div>
        <div className="bar">
          <i style={{ width: '57%', background: 'var(--bl)' }} />
        </div>
        <b style={{ fontSize: 22 }}>{t('Which gas do plants absorb?')}</b>
        <div className="opt ok">{t('Carbon dioxide')}</div>
        <div className="opt">{t('Nitrogen')}</div>
      </>
    );
  }

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
        <b>{t(label)}</b>
        <span className="chip">{t('Demo · Illustration')}</span>
      </div>
      <div className="pvb">{body}</div>
    </>
  );
}

export function FeaturesSection() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<ProductTab>('quiz');

  return (
    <section id="features">
      <div className="w">
        <h2>{t('Intelligent learning')}</h2>
        <p className="lead" style={{ marginBottom: 36 }}>
          {t('Real QuizArena features that work together.')}
        </p>

        <div className="g3" id="ft">
          {FEATURES.map((feature) => (
            <div
              key={feature.title}
              className="pn fc"
              style={{ borderTop: `18px solid var(${feature.color})` }}
            >
              <h3>{t(feature.title)}</h3>
              <p>{t(feature.description)}</p>
            </div>
          ))}
        </div>

        <h3 style={{ margin: '64px 0 0' }}>{t('See it in action')}</h3>

        <div className="pvt" role="tablist" id="pvt">
          {PRODUCT_TABS.map((tab) => (
            <button
              key={tab.key}
              role="tab"
              type="button"
              aria-selected={activeTab === tab.key}
              onClick={() => setActiveTab(tab.key)}
            >
              {t(tab.label)}
            </button>
          ))}
        </div>

        <div className="pn" id="pvp" style={{ padding: 20 }}>
          <ProductPreview tab={activeTab} />
        </div>
      </div>
    </section>
  );
}
