/* ── GoalsSection ──
   Milestone / goal cards on the yellow band.
────────────────────────────────────────────────────────────── */

import { MILESTONES } from '@/features/landing/data';

export function GoalsSection() {
  return (
    <section className="ye" id="goals">
      <div className="w">
        <h2>Milestones that matter</h2>
        <p className="lead" style={{ color: 'var(--ink)', marginBottom: 36 }}>
          Goals you can aim for. These are examples, not earned badges.
        </p>

        <div className="g3" id="bd">
          {MILESTONES.map((milestone) => (
            <div key={milestone.label} className="bd">
              <s style={{ '--c': `var(${milestone.color})` }}>{milestone.icon}</s>
              <h3 style={{ fontSize: 26 }}>{milestone.label}</h3>
              <span className="chip" style={{ background: 'var(--pp)' }}>
                Goal
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
