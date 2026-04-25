export type RoomStatus = 'waiting' | 'in_progress' | 'finished'

export interface Participant {
  id: string
  username: string
  avatarUrl?: string
  score: number
  isReady: boolean
}

export interface Room {
  id: string
  code: string
  name: string
  hostId: string
  status: RoomStatus
  maxParticipants: number
  participants: Participant[]
  createdAt: string
  quizId: string
}

export interface CreateRoomPayload {
  name: string
  quizId: string
  maxParticipants: number
}

export interface RoomState {
  rooms: Room[]
  currentRoom: Room | null
  status: 'idle' | 'loading' | 'succeeded' | 'failed'
  error: string | null
}
