export const validators = {
  email: (value: string): string | null => {
    if (!value) return 'Email is required'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Invalid email address'
    return null
  },

  password: (value: string): string | null => {
    if (!value) return 'Password is required'
    if (value.length < 8) return 'Password must be at least 8 characters'
    return null
  },

  username: (value: string): string | null => {
    if (!value) return 'Username is required'
    if (value.length < 3) return 'Username must be at least 3 characters'
    return null
  },

  roomCode: (value: string): string | null => {
    if (!value) return 'Room code is required'
    if (!/^[A-Z0-9]{6}$/.test(value.toUpperCase())) return 'Room code must be 6 alphanumeric characters'
    return null
  },
}
