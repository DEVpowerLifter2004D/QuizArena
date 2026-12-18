/* ── Landing Page Data ──
   All content extracted from the approved Landing Page (quizarena-landing-source/index.html).
   Edit here to update landing page text content.
────────────────────────────────────────────────────────────── */

import type {
  MascotKey,
  LearningType,
  Island,
  Milestone,
  Challenge,
  Insight,
  CardFace,
  FeatureCard,
  FAQItem,
  NavLink,
  MascotData,
  ProductTab,
} from '../types';

/* ── Mascot assets ── */
export const MASCOT_ASSETS: Record<MascotKey, string> = {
  quizzy: '/assets/quizzy.webp',
  memo: '/assets/memo.webp',
  brainy: '/assets/brainy.webp',
  scout: '/assets/scout.webp',
  nova: '/assets/nova.webp',
  clash: '/assets/clash.webp',
};

export const LOGO_ICON = '/assets/logo-icon.webp';
export const NAVICON = '/assets/navicon.webp';
export const LOGO_FULL = '/assets/logo-full.webp';

/* ── Navigation ── */
export const NAV_LINKS: NavLink[] = [
  { label: 'Paths', href: '#paths' },
  { label: 'Fieldbook', href: '#fieldbook' },
  { label: 'Map', href: '#map' },
  { label: 'Features', href: '#features' },
  { label: 'Quests', href: '#quests' },
  { label: 'FAQ', href: '#faq' },
];

/* ── Hero ── */
export const HERO_TAGLINE = 'Learn. Battle. Level Up.';
export const HERO_TITLE = 'QuizArena';

/* ── Say bubble (typewriter) ── */
export const SAY_LINES = [
  'Hi! I am Quizzy. Pick a path and start your run!',
  'Every wrong answer shows you why.',
  'Ready, player one?',
];

/* ── Paths ── */
export const PATHS: Array<{ mascot: MascotKey; title: string; description: string }> = [
  {
    mascot: 'quizzy',
    title: 'Learn',
    description: 'Work through quizzes that explain every answer.',
  },
  {
    mascot: 'memo',
    title: 'Revise',
    description: 'Review flashcards on a spaced schedule.',
  },
  {
    mascot: 'clash',
    title: 'Compete',
    description: 'Race a friend or beat the AI.',
  },
];

/* ── Learning types (orb selector) ── */
export const LEARNING_TYPES: LearningType[] = [
  {
    key: 'quizzy',
    name: 'Quiz Learning',
    color: 'var(--co)',
    description: 'Answer questions and see the reason behind every answer.',
  },
  {
    key: 'memo',
    name: 'Flashcards & SRS',
    color: 'var(--or)',
    description: 'SM-2 spaced repetition brings cards back right before you forget them.',
  },
  {
    key: 'brainy',
    name: 'Concept Mastery',
    color: 'var(--vi)',
    description: 'Tracks each concept and diagnoses the misconception behind a wrong answer.',
  },
  {
    key: 'scout',
    name: 'Smart Practice',
    color: 'var(--mi)',
    description: 'Builds practice sets from your weakest concepts first.',
  },
  {
    key: 'nova',
    name: 'AI Battle',
    color: 'var(--bl)',
    description: 'Face NOVA, an AI rival that plays at your level.',
  },
  {
    key: 'clash',
    name: 'Quick Match',
    color: 'var(--ye)',
    description: 'Jump into a fast head-to-head round with another learner.',
  },
];

/* ── Fan cards (Fieldbook) ── */
export const FAN_CARDS: CardFace[] = [
  {
    front: {
      mascot: 'quizzy',
      name: 'Quizzy',
      color: 'var(--co)',
    },
    back: {
      title: 'Quiz Learning',
      description: 'Answer questions and see the reason behind every answer.',
      color: 'var(--co)',
    },
  },
  {
    front: {
      mascot: 'memo',
      name: 'Memo',
      color: 'var(--or)',
    },
    back: {
      title: 'Flashcards & SRS',
      description: 'SM-2 spaced repetition brings cards back right before you forget them.',
      color: 'var(--or)',
    },
  },
  {
    front: {
      mascot: 'brainy',
      name: 'Brainy',
      color: 'var(--vi)',
    },
    back: {
      title: 'Concept Mastery',
      description: 'Tracks each concept and diagnoses the misconception behind a wrong answer.',
      color: 'var(--vi)',
    },
  },
  {
    front: {
      mascot: 'scout',
      name: 'Scout',
      color: 'var(--mi)',
    },
    back: {
      title: 'Smart Practice',
      description: 'Builds practice sets from your weakest concepts first.',
      color: 'var(--mi)',
    },
  },
  {
    front: {
      mascot: 'nova',
      name: 'Nova',
      color: 'var(--bl)',
    },
    back: {
      title: 'AI Battle',
      description: 'Face NOVA, an AI rival that plays at your level.',
      color: 'var(--bl)',
    },
  },
  {
    front: {
      mascot: 'clash',
      name: 'Clash',
      color: 'var(--ye)',
    },
    back: {
      title: 'Quick Match',
      description: 'Jump into a fast head-to-head round with another learner.',
      color: 'var(--ye)',
    },
  },
];

/* ── Fan card layout values ── */
export const FAN_ROTATIONS = [-11, -6.5, -2, 2, 6.5, 11];
export const FAN_OFFSETS = [44, 16, 0, 0, 16, 44];

/* ── Grow section ── */
export const GROW_STEPS: Array<{ mascot: MascotKey; label: string; width: string; delay: number }> = [
  { mascot: 'quizzy', label: 'Discover', width: '22%', delay: 0 },
  { mascot: 'scout', label: 'Practice', width: '30%', delay: 0.5 },
  { mascot: 'brainy', label: 'Understand', width: '40%', delay: 1 },
];

/* ── Islands (Map) ── */
export const ISLANDS: Island[] = [
  {
    cx: 170,
    cy: 170,
    color: '#8FE3C4',
    name: 'Quiz Isle',
    mascot: 'quizzy',
    description: 'Quizzy hosts quiz learning and explanations.',
  },
  {
    cx: 470,
    cy: 120,
    color: '#FFD9A0',
    name: 'Card Grove',
    mascot: 'memo',
    description: 'Memo keeps flashcards on a spaced schedule.',
  },
  {
    cx: 830,
    cy: 170,
    color: '#CDBBFF',
    name: 'Mind Peak',
    mascot: 'brainy',
    description: 'Brainy maps concept mastery and misconceptions.',
  },
  {
    cx: 1030,
    cy: 400,
    color: '#B9E6A8',
    name: 'Trail Camp',
    mascot: 'scout',
    description: 'Scout builds smart practice sets.',
  },
  {
    cx: 650,
    cy: 450,
    color: '#A9DAFF',
    name: 'Nova Lab',
    mascot: 'nova',
    description: 'Face NOVA in AI Battle.',
  },
  {
    cx: 260,
    cy: 430,
    color: '#FFEFA0',
    name: 'Clash Arena',
    mascot: 'clash',
    description: 'Quick Match with another learner.',
  },
];

/* ── Features ── */
export const FEATURES: FeatureCard[] = [
  {
    title: 'Quiz Learning',
    description: 'Questions with clear explanations after each answer.',
    color: '--co',
    icon: '📝',
  },
  {
    title: 'SM-2 Spaced Repetition',
    description: 'Flashcards return at the interval your memory needs.',
    color: '--or',
    icon: '🃏',
  },
  {
    title: 'Concept Mastery',
    description: 'See how well you know each concept, not just each quiz.',
    color: '--vi',
    icon: '🧠',
  },
  {
    title: 'Misconception Diagnosis',
    description: 'Find the wrong idea behind a wrong answer.',
    color: '--bl',
    icon: '🔍',
  },
  {
    title: 'Smart Practice',
    description: 'Practice sets aimed at your weakest spots.',
    color: '--mi',
    icon: '🎯',
  },
  {
    title: 'Learning Progress',
    description: 'Track mastery and streaks over time.',
    color: '--ye',
    icon: '📈',
  },
];

/* ── Product preview tabs ── */
export const PRODUCT_TABS: Array<{ key: ProductTab; label: string }> = [
  { key: 'quiz', label: 'Quiz Learning' },
  { key: 'srs', label: 'Flashcard / SRS' },
  { key: 'prog', label: 'Mastery' },
  { key: 'battle', label: 'AI Battle' },
];

/* ── Milestones ── */
export const MILESTONES: Milestone[] = [
  { icon: '★', label: 'Finish a first quiz', desc: 'Complete your very first quiz and get instant explanations.', color: '--co' },
  { icon: '↻', label: 'Review cards 7 days in a row', desc: 'Build a streak with daily spaced repetition reviews.', color: '--or' },
  { icon: '✦', label: 'Master a concept', desc: 'Reach full mastery on a concept through repeated practice.', color: '--vi' },
  { icon: '✓', label: 'Fix a misconception', desc: 'Identify and correct the idea behind a wrong answer.', color: '--bl' },
  { icon: '⚡', label: 'Win a Quick Match', desc: 'Win a fast head-to-head round against another learner.', color: '--mi' },
  { icon: '♛', label: 'Beat NOVA', desc: 'Defeat the AI rival in AI Battle.', color: '--pp' },
];

/* ── Challenges / Quests ── */
export const CHALLENGES: Challenge[] = [
  {
    title: 'Solo Practice',
    icon: '🎯',
    mascot: 'scout',
    color: '--mi',
    time: '5–10 min',
    description: 'Practice at your own pace.',
    features: ['Smart Practice sets', 'Instant explanations'],
  },
  {
    title: 'Quick Match',
    icon: '⚡',
    mascot: 'clash',
    color: '--ye',
    time: '3 min',
    description: 'A fast round against another learner.',
    features: ['Head-to-head', 'Short rounds'],
  },
  {
    title: 'NOVA AI Battle',
    icon: '🤖',
    mascot: 'nova',
    color: '--bl',
    time: '5 min',
    description: 'Take on an adaptive AI rival.',
    features: ['Adaptive difficulty', 'Beat the clock'],
  },
];

/* ── How it works (steps) ── */
export const HOW_STEPS = [
  'Choose|Pick a subject and goal.',
  'Practice|Answer quizzes with explanations.',
  'Review|Flashcards return on schedule.',
  'Challenge|Battle a friend or NOVA.',
];

/* ── About ── */
export const ABOUT_DESCRIPTION =
  'QuizArena turns studying into a game you can win: quizzes that explain, flashcards that return when you need them, and battles that keep you sharp.';

/* ── FAQ ── */
export const FAQ_ITEMS: FAQItem[] = [
  {
    question: 'What can I do in QuizArena?',
    answer:
      'Take quizzes, review flashcards, track concept mastery, and battle in Quick Match or against NOVA.',
  },
  {
    question: 'How does spaced repetition work?',
    answer:
      'QuizArena uses SM-2: cards you know come back later, cards you miss come back sooner.',
  },
  {
    question: 'What is misconception diagnosis?',
    answer:
      'When an answer is wrong, QuizArena points to the idea you likely mixed up and explains it.',
  },
  {
    question: 'Who is NOVA?',
    answer:
      'NOVA is the AI opponent in AI Battle, matched to your recent performance.',
  },
  {
    question: 'Can I play with friends?',
    answer:
      'Quick Match puts you in a fast head-to-head round with another learner.',
  },
];

export const FAQ = FAQ_ITEMS;

/* ── Insights ── */
export const INSIGHTS: Insight[] = [
  {
    title: 'Why flashcards work',
    description: 'Recalling an answer builds memory more than rereading it.',
    color: '--or',
  },
  {
    title: 'Spaced repetition, explained',
    description: 'Reviewing just before you forget makes memories last.',
    color: '--mi',
  },
  {
    title: 'Learn by practicing',
    description: 'Short, frequent practice beats one long study night.',
    color: '--vi',
  },
];

/* ── CTA ── */
export const CTA_HEADLINE = 'Start your learning adventure';
export const CTA_SUBHEAD = 'Your progress is waiting. Pick a card and press start.';
export const CTA_SAVE_POINT = '★ SAVE POINT ★';

/* ── About mascots ── */
export const ABOUT_MASCOTS: MascotKey[] = ['memo', 'nova', 'clash'];

export const MASCOTS: MascotData[] = [
  {
    key: 'quizzy',
    name: 'Quizzy',
    bio: 'The quiz host. Loves questions and clear explanations.',
  },
  {
    key: 'memo',
    name: 'Memo',
    bio: 'Keeps flashcards on a spaced schedule so you never forget.',
  },
  {
    key: 'brainy',
    name: 'Brainy',
    bio: 'Maps concept mastery and diagnoses misconceptions.',
  },
  {
    key: 'scout',
    name: 'Scout',
    bio: 'Builds smart practice sets from your weakest concepts.',
  },
  {
    key: 'nova',
    name: 'Nova',
    bio: 'The AI rival in AI Battle, matched to your level.',
  },
  {
    key: 'clash',
    name: 'Clash',
    bio: 'Quick Match — fast head-to-head rounds with another learner.',
  },
];
