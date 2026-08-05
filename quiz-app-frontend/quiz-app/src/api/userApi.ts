import axiosClient from './axiosClient';

export interface UserProfileDto {
  id: number;
  username: string;
  email: string;
  avatarUrl?: string;
  createdAt: string;
  scoreTotal: number;
  matchesPlayed: number;
  wins: number;
  winRate: number;
  rank: number;
}

export interface AllUserDto {
  id: number;
  username: string;
  password: string;
  email: string;
  matchesPlayed: number;
  wins: number;
}

export interface GameHistoryDto {
  roomId: number;
  roomTitle: string;
  quizSetTitle: string;
  myScore: number;
  myRank: number;
  totalPlayers: number;
  playedAt: string;
  isWin: boolean;
}

export const userApi = {
  getProfile: async (): Promise<UserProfileDto> => {
    const { data } = await axiosClient.get('/User/me/profile');
    return data;
  },

  getAllUsers: async (): Promise<AllUserDto[]> => {
    const { data } = await axiosClient.get('/UserTest/all');
    return data;
  },

  getGameHistory: async (page = 1, size = 10): Promise<GameHistoryDto[]> => {
    const { data } = await axiosClient.get('/User/me/history', { params: { page, size } });
    return data;
  },
};
