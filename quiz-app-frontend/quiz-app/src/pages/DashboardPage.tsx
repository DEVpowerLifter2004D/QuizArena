import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { Button } from '@/components/common'
import styles from './DashboardPage.module.css'

export const DashboardPage: React.FC = () => {
  const user = useAuthStore((s) => s.user)
  const navigate = useNavigate()

  return (
    <div className={styles.page}>
      <div className={styles.hero}>
        <h1 className={styles.greeting}>
          Hey, <span className={styles.accent}>{user?.username}</span> 👋
        </h1>
        <p className={styles.sub}>Ready to challenge your knowledge?</p>
      </div>

      <div className={styles.cards}>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Rooms Played</span>
          <span className={styles.statValue}>0</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Best Score</span>
          <span className={styles.statValue}>—</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Win Rate</span>
          <span className={styles.statValue}>—</span>
        </div>
      </div>

      <div className={styles.actions}>
        <Button size="lg" onClick={() => navigate('/rooms')}>Browse Rooms</Button>
        <Button variant="secondary" size="lg" onClick={() => navigate('/rooms')}>Create Room</Button>
      </div>
    </div>
  )
}
