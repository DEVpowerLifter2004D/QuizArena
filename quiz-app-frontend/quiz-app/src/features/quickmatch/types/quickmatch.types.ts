export interface QuickMatchOpponent {
  userId: number;
  username: string;
  avatarUrl?: string | null;
  rating: number;
}

export interface QuickMatchTopic {
  id: number;
  name: string;
  description?: string | null;
  iconUrl?: string | null;
}

export interface QuickMatchProfile {
  userId: number;
  username: string;
  avatarUrl?: string | null;
  rating: number;
  xp: number;
  battleStreak: number;
  learningStreak: number;
  wins: number;
  matchesPlayed: number;
  league: string;
  rank: number;
  totalPlayers: number;
}

export interface MatchFoundPayload {
  matchId: string;
  questionCount: number;
  timePerQuestion: number;
  categoryLabel: string;
  opponent: QuickMatchOpponent;
  yourRating: number;
}

export interface QuickMatchOption {
  id: number;
  key: string;
  text: string;
  displayOrder: number;
  imageUrl?: string | null;
}

export interface QuickMatchQuestion {
  id: number;
  questionText: string;
  imageUrl?: string | null;
  difficulty: number;
  questionType: string;
  options: QuickMatchOption[];
}

export interface NextQuestionPayload {
  matchId: string;
  questionIndex: number;
  totalQuestions: number;
  timePerQuestion: number;
  question: QuickMatchQuestion;
}

export interface AnswerResultPayload {
  matchId: string;
  questionIndex: number;
  isCorrect: boolean;
  gained: number;
  basePoints: number;
  speedBonus: number;
  streakBonus: number;
  streak: number;
  totalScore: number;
}

export interface QuickMatchReviewItem {
  questionId: number;
  questionText: string;
  explanationText?: string | null;
  chosenOptionKey: string;
  correctOptionKey: string;
  isCorrect: boolean;
  timeSpent: number;
  allOptions: QuickMatchOption[];
}

export interface MatchResultPayload {
  matchId: string;
  won: boolean;
  draw: boolean;
  yourScore: number;
  opponentScore: number;
  yourAccuracy: number;
  opponentAccuracy: number;
  bestStreak: number;
  ratingBefore: number;
  ratingAfter: number;
  ratingDelta: number;
  xpGained: number;
  learningStreak: number;
  battleStreak: number;
  opponent: QuickMatchOpponent;
  review: QuickMatchReviewItem[];
}

export interface QuickMatchChatMessage {
  userId: number;
  username: string;
  message: string;
  timestamp: string;
}

export interface AnsweredQuestionInfo {
  questionIndex: number;
  questionId: number;
  chosenOptionKey: string;
  isCorrect: boolean;
  timeSpent: number;
  gained: number;
}

export interface RecoveryPayload {
  matchId: string;
  opponent: QuickMatchOpponent;
  yourScore: number;
  opponentScore: number;
  currentQuestionIndex: number;
  totalQuestions: number;
  timePerQuestion: number;
  categoryLabel: string;
  yourRating: number;
  secondsLeft: number;
  answeredCurrentQuestion: boolean;
  currentQuestion?: QuickMatchQuestion | null;
  answeredQuestions: AnsweredQuestionInfo[];
}

export const QUICK_CHAT_PRESETS = [
  '👋 Good luck!',
  'GG!',
  'Nice!',
  'Well played!',
  'That was close!',
  'Rematch?',
];