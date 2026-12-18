/** Room Battle contracts mirrored from the live REST + GameHub source. */

export type RoomStatus = 'Waiting' | 'Playing' | 'Finished' | 'Aborted';
export type BattlePhase = 'Waiting' | 'Open' | 'Closing' | 'Revealed' | 'Completed' | 'Finished' | 'Aborted' | 'Pending';
export type QuestionType = 'MultipleChoice' | 'MultipleCorrect' | 'TrueFalse';

export interface BattlePlayer {
  userId: number;
  user?: { id: number; username: string; avatarUrl: string | null };
  username: string;
  avatarUrl: string | null;
  score: number;
  isReady: boolean;
  joinedAt: string;
  connectionStatus: string;
  correctAnswers?: number;
  totalAnswers?: number;
}

export interface BattleRoom {
  id: number;
  title: string;
  roomCode: string;
  hostId: number;
  hostUsername: string;
  quizSetId: number | null;
  quizSetTitle: string | null;
  isSoloMode: boolean;
  gameMode: string;
  status: RoomStatus;
  currentQuestionIndex: number;
  createdAt: string;
  startedAt: string | null;
  endedAt: string | null;
  categoryId: number;
  questionCount: number;
  timePerQuestion: number;
  maxPlayers: number;
  currentPlayers: number;
  isPublic: boolean;
  players: BattlePlayer[];
}

/** Authoritative participation summary from GET /Rooms/me/active. */
export interface ActiveRoom {
  hasActiveRoom: boolean;
  roomId: number | null;
  roomCode: string | null;
  roomTitle: string | null;
  roomStatus: RoomStatus | null;
  quizSetTitle: string | null;
  matchId: string | null;
  isHost: boolean;
  playerCount: number;
  resumePath: string | null;
  conflictingRoomIds: number[];
}

export interface BattleOption {
  id: number;
  key: string;
  text: string;
  imageUrl?: string | null;
  displayOrder: number;
}

export interface BattleQuestion {
  index: number;
  total: number;
  id: number;
  questionText: string;
  imageUrl: string | null;
  questionType: QuestionType;
  difficulty: number;
  options: BattleOption[];
}

export interface BattleTiming {
  startedAt: string | null;
  deadlineAt: string | null;
  serverTime: string;
  remainingMs: number;
  graceMs: number;
  revealDelayMs: number;
  timePerQuestion: number;
}

export interface BattleAnswerSnapshot {
  questionId: number;
  chosenOptionKeys: string[];
  answered: boolean;
  accepted: boolean;
  isCorrect: boolean;
  pointsAwarded: number;
}

export interface FiftyFiftyState {
  used: boolean;
  questionId: number | null;
  eliminatedKeys: string[];
}

export interface DoublePointsState {
  used: boolean;
  targetQuestionId: number | null;
  isFinalQuestion: boolean;
}

export interface BattleMe {
  userId: number;
  score: number;
  rank: number;
  connectionStatus: string;
  answer: BattleAnswerSnapshot | null;
  answerHistory: Array<{ questionId: number; questionIndex: number; chosenOptionKeys: string[]; answerStatus: string; isCorrect: boolean; pointsAwarded: number }>;
  powerUps: { fiftyFifty: FiftyFiftyState; doublePoints: DoublePointsState };
}

export interface LeaderboardEntry {
  userId: number;
  username: string;
  avatarUrl: string | null;
  points: number;
  rank: number;
  joinedAt: string;
  connectionStatus: string;
}

export interface RevealResult {
  userId: number;
  answered: boolean;
  chosenOptionKeys: string[];
  isCorrect: boolean;
  pointsAwarded: number;
  totalScore: number;
}

export interface BattleReveal {
  questionId: number;
  questionIndex: number;
  correctOptionKeys: string[];
  explanationText: string | null;
  results: RevealResult[];
  revealAt: string;
  advanceAt: string;
}

export interface GameResult {
  matchId?: string | null;
  userId: number;
  username: string;
  avatarUrl: string | null;
  totalScore: number;
  finalRank: number;
  accuracyRate: number;
  finishedAt: string;
}

export interface RoomSnapshot {
  room: BattleRoom;
  match: { matchId: string | null; status: string; startedAt: string | null; endedAt: string | null; abortedAt: string | null; abortReason: string | null };
  phase: BattlePhase;
  question: BattleQuestion | null;
  timing: BattleTiming | null;
  me: BattleMe;
  leaderboard: LeaderboardEntry[];
  rival: LeaderboardEntry | null;
  reveal: BattleReveal | null;
  results: GameResult[] | null;
  message: string | null;
}

export interface SubmitAnswerResult {
  accepted: boolean;
  duplicate: boolean;
  answerId: number | null;
  receivedAt: string;
  code: string | null;
  message: string | null;
}

export interface PowerUpResult {
  applied: boolean;
  alreadyUsed: boolean;
  code: string | null;
  message: string | null;
  questionId: number;
  eliminatedKeys: string[];
  targetQuestionId: number | null;
  isFinalQuestion: boolean;
}

export interface ChatMessage {
  userId: number;
  username: string;
  message: string;
  timestamp: string;
}

export interface QuestionStartedEvent {
  roomId: number;
  matchId: string;
  questionIndex: number;
  totalQuestions: number;
  question: BattleQuestion;
  startedAt: string;
  deadlineAt: string;
  serverTime: string;
  timePerQuestion: number;
}

export interface QuestionRevealedEvent {
  roomId: number;
  matchId: string;
  questionIndex: number;
  questionId: number;
  correctOptionKeys: string[];
  explanationText: string | null;
  results: RevealResult[];
  leaderboard: LeaderboardEntry[];
  revealAt: string;
  advanceAt: string;
}

export interface LeaderboardUpdatedEvent {
  roomId: number;
  matchId: string;
  leaderboard: LeaderboardEntry[];
  rival: LeaderboardEntry | null;
}

export interface GameFinishedEvent {
  roomId: number;
  matchId: string;
  results: GameResult[];
  leaderboard: LeaderboardEntry[];
}

export interface AnswerSubmittedEvent {
  roomId: number;
  matchId: string;
  questionId: number;
  userId: number;
  accepted: boolean;
  duplicate: boolean;
}

export interface AnswerRejectedEvent {
  questionId: number;
  code: string;
  message: string;
}

export interface PlayerConnectionEvent {
  userId: number;
  status: string;
}

export interface HostChangedEvent {
  userId: number;
  username: string;
  previousHostId: number;
}

export interface TransferHostBody { newHostId: number }
export interface UpdateRoomSettingsBody { quizSetId?: number; questionCount?: number; timePerQuestion?: number }

export interface CreateRoomBody {
  title: string;
  quizSetId: number;
  questionCount: number;
  timePerQuestion: number;
  maxPlayers: number;
  isPublic: boolean;
  gameMode: string;
}

export interface PlayerAnswerReview {
  questionId: number;
  questionText: string;
  questionImageUrl: string | null;
  explanationText: string | null;
  chosenOptionKey: string;
  chosenOptionText: string;
  chosenOptionKeys: string[];
  correctOptionKey: string;
  correctOptionText: string;
  correctOptionKeys: string[];
  isCorrect: boolean;
  answerStatus: string;
  pointsAwarded: number;
  timeSpent: number;
  allOptions: BattleOption[];
}

export interface QuizSummary {
  id: number;
  title: string;
  description: string | null;
  creatorId: number;
  creatorUsername: string;
  questionCount: number;
  categoryId: number | null;
  categoryName: string | null;
  isPublic: boolean;
  isAIGenerated: boolean;
  createdAt: string;
}

export interface QuizDetail extends QuizSummary {
  questions: Array<{ id: number; isApproved: boolean }>;
}

export type RoomSocketStatus = 'connecting' | 'connected' | 'reconnecting' | 'lost';
