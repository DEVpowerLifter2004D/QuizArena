import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { Button, Input } from '@/components/common'
import { validators } from '@/utils/validators'
import styles from './LoginForm.module.css'

export const RegisterForm: React.FC = () => {
  const { register, status, error } = useAuth()
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; username?: string; password?: string }>({})

  const validate = () => {
    const errors: typeof fieldErrors = {}
    const emailErr = validators.email(email)
    const userErr = validators.username(username)
    const passErr = validators.password(password)
    if (emailErr) errors.email = emailErr
    if (userErr) errors.username = userErr
    if (passErr) errors.password = passErr
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    await register({ email, username, password })
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <div className={styles.header}>
        <h1 className={styles.title}>Create account</h1>
        <p className={styles.subtitle}>Join QuizRoom today</p>
      </div>

      {error && <div className={styles.errorBanner}>{error}</div>}

      <div className={styles.fields}>
        <Input label="Username" placeholder="coolplayer" value={username} onChange={(e) => setUsername(e.target.value)} error={fieldErrors.username} />
        <Input label="Email" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} error={fieldErrors.email} />
        <Input label="Password" type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} error={fieldErrors.password} hint="At least 8 characters" />
      </div>

      <Button type="submit" loading={status === 'loading'} fullWidth size="lg">
        Create Account
      </Button>

      <p className={styles.switchLink}>
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </form>
  )
}
