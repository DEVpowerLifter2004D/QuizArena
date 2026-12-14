/* ── FAQSection ──
   Accordion of frequently asked questions. Each item opens independently,
   matching the approved source.
────────────────────────────────────────────────────────────── */

import { useState } from 'react';
import { Mascot } from '@/shared/components/ui/Mascot';
import { FAQ } from '@/features/landing/data';
import type { FAQItem } from '@/features/landing/types';

interface FaqItemProps {
  item: FAQItem;
  index: number;
}

function FaqItem({ item, index }: FaqItemProps) {
  const [isOpen, setIsOpen] = useState(false);
  const questionId = `q${index}`;
  const answerId = `a${index}`;

  return (
    <div className="fq">
      <button
        id={questionId}
        type="button"
        aria-expanded={isOpen}
        aria-controls={answerId}
        onClick={() => setIsOpen((open) => !open)}
      >
        {item.question}
        <span>+</span>
      </button>
      <div
        className={`fa${isOpen ? ' o' : ''}`}
        id={answerId}
        role="region"
        aria-labelledby={questionId}
      >
        <p>{item.answer}</p>
      </div>
    </div>
  );
}

export function FAQSection() {
  return (
    <section id="faq" style={{ background: 'var(--art)' }}>
      <div className="w">
        <div className="g2" style={{ alignItems: 'start' }}>
          <div>
            <h2>Questions, answered</h2>
            <Mascot mascotId="memo" alt="Memo mascot" style={{ width: '60%' }} />
          </div>
          <div id="fqs">
            {FAQ.map((item, i) => (
              <FaqItem key={item.question} item={item} index={i} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
