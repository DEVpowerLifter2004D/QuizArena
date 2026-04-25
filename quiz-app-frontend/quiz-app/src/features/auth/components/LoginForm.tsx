import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { Button, Input } from '@/components/common'
import { validators } from '@/utils/validators'
import styles from './LoginForm.module.css'

export const LoginForm: React.FC = () => {
  const { login, status, error } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({})

  const validate = () => {
    const errors: typeof fieldErrors = {}
    const emailErr = validators.email(email)
    const passErr = validators.password(password)
    if (emailErr) errors.email = emailErr
    if (passErr) errors.password = passErr
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    await login({ email, password })
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <div className={styles.header}>
        <h1 className={styles.title}>Welcome back</h1>
        <p className={styles.subtitle}>Sign in to your account</p>
      </div>

      {error && <div className={styles.errorBanner}>{error}</div>}

      <div className={styles.fields}>
        <Input
          label="Email"
          type="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
          autoComplete="email"
        />
        <Input
          label="Password"
          type="password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          autoComplete="current-password"
        />
      </div>

      <Button type="submit" loading={status === 'loading'} fullWidth size="lg">
        Sign In
      </Button>

      <p className={styles.switchLink}>
        Don't have an account? <Link to="/register">Create one</Link>
      </p>
    </form>
  )
}
