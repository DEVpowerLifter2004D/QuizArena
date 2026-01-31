// src/features/room/room.types.ts
export interface QuestionDto {
  id: number;
  categoryId: number;
  userId: number;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: string;
  difficulty: number;
  quizSetId?: number;
}

export interface UserBasicDto {
  id: number;
  username: string;
}

export interface PlayerDto {
  userId: number;
  user: UserBasicDto;
  isReady: boolean;
  score: number;
  joinedAt: string;
  correctAnswers: number; // 🔥 THÊM FIELD NÀY
  totalAnswers: number;   // 🔥 THÊM FIELD NÀY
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
  status: 'Open' | 'Playing' | 'Finished' | 'Closed';
  createdAt: string;
  categoryId: number;
  questionCount: number;
  timePerQuestion: number;
  maxPlayers: number;
  currentPlayers: number;
  isPublic: boolean;
  players: PlayerDto[];
}

export interface UpdateRoomSettingsDto {
  quizSetId?: number;
  categoryId?: number;
  questionCount?: number;
  timePerQuestion?: number;
}

export interface ToggleReadyDto {
  isReady: boolean;
}

export interface PlayerAnswerDto {
  questionId: number;
  chosenAnswer: string;
  secondsLeft: number;
}