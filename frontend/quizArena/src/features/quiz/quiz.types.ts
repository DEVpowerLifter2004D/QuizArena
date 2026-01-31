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
    players?: { userId: number; username: string; score: number }[];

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

export interface QuestionDto {
  id: number;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: string; // "A", "B", "C", "D"
}


export interface PlayerResult {
  userId: number;
  username: string;
  score: number;
  correctAnswers: number;
  totalQuestions: number;
  rank: number;
}