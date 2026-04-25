import { create } from 'zustand'
import type { AuthUser, AuthState } from '@/features/auth/types/auth.types'
import { storageService } from '@/services/storageService'

interface AuthStore extends AuthState {
  setUser: (user: AuthUser, token: string) => void
  logout: () => void
  setStatus: (status: AuthState['status']) => void
  setError: (error: string | null) => void
}

const storedToken = storageService.get<string>('access_token')
const storedUser = storageService.get<AuthUser>('auth_user')

export const useAuthStore = create<AuthStore>((set) => ({
  user: storedUser,
  token: storedToken,
  isAuthenticated: !!storedToken && !!storedUser,
  status: 'idle',
  error: null,

  setUser: (user, token) => {
    storageService.set('access_token', token)
    storageService.set('auth_user', user)
    set({ user, token, isAuthenticated: true, error: null, status: 'succeeded' })
  },

  logout: () => {
    storageService.remove('access_token')
    storageService.remove('refresh_token')
    storageService.remove('auth_user')
    set({ user: null, token: null, isAuthenticated: false, status: 'idle', error: null })
  },

  setStatus: (status) => set({ status }),
  setError: (error) => set({ error, status: 'failed' }),
}))
