export interface User {
  id: number;
  username: string;
  email: string;
  role: string;
  avatarUrl?: string;
  scoreTotal?: number;
  matchesPlayed?: number;
  wins?: number;
  rank?: number;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}