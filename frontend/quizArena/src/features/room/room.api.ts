import api from '../../services/http';
import type { RoomDto, QuestionDto, UpdateRoomSettingsDto, ToggleReadyDto, PlayerAnswerDto } from './room.types';

export const roomApi = {
  // Get room by code
  getRoomByCode: async (roomCode: string): Promise<RoomDto> => {
    const response = await api.get(`/Rooms/code/${roomCode}`);
    return response.data;
  },

  // Get room by ID
  getRoomById: async (roomId: number): Promise<RoomDto> => {
    const response = await api.get(`/Rooms/${roomId}`);
    return response.data;
  },

  // Leave room
  leaveRoom: async (roomId: number): Promise<RoomDto> => {
    const response = await api.post(`/Rooms/${roomId}/leave`);
    return response.data;
  },

  // Toggle ready status
  toggleReady: async (roomId: number, isReady: boolean): Promise<RoomDto> => {
    const response = await api.post(`/Rooms/${roomId}/ready`, { isReady });
    return response.data;
  },

  // Start game (host only)
  startGame: async (roomId: number): Promise<RoomDto> => {
    const response = await api.post(`/Rooms/${roomId}/start`);
    return response.data;
  },

  // Get questions for room
  getQuestions: async (roomId: number): Promise<QuestionDto[]> => {
    const response = await api.get(`/Rooms/${roomId}/questions`);
    return response.data;
  },

  // Submit answer
  submitAnswer: async (roomId: number, answerDto: PlayerAnswerDto): Promise<void> => {
    await api.post(`/Rooms/${roomId}/answers`, answerDto);
  },

  // Update room settings (host only)
  updateRoomSettings: async (roomId: number, settings: UpdateRoomSettingsDto): Promise<RoomDto> => {
    const response = await api.patch(`/Rooms/${roomId}/settings`, settings);
    return response.data;
  },

  // Kick player (host only)
  kickPlayer: async (roomId: number, playerId: number): Promise<void> => {
    await api.post(`/Rooms/${roomId}/kick/${playerId}`);
  },

  // Finish game (host only)
  finishGame: async (roomId: number): Promise<void> => {
    await api.post(`/Rooms/${roomId}/finish`);
  },

  resetRoom: async (roomId: number): Promise<RoomDto> => {
    const response = await api.post<RoomDto>(`/Rooms/${roomId}/reset`);
    return response.data;
}};