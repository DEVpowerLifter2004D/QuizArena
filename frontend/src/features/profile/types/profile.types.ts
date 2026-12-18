export interface UserProfile {
  id: number;
  username: string;
  email: string;
  avatarUrl?: string | null;
  createdAt: string;
  scoreTotal: number;
  matchesPlayed: number;
  wins: number;
  winRate: number;
  rank: number;
  hasLocalPassword: boolean;
}

export interface StudySummary { totalSessions: number; totalMinutes: number; lastSessionAt: string | null }

export interface SrsSummary { totalDue: number; totalTrackedQuestions: number; totalReviewsToday: number }

export interface GameHistory {
  roomId: number;
  roomTitle: string;
  quizSetTitle: string;
  myScore: number;
  myRank: number;
  totalPlayers: number;
  playedAt: string;
  isWin: boolean;
}
