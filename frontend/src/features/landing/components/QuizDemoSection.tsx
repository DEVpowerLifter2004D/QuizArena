/* ── QuizDemoSection ──
   Interactive quiz demo with answer options.
────────────────────────────────────────────────────────────── */

import { useCallback, useState } from 'react';

const QUESTION = 'Which process turns light into stored chemical energy?';
const OPTIONS = ['Respiration', 'Photosynthesis', 'Fermentation', 'Osmosis'];
const CORRECT_INDEX = 1;
const CORRECT_MESSAGE = 'Correct. Chlorophyll captures light to build glucose.';
const WRONG_MESSAGE = 'Not quite. Respiration releases energy; it does not store it. Try again.';

export function QuizDemoSection() {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string>('');

  const handleOption = useCallback((index: number) => {
    setSelectedIndex(index);
    setFeedback(index === CORRECT_INDEX ? CORRECT_MESSAGE : WRONG_MESSAGE);
  }, []);

  return (
    <section id="quiz">
      <div className="w">
        <div className="g2">
          <div>
            <h2>Learn through every question</h2>
            <p className="lead">Answer, get the reason, move on. Try the demo.</p>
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
              <b>Quiz Learning</b>
              <span className="chip">Demo</span>
            </div>
            <p className="m">Question 3 of 10</p>
            <div className="bar">
              <i style={{ width: '30%' }} />
            </div>
            <h3 style={{ fontSize: 28 }}>{QUESTION}</h3>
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
                  {opt}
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
