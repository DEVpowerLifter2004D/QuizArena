// import { useEffect } from 'react'
// import { socketService } from '@/services/socketService'
// import { useRoomStore } from '@/store/roomStore'
// import type { Room, Participant } from '@/features/room/types/room.types'

// export function useRoomSocket(roomId: string | null) {
//   const { updateRoom, setCurrentRoom } = useRoomStore()

//   useEffect(() => {
//     if (!roomId) return

//     let mounted = true

//     const init = async () => {
//       await socketService.connect()
//       await socketService.invoke('JoinRoom', roomId)

//       socketService.on('RoomUpdated', (room: unknown) => {
//         if (mounted) updateRoom(room as Room)
//       })

//       socketService.on('ParticipantJoined', (participant: unknown) => {
//         if (mounted) {
//           useRoomStore.setState((state) => {
//             if (!state.currentRoom) return state
//             const exists = state.currentRoom.participants.some((p) => p.id === (participant as Participant).id)
//             if (exists) return state
//             return {
//               currentRoom: {
//                 ...state.currentRoom,
//                 participants: [...state.currentRoom.participants, participant as Participant],
//               },
//             }
//           })
//         }
//       })

//       socketService.on('ParticipantLeft', (userId: unknown) => {
//         if (mounted) {
//           useRoomStore.setState((state) => {
//             if (!state.currentRoom) return state
//             return {
//               currentRoom: {
//                 ...state.currentRoom,
//                 participants: state.currentRoom.participants.filter((p) => p.id !== userId),
//               },
//             }
//           })
//         }
//       })

//       socketService.on('RoomClosed', () => {
//         if (mounted) setCurrentRoom(null)
//       })
//     }

//     init()

//     return () => {
//       mounted = false
//       socketService.invoke('LeaveRoom', roomId).catch(() => {})
//       socketService.off('RoomUpdated')
//       socketService.off('ParticipantJoined')
//       socketService.off('ParticipantLeft')
//       socketService.off('RoomClosed')
//     }
//   }, [roomId, updateRoom, setCurrentRoom])
// }
