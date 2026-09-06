import type { ReactNode } from 'react';

export type StudyNavState = 'current' | 'correct' | 'wrong' | 'unanswered' | 'bookmarked';

export interface StudyNavItem {
  label: string;
  state: StudyNavState;
  target: number;
}

export interface StudyChip {
  label: string;
  tone?: 'default' | 'warn';
}

export interface StudyStat {
  icon: string;
  value: string | number;
  tone?: 'ok' | 'no' | 'default';
}

interface StudySidebarProps {
  kicker: string;
  title: string;
  chips?: StudyChip[];
  stats?: StudyStat[];
  navTitle: string;
  items: StudyNavItem[];
  onJump: (i: number) => void;
  children?: ReactNode;
  styles?: string;
}

export default function StudySidebar({
  kicker,
  title,
  chips = [],
  stats = [],
  navTitle,
  items,
  onJump,
  children,
  styles,
}: StudySidebarProps) {
  return (
    <aside className="stsb">
      {styles && <style>{styles}</style>}
      <div>
        <span className="stsb-kicker">{kicker}</span>
        <h2 className="stsb-title">{title}</h2>
        {chips.length > 0 && (
          <div className="stsb-chips">
            {chips.map((c, i) => (
              <span key={i} className={`stsb-chip ${c.tone === 'warn' ? 'stsb-chip--warn' : ''}`}>
                {c.label}
              </span>
            ))}
          </div>
        )}
        {stats.length > 0 && (
          <div className="stsb-stats">
            {stats.map((s, i) => (
              <span key={i} className={`stsb-stat stsb-stat--${s.tone || 'default'}`}>
                {s.icon && <span className="material-symbols-outlined">{s.icon}</span>}
                {s.value}
              </span>
            ))}
          </div>
        )}
      </div>

      <div>
        <p className="stsb-nav-title">{navTitle}</p>
        <div className="stsb-nav-grid">
          {items.map(item => (
            <button
              key={item.target}
              type="button"
              className={`stsb-nav stsb-nav--${item.state}`}
              onClick={() => onJump(item.target)}
              aria-label={`Câu ${item.target + 1}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        {children}
      </div>
    </aside>
  );
}

export const studySidebarCSS = `
.stsb {
  width: 280px;
  flex-shrink: 0;
  border-right: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.015);
  padding: 22px 16px;
  display: flex;
  flex-direction: column;
  gap: 24px;
  overflow-y: auto;
  scrollbar-width: thin;
}
.stsb-kicker {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(255, 122, 107, 0.85);
}
.stsb-title {
  margin: 6px 0 0;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 19px;
  font-weight: 700;
  line-height: 1.3;
  color: #ffffff;
  word-break: break-word;
}
.stsb-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}
.stsb-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: rgba(255, 255, 255, 0.65);
}
.stsb-chip--warn {
  background: rgba(255, 140, 0, 0.2);
  color: #ff8c00;
}
.stsb-stats {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px dashed rgba(255, 255, 255, 0.1);
}
.stsb-stat {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 15px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.45);
  font-variant-numeric: tabular-nums;
}
.stsb-stat .material-symbols-outlined { font-size: 18px; }
.stsb-stat--ok { color: #4ade80; }
.stsb-stat--no { color: #ff6b5e; }
.stsb-nav-title {
  margin: 0 0 10px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.4);
}
.stsb-nav-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 7px;
}
.stsb-nav {
  aspect-ratio: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
  color: rgba(255, 255, 255, 0.55);
  font-family: 'Space Grotesk', sans-serif;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
  padding: 0;
}
.stsb-nav:hover {
  border-color: rgba(255, 77, 61, 0.45);
  color: #ffffff;
  transform: translateY(-1px);
}
.stsb-nav--current {
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
  border-color: rgba(255, 77, 61, 0.7);
  color: #ffffff;
  box-shadow: 0 0 16px rgba(255, 77, 61, 0.4);
}
.stsb-nav--correct {
  background: rgba(34, 197, 94, 0.14);
  border-color: rgba(74, 222, 128, 0.4);
  color: #86efac;
}
.stsb-nav--wrong {
  background: rgba(255, 77, 61, 0.14);
  border-color: rgba(255, 77, 61, 0.42);
  color: #fca5a5;
}
.stsb-nav--bookmarked {
  background: rgba(251, 191, 36, 0.15);
  border-color: rgba(251, 191, 36, 0.4);
  color: #fcd34d;
}
.stsb-legend {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 14px;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.45);
}
.stsb-legend span {
  display: flex;
  align-items: center;
  gap: 6px;
}
.stsb-dot {
  width: 8px;
  height: 8px;
  border-radius: 3px;
  display: inline-block;
}
.stsb-dot--current {
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
}
.stsb-dot--correct { background: rgba(74, 222, 128, 0.8); }
.stsb-dot--wrong { background: rgba(255, 77, 61, 0.8); }
.stsb-dot--unanswered { background: rgba(255, 255, 255, 0.15); }
.stsb-dot--bookmarked { background: #fbbf24; }
.stsb-counts {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.45);
  padding-top: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  margin-top: 14px;
}
.stsb-counts b { color: #ffffff; font-family: 'Space Grotesk', sans-serif; }

@media (max-width: 860px) {
  .stsb { display: none; }
}
`;
