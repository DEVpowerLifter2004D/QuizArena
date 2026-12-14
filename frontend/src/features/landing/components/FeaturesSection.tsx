/* ── FeaturesSection ──
   Feature grid plus the tabbed "See it in action" product preview.
────────────────────────────────────────────────────────────── */

import { Fragment, useState } from 'react';
import type { ReactNode } from 'react';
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
  const label = PRODUCT_TABS.find((item) => item.key === tab)?.label ?? '';

  let body: ReactNode;

  if (tab === 'quiz') {
    body = (
      <>
        <b>Question 3 of 10</b>
        <div className="bar">
          <i style={{ width: '30%' }} />
        </div>
        <b style={{ fontSize: 22 }}>What does a mitochondrion produce?</b>
        <div className="opt">Protein</div>
        <div className="opt ok">ATP energy</div>
        <div className="opt">Chlorophyll</div>
      </>
    );
  } else if (tab === 'srs') {
    body = (
      <>
        <div
          className="pn"
          style={{ textAlign: 'center', fontSize: 30, fontWeight: 800, padding: 40 }}
        >
          Photosynthesis?
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {SRS_ACTIONS.map(([actionLabel, interval, color]) => (
            <span
              key={actionLabel}
              className="btn"
              style={{ background: `var(${color})`, color: 'var(--ink)', fontSize: 15 }}
            >
              {actionLabel} · {interval}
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
              {name} · {value}%
            </b>
            <div className="bar">
              <i style={{ width: `${value}%` }} />
            </div>
          </Fragment>
        ))}
        <p className="m">Sample mastery values.</p>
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
          <span>You 120</span>
          <span className="chip">0:12</span>
          <span>NOVA 90</span>
        </div>
        <div className="bar">
          <i style={{ width: '57%', background: 'var(--bl)' }} />
        </div>
        <b style={{ fontSize: 22 }}>Which gas do plants absorb?</b>
        <div className="opt ok">Carbon dioxide</div>
        <div className="opt">Nitrogen</div>
      </>
    );
  }

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
        <b>{label}</b>
        <span className="chip">Demo · Illustration</span>
      </div>
      <div className="pvb">{body}</div>
    </>
  );
}

export function FeaturesSection() {
  const [activeTab, setActiveTab] = useState<ProductTab>('quiz');

  return (
    <section id="features">
      <div className="w">
        <h2>Intelligent learning</h2>
        <p className="lead" style={{ marginBottom: 36 }}>
          Real QuizArena features that work together.
        </p>

        <div className="g3" id="ft">
          {FEATURES.map((feature) => (
            <div
              key={feature.title}
              className="pn fc"
              style={{ borderTop: `18px solid var(${feature.color})` }}
            >
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </div>
          ))}
        </div>

        <h3 style={{ margin: '64px 0 0' }}>See it in action</h3>

        <div className="pvt" role="tablist" id="pvt">
          {PRODUCT_TABS.map((tab) => (
            <button
              key={tab.key}
              role="tab"
              type="button"
              aria-selected={activeTab === tab.key}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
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
