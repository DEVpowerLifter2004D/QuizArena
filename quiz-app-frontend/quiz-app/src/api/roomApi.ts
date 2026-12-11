import axiosClient from './axiosClient';

export interface RoomPlayerDto {
  userId: number;
  username: string;
  avatarUrl?: string;
  isReady: boolean;
  score: number;
  joinedAt?: string;
  connectionStatus?: string;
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

// ---- Server-authoritative gameplay DTOs (mirror RoomGameDtos.cs) ----

export interface GameQuestionDto {
  index: number;
  total: number;
  id: number;
  questionText: string;
  imageUrl?: string | null;
  questionType: string;
  difficulty: number;
  options: OptionForGameDto[];
}

export interface GameTimingDto {
  startedAt?: string | null;
  deadlineAt?: string | null;
  serverTime: string;
  remainingMs: number;
  graceMs: number;
  revealDelayMs: number;
  timePerQuestion: number;
}

export interface AnswerSnapshotDto {
  questionId: number;
  chosenOptionKeys: string[];
  answered: boolean;
  accepted: boolean;
  isCorrect: boolean;
  pointsAwarded: number;
}

export interface AnswerHistoryEntryDto {
  questionId: number;
  questionIndex: number;
  chosenOptionKeys: string[];
  answerStatus: string;
  isCorrect: boolean;
  pointsAwarded: number;
}

export interface FiftyFiftyStateDto {
  used: boolean;
  questionId?: number | null;
  eliminatedKeys: string[];
}

export interface DoublePointsStateDto {
  used: boolean;
  targetQuestionId?: number | null;
  isFinalQuestion: boolean;
}

export interface PowerUpsDto {
  fiftyFifty: FiftyFiftyStateDto;
  doublePoints: DoublePointsStateDto;
}

export interface GameMeDto {
  userId: number;
  score: number;
  rank: number;
  connectionStatus: string;
  answer?: AnswerSnapshotDto | null;
  answerHistory: AnswerHistoryEntryDto[];
  powerUps: PowerUpsDto;
}

export interface LeaderboardEntryDto {
  userId: number;
  username: string;
  avatarUrl?: string | null;
  points: number;
  rank: number;
  joinedAt: string;
  connectionStatus: string;
}

export interface RevealResultDto {
  userId: number;
  answered: boolean;
  chosenOptionKeys: string[];
  isCorrect: boolean;
  pointsAwarded: number;
  totalScore: number;
}

export interface RevealDto {
  questionId: number;
  questionIndex: number;
  correctOptionKeys: string[];
  explanationText?: string | null;
  results: RevealResultDto[];
  revealAt: string;
  advanceAt: string;
}

export interface MatchInfoDto {
  matchId?: string | null;
  status: string;
  startedAt?: string | null;
  endedAt?: string | null;
  abortedAt?: string | null;
  abortReason?: string | null;
}

export interface RoomGameSnapshotDto {
  room: RoomDto;
  match: MatchInfoDto;
  phase: string;
  question?: GameQuestionDto | null;
  timing?: GameTimingDto | null;
  me: GameMeDto;
  leaderboard: LeaderboardEntryDto[];
  rival?: LeaderboardEntryDto | null;
  reveal?: RevealDto | null;
  results?: GameResultDto[] | null;
  message?: string | null;
}

export interface SubmitAnswerPayload {
  questionId: number;
  chosenOptionKeys: string[];
}

export interface SubmitAnswerResultDto {
  accepted: boolean;
  duplicate: boolean;
  answerId?: number | null;
  receivedAt: string;
  code?: string | null;
  message?: string | null;
}

export interface PowerUpResultDto {
  applied: boolean;
  alreadyUsed: boolean;
  code?: string | null;
  message?: string | null;
  questionId: number;
  eliminatedKeys: string[];
  targetQuestionId?: number | null;
  isFinalQuestion: boolean;
}

// Kept for callers that still submit the legacy shape.
export interface PlayerAnswerPayload {
  questionId: number;
  chosenOptionKeys?: string[];
  chosenAnswer?: string;
  secondsLeft?: number;
  timeSpent?: number;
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
    connectionStatus: player.connectionStatus ?? 'Online',
  })),
});

export const normalizeGameSnapshot = (snapshot: RoomGameSnapshotDto): RoomGameSnapshotDto => ({
  ...snapshot,
  room: normalizeRoomDto(snapshot.room),
  question: snapshot.question ?? null,
  timing: snapshot.timing ?? null,
  me: {
    ...snapshot.me,
    answerHistory: snapshot.me?.answerHistory ?? [],
    powerUps: {
      fiftyFifty: {
        used: snapshot.me?.powerUps?.fiftyFifty?.used ?? false,
        questionId: snapshot.me?.powerUps?.fiftyFifty?.questionId ?? null,
        eliminatedKeys: snapshot.me?.powerUps?.fiftyFifty?.eliminatedKeys ?? [],
      },
      doublePoints: {
        used: snapshot.me?.powerUps?.doublePoints?.used ?? false,
        targetQuestionId: snapshot.me?.powerUps?.doublePoints?.targetQuestionId ?? null,
        isFinalQuestion: snapshot.me?.powerUps?.doublePoints?.isFinalQuestion ?? false,
      },
    },
  },
  leaderboard: snapshot.leaderboard ?? [],
  rival: snapshot.rival ?? null,
  reveal: snapshot.reveal ?? null,
  results: snapshot.results ?? null,
  message: snapshot.message ?? null,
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

  /** Approved questions for a room's quiz set (lobby/preview only). */
  getQuestions: async (roomId: number): Promise<QuestionForGameDto[]> => {
    const { data } = await axiosClient.get(`/Rooms/${roomId}/questions`);
    return data;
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

  transferHost: async (roomId: number, newHostId: number): Promise<RoomDto> => {
    const { data } = await axiosClient.post(`/Rooms/${roomId}/transfer-host`, { newHostId });
    return normalizeRoomDto(data);
  },

  getGameState: async (roomId: number): Promise<RoomGameSnapshotDto> => {
    const { data } = await axiosClient.get(`/Rooms/${roomId}/game-state`);
    return normalizeGameSnapshot(data);
  },

  reconnect: async (roomId: number): Promise<RoomGameSnapshotDto> => {
    const { data } = await axiosClient.post(`/Rooms/${roomId}/reconnect`);
    return normalizeGameSnapshot(data);
  },

  submitAnswer: async (roomId: number, payload: SubmitAnswerPayload): Promise<SubmitAnswerResultDto> => {
    const { data } = await axiosClient.post(`/Rooms/${roomId}/answers`, payload);
    return data;
  },

  getResults: async (roomId: number): Promise<GameResultDto[]> => {
    const { data } = await axiosClient.get(`/Rooms/${roomId}/results`);
    return data;
  },

  getMyAnswers: async (roomId: number): Promise<PlayerAnswerReviewDto[]> => {
    const { data } = await axiosClient.get(`/Rooms/${roomId}/my-answers`);
    return data;
  },

  resetRoom: async (roomId: number): Promise<RoomDto> => {
    const { data } = await axiosClient.post(`/Rooms/${roomId}/reset`);
    return normalizeRoomDto(data);
  },
};
