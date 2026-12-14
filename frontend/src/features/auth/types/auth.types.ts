/* ── Authentication contracts ──
   Derived from the actual backend DTOs in QuizArena/DTOs.
──────────────────────────────────────────────────────────────── */

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  role?: string;
  avatarUrl?: string | null;
  createdAt?: string;
  scoreTotal?: number;
  matchesPlayed?: number;
  wins?: number;
  rank?: number;
}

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
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  user: AuthUser;
  token: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  verificationCode: string;
}

export interface SendVerificationRequest {
  email: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordWithTokenRequest {
  token: string;
  newPassword: string;
  confirmNewPassword: string;
}

export interface ApiMessageResponse {
  message: string;
}
