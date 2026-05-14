import axiosClient from './axiosClient';

export interface RoomPlayerDto {
  userId: number;
  username: string;
  avatarUrl?: string;
  isReady: boolean;
  score: number;
  joinedAt?: string;
  correctAnswers?: number;
  totalAnswers?: number;
  user?: {
    id: number;
    username: string;
    avatarUrl?: string;
  };
}

export interface RoomDto {
  id: number;
  title: string;
  roomCode: string;
  hostId: number;
  hostUsername?: string;
  quizSetId: number | null;
  quizSetTitle?: string | null;
  quizSet?: {
    id: number;
    title: string;
    difficultyLabel?: string;
    category?: { id: number; name: string };
  };
  gameMode?: string;
  status: string;
  currentQuestionIndex?: number;
  questionCount: number;
  timePerQuestion: number;
  maxPlayers: number;
  currentPlayers?: number;
  isPublic: boolean;
  players: RoomPlayerDto[];
  createdAt: string;
  startedAt?: string | null;
  endedAt?: string | null;
}

export interface CreateRoomPayload {
  title: string;
  quizSetId: number;
  gameMode: string;
  questionCount: number;
  timePerQuestion: number;
  maxPlayers: number;
  isPublic: boolean;
}

export interface OptionForGameDto {
  id: number;
  key: string;
  text: string;
  displayOrder: number;
  imageUrl?: string | null;
}

export interface QuestionForGameDto {
  id: number;
  questionText: string;
  imageUrl?: string | null;
  difficulty: number;
  questionType: string;
  options: OptionForGameDto[];
}

export interface PlayerAnswerPayload {
  questionId: number;
  chosenAnswer: string;
  secondsLeft: number;
  timeSpent: number;
}

export interface GameResultDto {
  userId: number;
  username: string;
  avatarUrl?: string | null;
  totalScore: number;
  finalRank: number;
  accuracyRate: number;
  finishedAt: string;
}

export interface PlayerAnswerReviewDto {
  questionId: number;
  questionText: string;
  explanationText?: string | null;
  chosenOptionKey: string;
  chosenOptionText: string;
  correctOptionKey: string;
  correctOptionText: string;
  isCorrect: boolean;
  timeSpent: number;
  allOptions: OptionForGameDto[];
}

export const normalizeRoomDto = (room: RoomDto): RoomDto => ({
  ...room,
  gameMode: room.gameMode ?? 'Casual',
  players: (room.players ?? []).map(player => ({
    ...player,
    username: player.username ?? player.user?.username ?? `Player ${player.userId}`,
    avatarUrl: player.avatarUrl ?? player.user?.avatarUrl,
  })),
});

export const roomApi = {
  getOpenRooms: async (): Promise<RoomDto[]> => {
    const { data } = await axiosClient.get('/Rooms/open');
    return data.map(normalizeRoomDto);
  },

  getRoom: async (roomId: number): Promise<RoomDto> => {
    const { data } = await axiosClient.get(`/Rooms/${roomId}`);
    return normalizeRoomDto(data);
  },

  getRoomByCode: async (code: string): Promise<RoomDto> => {
    const { data } = await axiosClient.get(`/Rooms/code/${code}`);
    return normalizeRoomDto(data);
  },

  createRoom: async (payload: CreateRoomPayload): Promise<RoomDto> => {
    const { data } = await axiosClient.post('/Rooms', payload);
    return normalizeRoomDto(data);
  },

  joinRoom: async (roomCode: string): Promise<RoomDto> => {
    const { data } = await axiosClient.post(`/Rooms/${roomCode}/join`);
    return normalizeRoomDto(data);
  },

  startGame: async (roomId: number): Promise<RoomDto> => {
    const { data } = await axiosClient.post(`/Rooms/${roomId}/start`);
    return normalizeRoomDto(data);
  },

  leaveRoom: async (roomId: number): Promise<RoomDto> => {
    const { data } = await axiosClient.post(`/Rooms/${roomId}/leave`);
    return normalizeRoomDto(data);
  },

  toggleReady: async (roomId: number, isReady: boolean): Promise<RoomDto> => {
    const { data } = await axiosClient.post(`/Rooms/${roomId}/ready`, { isReady });
    return normalizeRoomDto(data);
  },

  kickPlayer: async (roomId: number, playerId: number): Promise<void> => {
    await axiosClient.post(`/Rooms/${roomId}/kick/${playerId}`);
  },

  getQuestions: async (roomId: number): Promise<QuestionForGameDto[]> => {
    const { data } = await axiosClient.get(`/Rooms/${roomId}/questions`);
    return data;
  },

  submitAnswer: async (roomId: number, payload: PlayerAnswerPayload): Promise<void> => {
    await axiosClient.post(`/Rooms/${roomId}/answers`, payload);
  },

  finishGame: async (roomId: number): Promise<void> => {
    await axiosClient.post(`/Rooms/${roomId}/finish`);
  },

  resetRoom: async (roomId: number): Promise<RoomDto> => {
    const { data } = await axiosClient.post(`/Rooms/${roomId}/reset`);
    return normalizeRoomDto(data);
  },

  getResults: async (roomId: number): Promise<GameResultDto[]> => {
    const { data } = await axiosClient.get(`/Rooms/${roomId}/results`);
    return data;
  },

  getMyAnswers: async (roomId: number): Promise<PlayerAnswerReviewDto[]> => {
    const { data } = await axiosClient.get(`/Rooms/${roomId}/my-answers`);
    return data;
  },
};
