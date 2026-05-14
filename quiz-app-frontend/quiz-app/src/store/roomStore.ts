// import { create } from 'zustand'
// import type { Room, RoomState } from '@/features/room/types/room.types'

// interface RoomStore extends RoomState {
//   setRooms: (rooms: Room[]) => void
//   setCurrentRoom: (room: Room | null) => void
//   updateRoom: (room: Room) => void
//   setStatus: (status: RoomState['status']) => void
//   setError: (error: string | null) => void
// }

// export const useRoomStore = create<RoomStore>((set) => ({
//   rooms: [],
//   currentRoom: null,
//   status: 'idle',
//   error: null,

//   setRooms: (rooms) => set({ rooms, status: 'succeeded' }),

//   setCurrentRoom: (room) => set({ currentRoom: room }),

//   updateRoom: (updatedRoom) =>
//     set((state) => ({
//       rooms: state.rooms.map((r) => (r.id === updatedRoom.id ? updatedRoom : r)),
//       currentRoom: state.currentRoom?.id === updatedRoom.id ? updatedRoom : state.currentRoom,
//     })),

//   setStatus: (status) => set({ status }),
//   setError: (error) => set({ error, status: 'failed' }),
// }))
