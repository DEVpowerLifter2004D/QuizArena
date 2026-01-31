// src/features/quiz/quiz.api.ts
import api from '../../services/http';
import type { RoomDto, CreateRoomRequestDto } from './quiz.types';

export const quizApi = {
  getOpenRooms: async (): Promise<RoomDto[]> => {
    const res = await api.get<RoomDto[]>('/Rooms/open');
    return res.data;
  },

  getRoomByCode: async (roomCode: string): Promise<RoomDto> => {
    const res = await api.get<RoomDto>(`/Rooms/code/${roomCode}`);
    return res.data;
  },

  createRoom: async (dto: CreateRoomRequestDto): Promise<RoomDto> => {
    const res = await api.post<RoomDto>('/Rooms', dto);
    return res.data;
  },

  joinRoom: async (roomCode: string): Promise<RoomDto> => {
    const res = await api.post<RoomDto>(`/Rooms/${roomCode}/join`);
    return res.data;
  },

  getRoom: async (roomId: number): Promise<RoomDto> => {
    const res = await api.get<RoomDto>(`/Rooms/${roomId}`);
    return res.data;
  },

  startGame: async (roomId: number): Promise<RoomDto> => {
    const res = await api.post<RoomDto>(`/Rooms/${roomId}/start`);
    return res.data;
  },

  leaveRoom: async (roomId: number): Promise<RoomDto> => {
    const res = await api.post<RoomDto>(`/Rooms/${roomId}/leave`);
    return res.data;
  },

  getQuestions: async (roomId: number): Promise<any[]> => {  // QuestionDto
    const res = await api.get<any[]>(`/Rooms/${roomId}/questions`);
    return res.data;
  },

  submitAnswer: async (roomId: number, answerDto: { questionId: number; chosenAnswer: string }): Promise<void> => {
    await api.post(`/Rooms/${roomId}/answers`, answerDto);
  },
};