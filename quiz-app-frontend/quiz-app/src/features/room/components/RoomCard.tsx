import React from 'react'
import type { Room } from '@/features/room/types/room.types'
import { Button } from '@/components/common'
import { formatRelativeTime } from '@/utils/formatDate'
import styles from './RoomCard.module.css'

interface RoomCardProps {
  room: Room
  onJoin: (code: string) => void
  joining?: boolean
}

const statusColors: Record<Room['status'], string> = {
  waiting: 'var(--accent)',
  in_progress: 'var(--warning)',
  finished: 'var(--text-muted)',
}

const statusLabel: Record<Room['status'], string> = {
  waiting: 'Waiting',
  in_progress: 'In Progress',
  finished: 'Finished',
}

export const RoomCard: React.FC<RoomCardProps> = ({ room, onJoin, joining }) => (
  <div className={styles.card}>
    <div className={styles.header}>
      <span className={styles.code}>{room.code}</span>
      <span className={styles.status} style={{ color: statusColors[room.status] }}>
        <span className={styles.dot} style={{ background: statusColors[room.status] }} />
        {statusLabel[room.status]}
      </span>
    </div>

    <h3 className={styles.name}>{room.name}</h3>

    <div className={styles.meta}>
      <span>
        {room.participants.length}/{room.maxParticipants} players
      </span>
      <span>{formatRelativeTime(room.createdAt)}</span>
    </div>

    <Button
      variant="secondary"
      size="sm"
      fullWidth
      onClick={() => onJoin(room.code)}
      loading={joining}
      disabled={room.status !== 'waiting' || room.participants.length >= room.maxParticipants}
    >
      {room.status === 'waiting' ? 'Join Room' : 'View'}
    </Button>
  </div>
)
