/* ── QuizDemoSection ──
   Interactive quiz demo with answer options.
────────────────────────────────────────────────────────────── */

import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

const QUESTION = 'Which process turns light into stored chemical energy?';
const OPTIONS = ['Respiration', 'Photosynthesis', 'Fermentation', 'Osmosis'];
const CORRECT_INDEX = 1;
const CORRECT_MESSAGE = 'Correct. Chlorophyll captures light to build glucose.';
const WRONG_MESSAGE = 'Not quite. Respiration releases energy; it does not store it. Try again.';

export function QuizDemoSection() {
  const { t } = useTranslation();
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [feedbackKey, setFeedbackKey] = useState<'correct' | 'wrong' | null>(null);

  const handleOption = useCallback((index: number) => {
    setSelectedIndex(index);
    setFeedbackKey(index === CORRECT_INDEX ? 'correct' : 'wrong');
  }, []);

  const feedback = feedbackKey === 'correct' ? t(CORRECT_MESSAGE) : feedbackKey === 'wrong' ? t(WRONG_MESSAGE) : '';

  return (
    <section id="quiz">
      <div className="w">
        <div className="g2">
          <div>
            <h2>{t('Learn through every question')}</h2>
            <p className="lead">{t('Answer, get the reason, move on. Try the demo.')}</p>
          </div>

          <div className="pn qp">
            <div
              className="hd"
              style={{
                background: 'var(--vi)',
                color: '#fff',
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <b>{t('Quiz Learning')}</b>
              <span className="chip">{t('Demo')}</span>
            </div>
            <p className="m">{t('QuizDemo.progress', { current: 3, total: 10 })}</p>
            <div className="bar">
              <i style={{ width: '30%' }} />
            </div>
            <h3 style={{ fontSize: 28 }}>{t(QUESTION)}</h3>
            <div id="qo">
              {OPTIONS.map((opt, i) => (
                <button
                  key={opt}
                  className={`opt ${
                    selectedIndex === i ? (i === CORRECT_INDEX ? 'ok' : 'no') : ''
                  }`.trim()}
                  onClick={() => handleOption(i)}
                  data-i={i}
                >
                  {t(opt)}
                </button>
              ))}
            </div>
            <p id="qf" className="m" style={{ minHeight: 44 }}>
              {feedback}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
