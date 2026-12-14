/* ── Landing Page Types ── */

export type MascotKey =
  | 'quizzy'
  | 'memo'
  | 'brainy'
  | 'scout'
  | 'nova'
  | 'clash';

export interface MascotData {
  key: MascotKey;
  name: string;
  bio: string;
}

export interface MascotAsset {
  key: MascotKey;
  src: string;
  alt: string;
}

export interface LearningType {
  key: MascotKey;
  name: string;
  color: string;
  description: string;
}

export interface Island {
  cx: number;
  cy: number;
  color: string;
  name: string;
  mascot: MascotKey;
  description: string;
}

export interface Milestone {
  icon: string;
  label: string;
  desc?: string;
  color: string;
}

export interface Challenge {
  title: string;
  mascot: MascotKey;
  color: string;
  description: string;
  features: string[];
  icon?: string;
  time?: string;
}

export interface Insight {
  title: string;
  description: string;
  color: string;
}

export interface CardFace {
  front: {
    mascot: MascotKey;
    name: string;
    color: string;
  };
  back: {
    title: string;
    description: string;
    color: string;
  };
}

export interface FeatureCard {
  title: string;
  description: string;
  color: string;
  icon: string;
}

export interface FAQItem {
  question: string;
  answer: string;
}

export interface NavLink {
  label: string;
  href: string;
}

export interface CTAButton {
  label: string;
  destination: 'signIn' | 'getStarted';
}

export type ProductTab = 'quiz' | 'srs' | 'prog' | 'battle';
