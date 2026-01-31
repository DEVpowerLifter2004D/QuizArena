// User từ backend trả về (dùng cho cả login và profile)
export interface User {
  id: number;
  username: string;
  email: string;
  scoreTotal: number;
  matchesPlayed: number;
  wins: number;
  rank: number;
}

// DTOs gửi đi
export interface RegisterDto {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface LoginDto {
  username: string;
  password: string;
}

export interface ForgotPasswordDto {
  email: string;
}

export interface ResetPasswordDto {
  token: string;
  newPassword: string;
  confirmNewPassword: string;
}

// Response từ login/register thông thường
export interface LoginResponse {
  user: User;
  token: string;
}

// Response chung (nếu backend trả message)
export interface ApiResponse<T = any> {
  message?: string;
  data?: T;
}