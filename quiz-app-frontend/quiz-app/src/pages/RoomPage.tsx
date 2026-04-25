import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useRooms } from '@/features/room/hooks/useRooms'
import { useRoomSocket } from '@/features/room/hooks/useRoomSocket'
import { useRoomStore } from '@/store/roomStore'
import { RoomCard } from '@/features/room/components/RoomCard'
import { Button, Input, Spinner } from '@/components/common'
import { validators } from '@/utils/validators'
import styles from './RoomPage.module.css'

export const RoomPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>()
  const navigate = useNavigate()
  const { rooms, status, joinLoading, fetchRooms, createRoom, joinRoom } = useRooms()
  const currentRoom = useRoomStore((s) => s.currentRoom)
  const [joinCode, setJoinCode] = useState('')
  const [joinError, setJoinError] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [newRoomName, setNewRoomName] = useState('')
  const [creating, setCreating] = useState(false)

  useRoomSocket(currentRoom?.id ?? null)

  useEffect(() => {
    fetchRooms()
  }, [fetchRooms])

  const handleJoin = async () => {
    const err = validators.roomCode(joinCode)
    if (err) { setJoinError(err); return }
    setJoinError(null)
    const room = await joinRoom(joinCode.toUpperCase())
    if (room) navigate(`/rooms/${room.id}`)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newRoomName.trim()) return
    setCreating(true)
    const room = await createRoom({ name: newRoomName, quizId: 'default', maxParticipants: 10 })
    setCreating(false)
    if (room) { setShowCreate(false); navigate(`/rooms/${room.id}`) }
  }

  if (id && currentRoom) {
    return (
      <div className={styles.page}>
        <div className={styles.roomDetail}>
          <div className={styles.roomDetailHeader}>
            <button className={styles.backBtn} onClick={() => navigate('/rooms')}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
              Back
            </button>
            <span className={styles.roomCode}>{currentRoom.code}</span>
          </div>
          <h1 className={styles.roomName}>{currentRoom.name}</h1>
          <div className={styles.participantGrid}>
            {currentRoom.participants.map((p) => (
              <div key={p.id} className={styles.participantCard}>
                <div className={styles.participantAvatar}>{p.username[0].toUpperCase()}</div>
                <span className={styles.participantName}>{p.username}</span>
                {p.isReady && <span className={styles.readyBadge}>Ready</span>}
              </div>
            ))}
            {Array.from({ length: Math.max(0, currentRoom.maxParticipants - currentRoom.participants.length) }).map((_, i) => (
              <div key={`empty-${i}`} className={`${styles.participantCard} ${styles.emptySlot}`}>
                <div className={styles.emptyAvatar} />
                <span className={styles.emptyLabel}>Empty</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>Rooms</h1>
          <p className={styles.subtitle}>Join an existing room or create your own</p>
        </div>
        <Button onClick={() => setShowCreate(true)}>+ Create Room</Button>
      </div>

      {showCreate && (
        <div className={styles.createPanel}>
          <h3 className={styles.createTitle}>New Room</h3>
          <form onSubmit={handleCreate} className={styles.createForm}>
            <Input
              label="Room Name"
              placeholder="My Awesome Quiz"
              value={newRoomName}
              onChange={(e) => setNewRoomName(e.target.value)}
            />
            <div className={styles.createActions}>
              <Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>Cancel</Button>
              <Button type="submit" loading={creating} disabled={!newRoomName.trim()}>Create</Button>
            </div>
          </form>
        </div>
      )}

      <div className={styles.joinBar}>
        <Input
          placeholder="Enter room code (e.g. ABC123)"
          value={joinCode}
          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
          error={joinError}
        />
        <Button onClick={handleJoin} loading={joinLoading} disabled={!joinCode}>
          Join
        </Button>
      </div>

      {status === 'loading' && (
        <div className={styles.center}><Spinner size="lg" /></div>
      )}

      {status !== 'loading' && rooms.length === 0 && (
        <div className={styles.empty}>
          <p>No rooms available. Create the first one!</p>
        </div>
      )}

      <div className={styles.grid}>
        {rooms.map((room) => (
          <RoomCard
            key={room.id}
            room={room}
            onJoin={async (code) => {
              const r = await joinRoom(code)
              if (r) navigate(`/rooms/${r.id}`)
            }}
          />
        ))}
      </div>
    </div>
  )
}
