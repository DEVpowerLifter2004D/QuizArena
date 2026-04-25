import React from 'react'
import styles from './Spinner.module.css'
import { cn } from '@/utils/cn'

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

export const Spinner: React.FC<SpinnerProps> = ({ size = 'md', className }) => (
  <span className={cn(styles.spinner, styles[size], className)} role="status" aria-label="Loading" />
)
