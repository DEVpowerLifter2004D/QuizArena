import axiosClient from './axiosClient';

export interface QuizSetDto {
  id: number;
  title: string;
  description?: string;
  creatorUsername: string;
  questionCount: number;
  categoryId?: number;
  categoryName?: string;
  isPublic: boolean;
  isAIGenerated: boolean;
  createdAt: string;
  creatorId: number;
}

export interface RoomDto {
  id: number;
  title: string;
  roomCode: string;
  hostId: number;
  hostUsername: string;
  quizSetId?: number;
  quizSetTitle?: string;
  isSoloMode: boolean;
  status: string;
  createdAt: string;
  categoryId: number;
  questionCount: number;
  timePerQuestion: number;
  maxPlayers: number;
  currentPlayers: number;
  isPublic: boolean;
}

export interface CategoryDto {
  id: number;
  name: string;
}

export const homeApi = {
  getPublicQuizSets: async (): Promise<QuizSetDto[]> => {
    const { data } = await axiosClient.get('/api/QuizSets/public');
    return data;
  },

  getOpenRooms: async (): Promise<RoomDto[]> => {
    const { data } = await axiosClient.get('/Rooms/open');
    return data;
  },

  getCategories: async (): Promise<CategoryDto[]> => {
    const { data } = await axiosClient.get('/api/Questions/categories');
    return data;
  },
};
