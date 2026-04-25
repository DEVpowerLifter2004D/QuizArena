import React from 'react'
import { Outlet } from 'react-router-dom'
import styles from './AuthLayout.module.css'

export const AuthLayout: React.FC = () => (
  <div className={styles.wrapper}>
    <div className={styles.brand}>
      <span className={styles.logoMark}>Q</span>
      <span className={styles.logoText}>QuizRoom</span>
    </div>
    <div className={styles.card}>
      <Outlet />
    </div>
    <p className={styles.footer}>© {new Date().getFullYear()} QuizRoom</p>
  </div>
)
