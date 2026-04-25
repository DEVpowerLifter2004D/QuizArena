import { useState, useCallback } from 'react'
import { roomApi } from '@/api/roomApi'
import { useRoomStore } from '@/store/roomStore'
import type { CreateRoomPayload } from '@/features/room/types/room.types'
import { getErrorMessage } from '@/utils/errorHandler'

export function useRooms() {
  const { rooms, status, error, setRooms, setStatus, setError } = useRoomStore()
  const [joinLoading, setJoinLoading] = useState(false)

  const fetchRooms = useCallback(async () => {
    setStatus('loading')
    try {
      const res = await roomApi.getRooms()
      setRooms(res.items)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }, [setRooms, setStatus, setError])

  const createRoom = useCallback(
    async (payload: CreateRoomPayload) => {
      try {
        const res = await roomApi.createRoom(payload)
        return res.data
      } catch (err) {
        setError(getErrorMessage(err))
        return null
      }
    },
    [setError],
  )

  const joinRoom = useCallback(
    async (code: string) => {
      setJoinLoading(true)
      try {
        const res = await roomApi.joinRoom(code)
        return res.data
      } catch (err) {
        setError(getErrorMessage(err))
        return null
      } finally {
        setJoinLoading(false)
      }
    },
    [setError],
  )

  return { rooms, status, error, joinLoading, fetchRooms, createRoom, joinRoom }
}
