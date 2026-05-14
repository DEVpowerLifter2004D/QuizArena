import axiosClient from './axiosClient';
import type { ApiResponse } from '../types/api.types';

export interface LoginPayload {
  username: string;
  password: string;
}

export interface LoginResponse {
  user: {
    id: number;
    username: string;
    email: string;
    role: string;
    avatarUrl?: string;
  };
  token: string;
}

export const authApi = {
  login: async (payload: LoginPayload): Promise<ApiResponse<LoginResponse>> => {
    const { data } = await axiosClient.post('/User/login', payload);
    return data;
  },

  sendVerification: async (email: string): Promise<ApiResponse<{ message: string }>> => {
    const { data } = await axiosClient.post('/User/send-verification', { email });
    return data;
  },

  register: async (payload: {
    username: string;
    email: string;
    password: string;
    confirmPassword: string;
    verificationCode: string;
  }): Promise<ApiResponse<{ id: number; username: string; email: string }>> => {
    const { data } = await axiosClient.post('/User/register', payload);
    return data;
  },

  forgotPassword: async (email: string): Promise<ApiResponse<{ message: string }>> => {
    const { data } = await axiosClient.post('/User/forgot-password', { email });
    return data;
  },

  resetPasswordWithToken: async (payload: {
    token: string;
    newPassword: string;
    confirmNewPassword: string;
  }): Promise<ApiResponse<{ message: string }>> => {
    const { data } = await axiosClient.post('/User/reset-password-token', payload);
    return data;
  },
};