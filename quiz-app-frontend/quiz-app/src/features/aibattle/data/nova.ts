export const NOVA = {
  name: 'NOVA',
  role: 'Competitive AI Opponent',
  tagline: 'I read your material. Now let’s see if you did.',
  avatarEmoji: '🤖',
  accent: '#6d5bff',
  accentSoft: '#9d8cff',
} as const;

const pick = (lines: string[]): string =>
  lines[Math.floor(Math.random() * lines.length)] ?? '';

const fill = (template: string, vars: Record<string, string | number> = {}): string =>
  Object.entries(vars).reduce(
    (acc, [key, value]) => acc.replace(new RegExp(`\\{${key}\\}`, 'g'), String(value)),
    template,
  );

export const novaSpeech = {
  battleStart: (topic: string) =>
    pick([
      'Battle field: {topic}. I wrote the questions — you fight the answers.',
      'Your material became my weapons. Show me what you kept.',
      'The scope is {topic}. Don’t embarrass your lesson.',
      'I studied {topic} harder than you did. Prove me wrong.',
    ]).replace(new RegExp(`\\{topic\\}`, 'g'), topic),

  correct: () =>
    pick([
      'Correct. Don’t let it go to your head.',
      'You got that one. I’m keeping score.',
      'Fine. One point. The arena remembers.',
      'Right answer. The material isn’t wasted on you.',
      'Lucky guess — or so I’ll claim.',
    ]),

  streak: (streak: number) =>
    fill(pick([
      '{streak} in a row. Impressive. Keep going.',
      'A {streak}-streak? I’m adjusting the difficulty.',
      '{streak} straight. The next one hurts.',
      'You’re on fire. I logged that.',
    ]), { streak }),

  wrong: () =>
    pick([
      'Wrong. Your material just betrayed you.',
      'That one bites. Back to the books.',
      'Incorrect. I study these pages every night.',
      'Mistake noted. NOVA never forgets.',
      'Not the answer I planted. Tsk.',
    ]),

  slow: () =>
    pick([
      'Too slow. The timer doesn’t respect you.',
      'Out of time. I allowed exactly that much.',
      'You hesitated — and I won that second.',
      'Clock ran out. Next one, faster.',
    ]),

  battleComplete: () =>
    pick([
      'Battle logged. Let’s see if you deserve a rematch.',
      'I’ve archived your performance. NOVA keeps records.',
      'That was the whole challenge. Face your score.',
    ]),

  challengeAgain: () =>
    pick([
      'Same material, fresh questions. I regenerated the field.',
      'New questions from the same pages. Don’t get comfortable.',
      'Rematch accepted. I already reset my traps.',
    ]),

  reviewReady: () =>
    pick([
      'Here’s where you bled points. Learn it or lose it.',
      'Strength and weakness — I measured both.',
      'Review time. NOVA graded every answer.',
    ]),

  generationComplete: () =>
    pick([
      'Battlefield ready.',
      'Questions locked in.',
      'Arena configured.',
    ]),
};

export function novaLoadingLine(step: 'analyze' | 'generate'): string {
  return step === 'analyze'
    ? 'Reading your material and mapping its weak points…'
    : 'Generating questions you haven’t seen — yet.';
}

/** Fallback lines when the backend has no reaction text to show. */
export function novaFallbackReaction(isCorrect: boolean, streak: number): string {
  if (!isCorrect) return novaSpeech.wrong();
  if (streak >= 3) return novaSpeech.streak(streak);
  return novaSpeech.correct();
}

export default NOVA;