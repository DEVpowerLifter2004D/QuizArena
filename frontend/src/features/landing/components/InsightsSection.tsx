/* ── InsightsSection ──
   Learning insight preview cards.
────────────────────────────────────────────────────────────── */

import { INSIGHTS } from '@/features/landing/data';

export function InsightsSection() {
  return (
    <section id="insights">
      <div className="w">
        <h2>Learning insights</h2>

        <div className="g3" id="in" style={{ marginTop: 32 }}>
          {INSIGHTS.map((insight) => (
            <div
              key={insight.title}
              className="pn fc"
              style={{ borderTop: `18px solid var(${insight.color})` }}
            >
              <span className="chip" style={{ alignSelf: 'flex-start' }}>
                Preview
              </span>
              <h3>{insight.title}</h3>
              <p>{insight.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
