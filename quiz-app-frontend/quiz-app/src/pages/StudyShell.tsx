import { useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

interface StudyMenuItem {
  key: string;
  icon: string;
  label: string;
  primary: boolean;
}

const STUDY_MAIN: StudyMenuItem[] = [
  { key: 'learn', icon: 'menu_book', label: 'Học', primary: true },
  { key: 'cards', icon: 'style', label: 'Thẻ ghi nhớ', primary: true },
  { key: 'test', icon: 'fact_check', label: 'Kiểm tra', primary: true },
  { key: 'exam', icon: 'description', label: 'Đề thi', primary: true },
];

const STUDY_EXTRA: StudyMenuItem[] = [
  { key: 'smart', icon: 'local_fire_department', label: 'Ôn lại câu sai', primary: false },
  { key: 'stats', icon: 'bar_chart', label: 'Thống kê', primary: false },
];

interface StudyShellProps {
  activeKey: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
  progress?: number;
  progressLabel?: string;
  headerExtra?: ReactNode;
  styles?: string;
  onBeforeNavigate?: (go: () => void) => void | Promise<void>;
  saveNotice?: ReactNode;
}

export default function StudyShell({
  activeKey,
  title,
  subtitle,
  children,
  progress,
  progressLabel,
  headerExtra,
  styles,
  onBeforeNavigate,
  saveNotice,
}: StudyShellProps) {
  const navigate = useNavigate();
  const { quizSetId } = useParams();
  const [studyOpen, setStudyOpen] = useState(false);

  const routeFor = (key: string): string => {
    switch (key) {
      case 'learn': return `/quiz/${quizSetId}`;
      case 'cards': return `/flashcard/${quizSetId}`;
      case 'test': return `/test/${quizSetId}`;
      case 'exam': return `/exam/${quizSetId}`;
      case 'smart': return `/smart-practice/${quizSetId}`;
      case 'stats': return '/analytics';
      default: return `/quiz/${quizSetId}`;
    }
  };

  const onStudyItem = (item: StudyMenuItem) => {
    setStudyOpen(false);
    const go = () => navigate(routeFor(item.key));
    if (onBeforeNavigate) void onBeforeNavigate(go); else go();
  };

  const activeItem =
    [...STUDY_MAIN, ...STUDY_EXTRA].find(item => item.key === activeKey) || STUDY_MAIN[0];
  const buttonLabel = activeKey === 'learn' ? 'Học' : activeItem.label;

  return (
    <div className="qp-page">
      <style>{studyShellCSS}</style>
      {styles && <style>{styles}</style>}
      {saveNotice}

      <header className="qp-topbar">
        <div className="qp-topbar-left">
          <button
            type="button"
            className={`qp-study-btn ${studyOpen ? 'active' : ''}`}
            onClick={() => setStudyOpen(o => !o)}
            aria-haspopup="menu"
          >
            <span className="material-symbols-outlined">{activeKey === 'learn' ? 'menu_book' : activeItem.icon}</span>
            {buttonLabel}
            <span className="material-symbols-outlined qp-chev">{studyOpen ? 'expand_less' : 'expand_more'}</span>
          </button>

          {studyOpen && (
            <nav className="qp-mega" aria-label="Học">
              <div className="qp-mega-head">
                <span className="material-symbols-outlined">school</span>
                Học tập
              </div>
              <div className="qp-mega-main">
                {STUDY_MAIN.map(item => (
                  <button
                    key={item.key}
                    type="button"
                    className={`qp-mega-item ${activeKey === item.key ? 'active' : ''}`}
                    onClick={() => onStudyItem(item)}
                  >
                    <span className="material-symbols-outlined">{item.icon}</span>
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="qp-mega-divider" />
              <div className="qp-mega-extra">
                {STUDY_EXTRA.map(item => (
                  <button
                    key={item.key}
                    type="button"
                    className={`qp-mega-item qp-mega-item--sm ${activeKey === item.key ? 'active' : ''}`}
                    onClick={() => onStudyItem(item)}
                  >
                    <span className="material-symbols-outlined">{item.icon}</span>
                    {item.label}
                  </button>
                ))}
              </div>
            </nav>
          )}
        </div>

        <div className="qp-top-center">
          <div className="qp-mode-title">
            {title}
            {subtitle && <span className="qp-mode-subtitle">{subtitle}</span>}
          </div>
          {typeof progress === 'number' && progressLabel && (
            <div className="qp-top-progress">
              <div className="qp-progress-track">
                <div className="qp-progress-bar" style={{ width: `${progress}%` }} />
              </div>
              <span className="qp-top-progress-label">{progressLabel}</span>
            </div>
          )}
        </div>

        <div className="qp-topbar-right">
          {headerExtra}
          <button type="button" className="qp-btn qp-btn--icon" onClick={() => { const go = () => navigate('/quiz-sets'); if (onBeforeNavigate) void onBeforeNavigate(go); else go(); }} aria-label="Đóng">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
      </header>

      <div className="qp-content">
        {children}
      </div>
    </div>
  );
}

const studyShellCSS = `
.qp-page {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  min-height: 0;
  background: radial-gradient(120% 90% at 50% 0%, rgba(255,77,61,0.06), transparent 55%), #0A0A0A;
  color: #e5e5e5;
  font-family: 'Plus Jakarta Sans', sans-serif;
  overflow: hidden;
}
.qp-page * { box-sizing: border-box; }
.qp-page .material-symbols-outlined { font-size: 20px; }

/* ── Top bar ── */
.qp-topbar {
  position: relative;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-shrink: 0;
  height: 64px;
  padding: 0 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.09);
  background: rgba(10, 10, 10, 0.75);
  backdrop-filter: blur(18px);
}
.qp-topbar-left {
  position: relative;
  display: flex;
  align-items: center;
}
.qp-study-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 16px;
  border-radius: 12px;
  border: 1px solid rgba(255, 77, 61, 0.4);
  background: rgba(255, 77, 61, 0.12);
  color: #ff7a6b;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}
.qp-study-btn:hover,
.qp-study-btn.active {
  background: rgba(255, 77, 61, 0.22);
  border-color: rgba(255, 77, 61, 0.7);
  box-shadow: 0 0 18px rgba(255, 77, 61, 0.3);
}
.qp-study-btn .qp-chev { font-size: 16px; transition: transform 0.2s ease; }
.qp-study-btn .material-symbols-outlined { font-size: 18px; }

/* ── Center (mode title + progress) ── */
.qp-top-center {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  max-width: 600px;
  margin: 0 auto;
}
.qp-mode-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 15px;
  font-weight: 700;
  color: #ffffff;
  white-space: nowrap;
}
.qp-mode-subtitle {
  font-family: 'Plus Jakarta Sans', sans-serif;
  font-size: 12px;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.5);
  overflow: hidden;
  text-overflow: ellipsis;
}
.qp-top-center .qp-top-progress {
  width: 100%;
  max-width: 420px;
  margin: 0;
}

/* ── Top progress ── */
.qp-top-progress {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 14px;
}
.qp-progress-track {
  flex: 1;
  height: 5px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 3px;
  overflow: hidden;
}
.qp-progress-bar {
  height: 100%;
  background: linear-gradient(90deg, #FF4D3D, #FF6B5E);
  border-radius: 3px;
  transition: width 0.3s ease;
  box-shadow: 0 0 12px rgba(255, 77, 61, 0.5);
}
.qp-top-progress-label {
  flex-shrink: 0;
  font-size: 12.5px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.5);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.qp-top-progress-label b {
  color: #ffffff;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 15px;
}

/* ── Mega menu ── */
.qp-mega {
  position: absolute;
  top: calc(100% + 10px);
  left: 0;
  width: 264px;
  display: flex;
  flex-direction: column;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 16px;
  background: rgba(15, 15, 15, 0.96);
  backdrop-filter: blur(20px);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 77, 61, 0.08);
  padding: 12px;
  animation: qpMenuIn 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes qpMenuIn {
  from { opacity: 0; transform: translateY(-6px); }
  to { opacity: 1; transform: translateY(0); }
}
.qp-mega-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px 10px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: rgba(255, 255, 255, 0.4);
}
.qp-mega-head .material-symbols-outlined { font-size: 16px; color: #FF4D3D; }
.qp-mega-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.qp-mega-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 12px;
  border-radius: 10px;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.75);
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  text-align: left;
  transition: background 0.18s ease, color 0.18s ease;
}
.qp-mega-item .material-symbols-outlined { font-size: 19px; color: rgba(255, 255, 255, 0.5); }
.qp-mega-item:hover { background: rgba(255, 255, 255, 0.06); color: #ffffff; }
.qp-mega-item.active {
  background: rgba(255, 77, 61, 0.14);
  color: #ff8a7c;
}
.qp-mega-item.active .material-symbols-outlined { color: #FF4D3D; }
.qp-mega-divider {
  height: 1px;
  margin: 10px 4px;
  background: rgba(255, 255, 255, 0.09);
}
.qp-mega-extra {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.qp-mega-item--sm {
  font-size: 13px;
  font-weight: 500;
  padding: 9px 12px;
  color: rgba(255, 255, 255, 0.55);
}
.qp-mega-item--sm .material-symbols-outlined { font-size: 17px; }

/* ── Top right controls ── */
.qp-topbar-right {
  display: flex;
  align-items: center;
  gap: 10px;
}
.qp-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.75);
  cursor: pointer;
  font-family: 'Space Grotesk', sans-serif;
  transition: background 0.2s ease, color 0.2s ease;
}
.qp-btn--icon {
  width: 40px;
  height: 40px;
  border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
}
.qp-btn--icon:hover,
.qp-btn--icon.active { background: rgba(255, 77, 61, 0.16); color: #ffffff; border-color: rgba(255, 77, 61, 0.45); }

/* ── Content ── */
.qp-content {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* ── Responsive ── */
@media (max-width: 760px) {
  .qp-topbar { padding: 0 14px; gap: 10px; }
  .qp-mode-subtitle { display: none; }
  .qp-mega { width: 240px; }
}
`;
