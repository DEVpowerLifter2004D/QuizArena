import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';

type TimeFilter = '7d' | '30d' | 'all';

interface Topic {
  name: string;
  accuracy: number;
}

interface Activity {
  type: string;
  title: string;
  score: string;
  time: string;
}

const MOCK_TOPICS: Topic[] = [
  { name: 'REST API', accuracy: 48 },
  { name: 'Authentication', accuracy: 61 },
  { name: 'HTTP Protocol', accuracy: 72 },
  { name: 'C# Basics', accuracy: 91 },
];

const MOCK_ACTIVITIES: Activity[] = [
  { type: 'test', title: 'Test REST API', score: '78%', time: 'Hôm nay' },
  { type: 'practice', title: 'Practice HTTP Protocol', score: '91%', time: 'Hôm qua' },
  { type: 'exam', title: 'Exam #03', score: '72%', time: '24/08' },
  { type: 'flashcard', title: 'Flashcards Authentication', score: '18 / 20 đã thuộc', time: '23/08' },
];

export default function AnalyticsPage() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<TimeFilter>('7d');

  const totalQuestions = 248;
  const accuracy = 78;
  const streak = 6;
  const studyHours = 12;

  return (
    <AppLayout>
      <div className="analytics-page">
        <style>{analyticsCSS}</style>

        <div className="analytics-header">
          <h1 className="analytics-title">
            <span className="material-symbols-outlined">bar_chart</span>
            Thống kê học tập
          </h1>
        </div>

        <div className="analytics-summary">
          <div className="analytics-card">
            <span className="analytics-card-value">{totalQuestions}</span>
            <span className="analytics-card-label">Tổng câu đã làm</span>
          </div>
          <div className="analytics-card analytics-card--accent">
            <span className="analytics-card-value">{accuracy}%</span>
            <span className="analytics-card-label">Độ chính xác</span>
          </div>
          <div className="analytics-card analytics-card--fire">
            <span className="analytics-card-value">{streak} 🔥</span>
            <span className="analytics-card-label">Chuỗi học</span>
          </div>
          <div className="analytics-card">
            <span className="analytics-card-value">{studyHours} giờ</span>
            <span className="analytics-card-label">Thời gian học</span>
          </div>
        </div>

        <div className="analytics-section">
          <div className="analytics-section-header">
            <h2 className="analytics-section-title">
              <span className="material-symbols-outlined">trending_up</span>
              Tiến độ của bạn
            </h2>
            <div className="analytics-filters">
              {(['7d', '30d', 'all'] as TimeFilter[]).map(f => (
                <button
                  key={f}
                  className={`analytics-filter ${filter === f ? 'active' : ''}`}
                  onClick={() => setFilter(f)}
                >
                  {f === '7d' ? '7 ngày' : f === '30d' ? '30 ngày' : 'Tất cả'}
                </button>
              ))}
            </div>
          </div>
          <div className="analytics-chart">
            <div className="analytics-chart-placeholder">
              <svg viewBox="0 0 400 120" className="analytics-chart-svg">
                <defs>
                  <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FF4D3D" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="#FF4D3D" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M0,100 C30,95 60,80 100,70 C140,60 170,55 200,40 C230,25 260,35 300,30 C340,25 370,20 400,15 L400,120 L0,120 Z"
                  fill="url(#chartGrad)"
                />
                <path
                  d="M0,100 C30,95 60,80 100,70 C140,60 170,55 200,40 C230,25 260,35 300,30 C340,25 370,20 400,15"
                  fill="none"
                  stroke="#FF4D3D"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="400" cy="15" r="4" fill="#FF4D3D" />
              </svg>
              <div className="analytics-chart-labels">
                <span>T2</span>
                <span>T3</span>
                <span>T4</span>
                <span>T5</span>
                <span>T6</span>
                <span>T7</span>
                <span>CN</span>
              </div>
            </div>
          </div>
        </div>

        <div className="analytics-section">
          <h2 className="analytics-section-title">
            <span className="material-symbols-outlined">warning</span>
            Chủ đề cần cải thiện
          </h2>
          <div className="analytics-topics">
            {MOCK_TOPICS.map(topic => {
              const color = topic.accuracy < 50 ? '#EF4444' : topic.accuracy < 70 ? '#FBBF24' : '#22C55E';
              return (
                <div key={topic.name} className="analytics-topic">
                  <div className="analytics-topic-info">
                    <span className="analytics-topic-name">{topic.name}</span>
                    <span className="analytics-topic-pct" style={{ color }}>{topic.accuracy}%</span>
                  </div>
                  <div className="analytics-topic-bar">
                    <div style={{ width: `${topic.accuracy}%`, background: color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="analytics-section analytics-recommendation">
          <h2 className="analytics-section-title">
            <span className="material-symbols-outlined">lightbulb</span>
            Gợi ý cho bạn
          </h2>
          <p className="analytics-rec-text">
            Bạn đang yếu ở chủ đề <strong>REST API</strong>.
            Bạn đã sai 12 trong 25 câu.
          </p>
          <button
            className="analytics-btn analytics-btn--primary"
            onClick={() => navigate('/quiz-sets')}
          >
            <span className="material-symbols-outlined">local_fire_department</span>
            Ôn REST API
          </button>
        </div>

        <div className="analytics-section">
          <h2 className="analytics-section-title">
            <span className="material-symbols-outlined">history</span>
            Hoạt động gần đây
          </h2>
          <div className="analytics-activities">
            {MOCK_ACTIVITIES.map((act, i) => (
              <div key={i} className="analytics-activity">
                <span className="analytics-activity-icon material-symbols-outlined">
                  {act.type === 'test' ? 'quiz' : act.type === 'practice' ? 'school' : act.type === 'exam' ? 'emoji_events' : 'style'}
                </span>
                <div className="analytics-activity-info">
                  <span className="analytics-activity-title">{act.title}</span>
                  <span className="analytics-activity-score">{act.score}</span>
                </div>
                <span className="analytics-activity-time">{act.time}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

const analyticsCSS = `
.analytics-page {
  padding: 24px;
  max-width: 1100px;
  margin: 0 auto;
}
.analytics-page .material-symbols-outlined { font-size: 20px; }

.analytics-header {
  margin-bottom: 24px;
}
.analytics-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 26px;
  font-weight: 700;
  color: #fff;
}

.analytics-summary {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 32px;
}
.analytics-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 20px;
  border-radius: 16px;
  border: 1px solid rgba(255,255,255,0.06);
  background: rgba(255,255,255,0.03);
}
.analytics-card--accent {
  border-color: rgba(255,77,61,0.2);
  background: rgba(255,77,61,0.06);
}
.analytics-card--fire {
  border-color: rgba(251,191,36,0.2);
  background: rgba(251,191,36,0.06);
}
.analytics-card-value {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 32px;
  font-weight: 700;
  color: #fff;
}
.analytics-card-label {
  font-size: 13px;
  color: #888;
}

.analytics-section {
  margin-bottom: 28px;
}
.analytics-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.analytics-section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 18px;
  font-weight: 700;
  color: #fff;
  margin-bottom: 16px;
}
.analytics-section-header .analytics-section-title { margin-bottom: 0; }

.analytics-filters {
  display: flex;
  gap: 6px;
}
.analytics-filter {
  padding: 6px 14px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(255,255,255,0.03);
  color: #888;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
  font-family: inherit;
}
.analytics-filter:hover { background: rgba(255,255,255,0.06); color: #ccc; }
.analytics-filter.active {
  background: rgba(255,77,61,0.12);
  border-color: rgba(255,77,61,0.3);
  color: #FF4D3D;
}

.analytics-chart {
  padding: 24px;
  border-radius: 16px;
  border: 1px solid rgba(255,255,255,0.06);
  background: rgba(255,255,255,0.03);
}
.analytics-chart-placeholder {
  position: relative;
}
.analytics-chart-svg {
  width: 100%;
  height: auto;
}
.analytics-chart-labels {
  display: flex;
  justify-content: space-between;
  padding: 8px 0 0;
  font-size: 12px;
  color: #555;
}

.analytics-topics {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.analytics-topic {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 18px;
  border-radius: 12px;
  border: 1px solid rgba(255,255,255,0.06);
  background: rgba(255,255,255,0.03);
}
.analytics-topic-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.analytics-topic-name {
  font-size: 14px;
  font-weight: 600;
  color: #ccc;
}
.analytics-topic-pct {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 700;
}
.analytics-topic-bar {
  height: 6px;
  border-radius: 3px;
  background: rgba(255,255,255,0.06);
  overflow: hidden;
}
.analytics-topic-bar > div {
  height: 100%;
  border-radius: 3px;
  transition: width 0.4s ease;
}

.analytics-recommendation {
  padding: 24px;
  border-radius: 16px;
  border: 1px solid rgba(255,77,61,0.15);
  background: rgba(255,77,61,0.04);
}
.analytics-rec-text {
  font-size: 15px;
  color: #aaa;
  line-height: 1.6;
  margin-bottom: 16px;
}
.analytics-rec-text strong { color: #FF4D3D; }

.analytics-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border-radius: 10px;
  border: none;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
  font-family: inherit;
}
.analytics-btn--primary {
  background: linear-gradient(135deg, #FF4D3D, #FF6B5E);
  color: #fff;
}
.analytics-btn--primary:hover { filter: brightness(1.1); }

.analytics-activities {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.analytics-activity {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 10px;
  border: 1px solid rgba(255,255,255,0.04);
  background: rgba(255,255,255,0.02);
}
.analytics-activity-icon {
  font-size: 18px;
  color: #888;
}
.analytics-activity-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.analytics-activity-title {
  font-size: 14px;
  font-weight: 500;
  color: #ccc;
}
.analytics-activity-score {
  font-size: 12px;
  color: #22C55E;
}
.analytics-activity-time {
  font-size: 12px;
  color: #555;
}
`;
