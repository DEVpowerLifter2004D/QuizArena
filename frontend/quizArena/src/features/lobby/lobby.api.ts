import api from '../../services/http';
import type { CreateRoomDto, RoomDto, CategoryDto } from '../lobby/lobby.types';

export const lobbyApi = {
  getOpenRooms: async (): Promise<RoomDto[]> => {
    const response = await api.get('/Rooms/open');
    return response.data;
  },

  createRoom: async (data: CreateRoomDto): Promise<RoomDto> => {
    const response = await api.post('/Rooms', data);
    return response.data;
  },

  joinRoomByCode: async (roomCode: string): Promise<RoomDto> => {
    const response = await api.post(`/Rooms/${roomCode}/join`);
    return response.data;
  },

  getCategories: async (): Promise<CategoryDto[]> => {
    const response = await api.get('api/Questions/categories');
    return response.data;
  },
  
  getRoomByCode: async (roomCode: string): Promise<RoomDto> => {
    const response = await api.get(`/Rooms/${roomCode}`);
    return response.data;
  }

  
};