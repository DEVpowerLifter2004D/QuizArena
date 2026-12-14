/* ── Authentication API ──
   Verified backend routes (QuizArena/Controllers/UserController.cs):
   POST /User/login
   POST /User/send-verification
   POST /User/register
   POST /User/forgot-password
   POST /User/reset-password-token
   POST /User/logout
   GET  /User/me/profile
──────────────────────────────────────────────────────────────── */

import { httpClient } from '@/shared/api/httpClient';
import type {
  ApiMessageResponse,
  AuthUser,
  ForgotPasswordRequest,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  ResetPasswordWithTokenRequest,
  SendVerificationRequest,
  UserProfile,
} from '../types/auth.types';

export const authApi = {
  async login(payload: LoginRequest): Promise<LoginResponse> {
    const { data } = await httpClient.post<LoginResponse>('/User/login', payload);
    return data;
  },

  async sendVerification(
    payload: SendVerificationRequest,
  ): Promise<ApiMessageResponse> {
    const { data } = await httpClient.post<ApiMessageResponse>(
      '/User/send-verification',
      payload,
    );
    return data;
  },

  async register(payload: RegisterRequest): Promise<AuthUser> {
    const { data } = await httpClient.post<AuthUser>('/User/register', payload);
    return data;
  },

  async forgotPassword(
    payload: ForgotPasswordRequest,
  ): Promise<ApiMessageResponse> {
    const { data } = await httpClient.post<ApiMessageResponse>(
      '/User/forgot-password',
      payload,
    );
    return data;
  },

  async resetPasswordWithToken(
    payload: ResetPasswordWithTokenRequest,
  ): Promise<ApiMessageResponse> {
    const { data } = await httpClient.post<ApiMessageResponse>(
      '/User/reset-password-token',
      payload,
    );
    return data;
  },

  async logout(): Promise<ApiMessageResponse> {
    const { data } = await httpClient.post<ApiMessageResponse>('/User/logout');
    return data;
  },

  async getProfile(tokenOverride?: string): Promise<UserProfile> {
    const { data } = await httpClient.get<UserProfile>('/User/me/profile', {
      headers: tokenOverride
        ? { Authorization: `Bearer ${tokenOverride}` }
        : undefined,
    });
    return data;
  },
};
