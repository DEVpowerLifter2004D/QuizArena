import axiosClient from './axiosClient'
import type { Room, CreateRoomPayload } from '@/features/room/types/room.types'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'

export const roomApi = {
  getRooms: async (page = 1, pageSize = 10): Promise<PaginatedResponse<Room>> => {
    const { data } = await axiosClient.get('/rooms', { params: { page, pageSize } })
    return data
  },

  getRoomByCode: async (code: string): Promise<ApiResponse<Room>> => {
    const { data } = await axiosClient.get(`/rooms/code/${code}`)
    return data
  },

  getRoomById: async (id: string): Promise<ApiResponse<Room>> => {
    const { data } = await axiosClient.get(`/rooms/${id}`)
    return data
  },

  createRoom: async (payload: CreateRoomPayload): Promise<ApiResponse<Room>> => {
    const { data } = await axiosClient.post('/rooms', payload)
    return data
  },

  joinRoom: async (code: string): Promise<ApiResponse<Room>> => {
    const { data } = await axiosClient.post(`/rooms/join`, { code })
    return data
  },

  leaveRoom: async (roomId: string): Promise<void> => {
    await axiosClient.post(`/rooms/${roomId}/leave`)
  },

  deleteRoom: async (roomId: string): Promise<void> => {
    await axiosClient.delete(`/rooms/${roomId}`)
  },

  startRoom: async (roomId: string): Promise<ApiResponse<Room>> => {
    const { data } = await axiosClient.post(`/rooms/${roomId}/start`)
    return data
  },
}
