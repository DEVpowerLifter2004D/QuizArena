import axiosClient from './axiosClient'
import type { LoginPayload, RegisterPayload, TokenResponse, AuthUser } from '@/features/auth/types/auth.types'
import type { ApiResponse } from '@/types/api.types'

export const authApi = {
  login: async (payload: LoginPayload): Promise<ApiResponse<{ user: AuthUser; tokens: TokenResponse }>> => {
    const { data } = await axiosClient.post('/auth/login', payload)
    return data
  },

  register: async (payload: RegisterPayload): Promise<ApiResponse<{ user: AuthUser; tokens: TokenResponse }>> => {
    const { data } = await axiosClient.post('/auth/register', payload)
    return data
  },

  logout: async (): Promise<void> => {
    await axiosClient.post('/auth/logout')
  },

  refresh: async (refreshToken: string): Promise<ApiResponse<TokenResponse>> => {
    const { data } = await axiosClient.post('/auth/refresh', { refreshToken })
    return data
  },

  getMe: async (): Promise<ApiResponse<AuthUser>> => {
    const { data } = await axiosClient.get('/auth/me')
    return data
  },
}
