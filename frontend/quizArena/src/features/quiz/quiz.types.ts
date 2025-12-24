// src/features/quiz/quiz.types.ts
export interface RoomDto {
  id: number;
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

export interface CreateRoomRequestDto {
  title: string;
  categoryId: number;
  quizSetId?: number;
  questionCount: number;
  timePerQuestion: number;
  maxPlayers: number;
  isPublic: boolean;
  isSoloMode: boolean;
}