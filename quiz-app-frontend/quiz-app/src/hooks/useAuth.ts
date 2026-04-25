import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { authApi } from '@/api/authApi'
import { storageService } from '@/services/storageService'
import type { LoginPayload, RegisterPayload } from '@/features/auth/types/auth.types'

export function useAuth() {
  const navigate = useNavigate()
  const { user, token, isAuthenticated, status, error, setUser, logout: storeLogout, setStatus, setError } = useAuthStore()

  const login = useCallback(
    async (payload: LoginPayload) => {
      setStatus('loading')
      try {
        const res = await authApi.login(payload)
        storageService.set('refresh_token', res.data.tokens.refreshToken)
        setUser(res.data.user, res.data.tokens.accessToken)
        navigate('/dashboard')
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Login failed'
        setError(message)
      }
    },
    [navigate, setUser, setStatus, setError],
  )

  const register = useCallback(
    async (payload: RegisterPayload) => {
      setStatus('loading')
      try {
        const res = await authApi.register(payload)
        storageService.set('refresh_token', res.data.tokens.refreshToken)
        setUser(res.data.user, res.data.tokens.accessToken)
        navigate('/dashboard')
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Registration failed'
        setError(message)
      }
    },
    [navigate, setUser, setStatus, setError],
  )

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } finally {
      storeLogout()
      navigate('/login')
    }
  }, [storeLogout, navigate])

  return { user, token, isAuthenticated, status, error, login, register, logout }
}
