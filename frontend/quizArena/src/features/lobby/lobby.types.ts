export interface CreateRoomDto {
  title: string;
  quizSetId?: number;
  categoryId: number;
  questionCount: number;
  timePerQuestion: number;
  maxPlayers: number;
  isPublic: boolean;
  isSoloMode: boolean;
}

export interface RoomDto {
  id: number;
  title: string;
  roomCode: string;
  hostId: number;
  host: {
    id: number;
    username: string;
  };
  quizSetId?: number;
  quizSet?: {
    id: number;
    title: string;
  };
  categoryId: number;
  questionCount: number;
  timePerQuestion: number;
  maxPlayers: number;
  currentPlayers: number;
  isPublic: boolean;
  isSoloMode: boolean;
  status: 'Open' | 'Playing' | 'Finished' | 'Closed';
  players: PlayerInRoomDto[];
  createdAt: string;
}

export interface PlayerInRoomDto {
  userId: number;
  user: {
    id: number;
    username: string;
  };
  isReady: boolean;
  score: number;
  joinedAt: string;
}

export interface CategoryDto {
  id: number;
  name: string;
  description: string;
}export interface CreateRoomDto {
  title: string;
  quizSetId?: number;
  categoryId: number;
  questionCount: number;
  timePerQuestion: number;
  maxPlayers: number;
  isPublic: boolean;
  isSoloMode: boolean;
}

export interface RoomDto {
  id: number;
  title: string;
  roomCode: string;
  hostId: number;
  host: {
    id: number;
    username: string;
  };
  quizSetId?: number;
  quizSet?: {
    id: number;
    title: string;
  };
  categoryId: number;
  questionCount: number;
  timePerQuestion: number;
  maxPlayers: number;
  currentPlayers: number;
  isPublic: boolean;
  isSoloMode: boolean;
  status: 'Open' | 'Playing' | 'Finished' | 'Closed';
  players: PlayerInRoomDto[];
  createdAt: string;
}

export interface PlayerInRoomDto {
  userId: number;
  user: {
    id: number;
    username: string;
  };
  isReady: boolean;
  score: number;
  joinedAt: string;
}
